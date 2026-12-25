#!/bin/bash
# Installs the project library (Moodle) on a Google Cloud e2-micro server with no public IPv4.
#
#   Debian 13, Nginx (listening only on the server itself), PHP-FPM, MariaDB, Moodle 5.3,
#   cron and daily backups as systemd timers, and Cloudflare Tunnel (cloudflared) connecting
#   out over IPv6. Visitors reach Moodle only through the Cloudflare Worker at
#   https://projects.bloomymarsh.workers.dev/projects/ (Workers VPC → tunnel → Nginx).
#
# Run it in Google Cloud's browser SSH window:
#   curl -fsSL -6 https://raw.githubusercontent.com/bloomymarsh/bloomymarsh.github.io/claude/gifted-shannon-4o9a50/moodle/deploy/gcp/install.sh -o install.sh
#   sudo bash install.sh
#
# It asks for two secrets, typed or pasted into this SSH window only (never into a chat):
#   1. the Moodle admin password you choose;
#   2. the Cloudflare Tunnel token (Cloudflare dashboard → the tunnel → install command).
# Both are stored only on this server. Running it again is safe: finished steps are skipped.
set -euo pipefail
cd /  # www-data cannot enter the SSH user's home (Moodle CLI chdir()s back to it)

BRANCH=${BRANCH:-claude/gifted-shannon-4o9a50}
RAW=${RAW:-https://raw.githubusercontent.com/bloomymarsh/bloomymarsh.github.io/$BRANCH}
PUBLIC=${PUBLIC:-https://projects.bloomymarsh.workers.dev}
MOODLE_RELEASE=5.3.2
APP=/var/www/moodle          # Moodle code (owned by root, read-only to PHP)
SITE=/var/www/site           # Nginx root: SITE/projects → APP/public
DATA=/var/moodledata         # Moodle files (owned by www-data, never served directly)
SRC=/opt/bloomymarsh         # Theme, plugins and seed content from the portfolio repository
BACKUPS=/var/backups/moodle

say() { printf '\n\033[1m== %s\033[0m\n' "$*"; }
die() { printf '\n\033[31mSTOP: %s\033[0m\n' "$*" >&2; exit 1; }

[ "$(id -u)" = 0 ] || die "run with sudo: sudo bash install.sh"
. /etc/os-release
[ "${VERSION_CODENAME:-}" = trixie ] || die "this script is for Debian 13 (trixie); this server is ${PRETTY_NAME:-unknown}"

say "1/11 Network: this server has no public IPv4, so everything is fetched over IPv6"
ip -6 route show default | grep -q . || die "no IPv6 default route: the VM's subnet needs IPv6 with access type External"
curl -6 -fsS -o /dev/null --max-time 15 https://deb.debian.org/ || die "cannot reach deb.debian.org over IPv6"
echo 'Acquire::ForceIPv6 "true";' > /etc/apt/apt.conf.d/99force-ipv6
echo "IPv6 works."

say "2/11 Swap (2 GB) for the 1 GB e2-micro"
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
printf 'vm.swappiness=10\nvm.vfs_cache_pressure=50\n' > /etc/sysctl.d/90-moodle.conf && sysctl -q --system

say "3/11 Packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -y -q --no-install-recommends nginx mariadb-server php-fpm php-cli php-mysql php-curl php-gd \
  php-intl php-mbstring php-xml php-zip php-soap php-bcmath unzip curl ca-certificates gnupg unattended-upgrades vnstat
PHPV=$(php -r 'echo PHP_MAJOR_VERSION.".".PHP_MINOR_VERSION;')
MDBV=$(mariadb --version | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -1)
php -r 'exit(version_compare(PHP_VERSION, "8.3.0", ">=") ? 0 : 1);' || die "PHP $PHPV is older than Moodle 5.3 needs (8.3)"
[ "$(printf '%s\n11.4.0\n' "$MDBV" | sort -V | head -1)" = 11.4.0 ] || die "MariaDB $MDBV is older than Moodle 5.3 needs (11.4)"
echo "PHP $PHPV, MariaDB $MDBV."
# Security updates install themselves (over IPv6, like everything else).
printf 'APT::Periodic::Update-Package-Lists "1";\nAPT::Periodic::Unattended-Upgrade "1";\n' > /etc/apt/apt.conf.d/20auto-upgrades

say "4/11 MariaDB, tuned for 1 GB of memory"
cat > /etc/mysql/mariadb.conf.d/90-moodle.cnf <<'EOF'
[mysqld]
bind-address = 127.0.0.1
skip-networking = 0
skip-name-resolve
performance_schema = OFF
max_connections = 25
innodb_buffer_pool_size = 128M
innodb_log_buffer_size = 8M
innodb_file_per_table = 1
key_buffer_size = 8M
tmp_table_size = 16M
max_heap_table_size = 16M
table_open_cache = 400
character-set-server = utf8mb4
collation-server = utf8mb4_unicode_ci
EOF
systemctl restart mariadb

say "5/11 PHP-FPM and OPcache, tuned for 1 GB of memory"
for sapi in fpm cli; do
  cat > /etc/php/$PHPV/$sapi/conf.d/90-moodle.ini <<'EOF'
memory_limit = 256M
max_input_vars = 5000
upload_max_filesize = 64M
post_max_size = 64M
max_execution_time = 120
expose_php = Off
opcache.enable = 1
opcache.memory_consumption = 96
opcache.interned_strings_buffer = 8
opcache.max_accelerated_files = 20000
opcache.revalidate_freq = 60
EOF
done
POOL=/etc/php/$PHPV/fpm/pool.d/www.conf
sed -i -E 's/^;?pm = .*/pm = ondemand/; s/^;?pm.max_children = .*/pm.max_children = 4/;
  s/^;?pm.process_idle_timeout = .*/pm.process_idle_timeout = 30s/; s/^;?pm.max_requests = .*/pm.max_requests = 300/' "$POOL"
systemctl restart php$PHPV-fpm

say "6/11 Moodle $MOODLE_RELEASE and the portfolio's theme and plugins"
if [ ! -f "$APP/public/version.php" ]; then
  tmp=$(mktemp -d -p /var/tmp)  # not /tmp: Debian 13 mounts it in RAM (~500 MB here)
  for url in "https://download.moodle.org/download.php/direct/stable503/moodle-$MOODLE_RELEASE.tgz" \
             "https://download.moodle.org/stable503/moodle-$MOODLE_RELEASE.tgz"; do
    curl -6 -fsSL "$url" -o "$tmp/moodle.tgz" && tar -tzf "$tmp/moodle.tgz" moodle/public/version.php >/dev/null 2>&1 && break
    rm -f "$tmp/moodle.tgz"
  done
  [ -f "$tmp/moodle.tgz" ] || die "could not download Moodle $MOODLE_RELEASE from download.moodle.org"
  tar -xzf "$tmp/moodle.tgz" -C "$tmp"
  grep -q "^\$release  = '$MOODLE_RELEASE " "$tmp/moodle/public/version.php" || die "the download is not Moodle $MOODLE_RELEASE"
  mv "$tmp/moodle" "$APP" && rm -rf "$tmp"
fi
# The portfolio's own Moodle parts, file by file (GitHub's archive host has no IPv6).
rm -rf "$SRC.new" && mkdir -p "$SRC.new"
curl -6 -fsSL "$RAW/moodle/deploy/gcp/files.txt" -o "$SRC.new/files.txt"
while read -r f; do
  [ -n "$f" ] || continue
  mkdir -p "$SRC.new/$(dirname "$f")"
  curl -6 -fsSL "$RAW/$f" -o "$SRC.new/$f" || die "could not download $f"
done < "$SRC.new/files.txt"
rm -rf "$SRC" && mv "$SRC.new" "$SRC"
rm -rf "$APP/public/theme/bloomymarsh" && cp -r "$SRC/moodle/theme/bloomymarsh" "$APP/public/theme/"
for p in "$SRC"/moodle/local/*/; do n=$(basename "$p"); rm -rf "$APP/public/local/$n" && cp -r "$p" "$APP/public/local/"; done
chown -R root:root "$APP"
if [ -f "$APP/config.php" ]; then chown root:www-data "$APP/config.php"; chmod 640 "$APP/config.php"; fi  # keep it readable by PHP on re-runs
install -d -o www-data -g www-data -m 750 "$DATA"
install -d "$SITE" && ln -sfn "$APP/public" "$SITE/projects"

say "7/11 Nginx: only this server can connect (the tunnel brings visitors in)"
cat > /etc/nginx/sites-available/moodle <<EOF
server {
    listen 127.0.0.1:80 default_server;
    listen [::1]:80 default_server;
    server_name _;
    root $SITE;
    index index.php;
    client_max_body_size 64m;
    server_tokens off;

    location = / { return 302 https://bloomymarsh.github.io/; }
    location ~ (/vendor/|/node_modules/|composer\.(json|lock)|/\.git|/upgrade\.txt|/install\.xml|/readme|/environment\.xml) {
        return 404;
    }
    location ~ [^/]\.php(/|\$) {
        fastcgi_split_path_info ^(.+\.php)(/.+)\$;
        fastcgi_index index.php;
        fastcgi_pass unix:/run/php/php$PHPV-fpm.sock;
        include fastcgi_params;
        fastcgi_param PATH_INFO \$fastcgi_path_info;
        fastcgi_param SCRIPT_FILENAME \$document_root\$fastcgi_script_name;
        fastcgi_read_timeout 300;
    }
}
EOF
ln -sfn /etc/nginx/sites-available/moodle /etc/nginx/sites-enabled/moodle
rm -f /etc/nginx/sites-enabled/default
nginx -t -q && systemctl restart nginx  # not reload: the stock config holds 0.0.0.0:80, so binding 127.0.0.1:80 fails until a full restart

say "8/11 Moodle database and site"
if [ ! -f "$APP/config.php" ]; then
  DBPASS=$(openssl rand -hex 24)
  mariadb -e "CREATE DATABASE IF NOT EXISTS moodle DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
    CREATE USER IF NOT EXISTS 'moodle'@'localhost' IDENTIFIED BY '$DBPASS';
    ALTER USER 'moodle'@'localhost' IDENTIFIED BY '$DBPASS';
    GRANT SELECT,INSERT,UPDATE,DELETE,CREATE,CREATE TEMPORARY TABLES,DROP,INDEX,ALTER ON moodle.* TO 'moodle'@'localhost';"
  # Installed with a throwaway admin password; the real one is set below at a hidden prompt.
  chown www-data "$APP"
  su www-data -s /bin/sh -c "php $APP/admin/cli/install.php --non-interactive --agree-license --lang=en \
    --wwwroot=$PUBLIC/projects --dataroot=$DATA --dbtype=mariadb --dbhost=localhost --dbname=moodle \
    --dbuser=moodle --dbpass=$DBPASS --prefix=mdl_ --fullname='Bloomy Marsh Projects' --shortname=Projects \
    --adminuser=admin --adminpass=$(openssl rand -base64 24 | tr -d '/+=')Aa1! --adminemail=admin@invalid.example" >/dev/null
  chown root "$APP"
  unset DBPASS
  # Only the Worker reaches this server (through the tunnel), so its headers can be trusted:
  # sslproxy = visitors use https; getremoteaddrconf = 1 takes the visitor address from
  # X-Forwarded-For, which the Worker always overwrites with Cloudflare's CF-Connecting-IP.
  sed -i "s#^require_once(__DIR__ . '/lib/setup.php');#\$CFG->sslproxy = true;\n\$CFG->getremoteaddrconf = 1;\n\$CFG->preventexecpath = true;\n\$CFG->disableupdateautodeploy = true;\n&#" "$APP/config.php"
  chown root:www-data "$APP/config.php" && chmod 640 "$APP/config.php"
  M="su www-data -s /bin/sh -c"
  for kv in forcelogin=0 guestloginbutton=1 autologinguests=1 enablemyhome=1 defaulthomepage=0 frontpage=6 \
            frontpageloggedin=6 theme=bloomymarsh; do
    $M "php $APP/admin/cli/cfg.php --name=${kv%%=*} --set=${kv#*=}"
  done
  $M "php $APP/admin/cli/cfg.php --component=theme_bloomymarsh --name=portfoliourl --set=https://bloomymarsh.github.io/"
  # New courses get Guest access switched on (status 0 = enabled), so visitors can open every course.
  $M "php $APP/admin/cli/cfg.php --component=enrol_guest --name=defaultenrol --set=1"
  $M "php $APP/admin/cli/cfg.php --component=enrol_guest --name=status --set=0"
  # The six portfolio projects, in the same order as before, so they get course ids 2-7 again.
  $M "php $SRC/moodle/cli/seed_projects.php --moodle=$APP --portfolio=$SRC"
  echo
  echo "Choose the Moodle admin password now (user name: admin). It is typed here only."
  until $M "php $APP/admin/cli/reset_password.php --username=admin"; do echo "Not accepted; try again (8+ chars, a-z, A-Z, 0-9 and one of * - #)."; done
else
  # Already installed: bring the database up to date with the code fetched above.
  su www-data -s /bin/sh -c "php $APP/admin/cli/upgrade.php --non-interactive" >/dev/null
fi
su www-data -s /bin/sh -c "php $APP/admin/cli/purge_caches.php"

say "9/11 Cron (every minute) and daily backups (kept 7 days, on this disk)"
cat > /etc/systemd/system/moodle-cron.service <<EOF
[Unit]
Description=Moodle cron
[Service]
Type=oneshot
User=www-data
Nice=10
ExecStart=/usr/bin/php $APP/admin/cli/cron.php --keep-alive=0
EOF
cat > /etc/systemd/system/moodle-cron.timer <<'EOF'
[Unit]
Description=Run Moodle cron every minute
[Timer]
OnCalendar=*-*-* *:*:00
AccuracySec=10s
[Install]
WantedBy=timers.target
EOF
cat > /usr/local/sbin/moodle-backup <<EOF
#!/bin/sh
# Database and uploaded files, kept 7 days. Same disk as Moodle: copy them elsewhere for safety.
set -e
d=\$(date +%F)
install -d -m 700 $BACKUPS
mariadb-dump --single-transaction --default-character-set=utf8mb4 moodle | gzip > $BACKUPS/db-\$d.sql.gz
tar -czf $BACKUPS/files-\$d.tgz -C $DATA --exclude=./cache --exclude=./localcache --exclude=./sessions --exclude=./temp --exclude=./trashdir .
find $BACKUPS -type f -mtime +7 -delete
EOF
chmod 700 /usr/local/sbin/moodle-backup
cat > /etc/systemd/system/moodle-backup.service <<'EOF'
[Unit]
Description=Back up the Moodle database and files
[Service]
Type=oneshot
Nice=15
ExecStart=/usr/local/sbin/moodle-backup
EOF
cat > /etc/systemd/system/moodle-backup.timer <<'EOF'
[Unit]
Description=Daily Moodle backup
[Timer]
OnCalendar=*-*-* 03:30:00
Persistent=true
[Install]
WantedBy=timers.target
EOF
systemctl daemon-reload
systemctl enable --now moodle-cron.timer moodle-backup.timer >/dev/null

say "10/11 Cloudflare Tunnel"
if [ ! -f /usr/share/keyrings/cloudflare-main.gpg ]; then
  curl -6 -fsSL https://pkg.cloudflare.com/cloudflare-main.gpg -o /usr/share/keyrings/cloudflare-main.gpg
fi
echo "deb [signed-by=/usr/share/keyrings/cloudflare-main.gpg] https://pkg.cloudflare.com/cloudflared any main" \
  > /etc/apt/sources.list.d/cloudflared.list
apt-get update -q && apt-get install -y -q cloudflared
install -d -m 700 /etc/cloudflared
if [ ! -s /etc/cloudflared/token ]; then
  echo "Paste the tunnel token (Cloudflare dashboard → your tunnel → the long value after --token)."
  read -rsp "Token (hidden): " TOKEN; echo; TOKEN=${TOKEN//$'\r'/}; TOKEN=${TOKEN%% }; TOKEN=${TOKEN##* }  # accept the whole pasted command
  [ -n "$TOKEN" ] || die "no token given; run the script again when you have it"
  umask 077 && printf '%s' "$TOKEN" > /etc/cloudflared/token && unset TOKEN
fi
# The token is handed to the service as a systemd credential: it never appears in the
# process list, and cloudflared runs as an unprivileged throwaway user.
cat > /etc/systemd/system/cloudflared-moodle.service <<'EOF'
[Unit]
Description=Cloudflare Tunnel for Moodle
After=network-online.target
Wants=network-online.target
[Service]
DynamicUser=yes
LoadCredential=token:/etc/cloudflared/token
Environment=TUNNEL_EDGE_IP_VERSION=6
ExecStart=/usr/bin/cloudflared --no-autoupdate tunnel run --token-file ${CREDENTIALS_DIRECTORY}/token
Restart=always
RestartSec=5
[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload && systemctl enable --now cloudflared-moodle >/dev/null && systemctl restart cloudflared-moodle

say "11/11 Self-test"
host=${PUBLIC#https://}
n=$(curl -fsS -H "Host: $host" http://127.0.0.1/projects/local/bmcatalogue/courses.php | php -r 'echo count(json_decode(stream_get_contents(STDIN), true)["courses"]);')
echo "Catalogue on this server: $n courses."
sleep 8
if journalctl -u cloudflared-moodle --since "-2min" | grep -q "Registered tunnel connection"; then
  echo "Tunnel: connected to Cloudflare."
else
  echo "Tunnel: NOT connected yet. Check: journalctl -u cloudflared-moodle -n 30"
fi
free -m | sed -n 1,3p
echo "Outbound traffic this month (the free allowance is 1 GB): vnstat -m"
echo
echo "Done. Next: tell Claude the tunnel is connected; it creates the Workers VPC service and tests the full path."
