#!/usr/bin/env bash
# Installs the project library (Moodle 5.3.2, theme_bloomymarsh, local_bmanalytics, the six
# projects) on a fresh Ubuntu 24.04 server, behind the Cloudflare Worker in ../worker.
#
#   sudo PUBLIC_URL=https://projects.<subdomain>.workers.dev bash install-server.sh
#
# Serves Moodle over HTTPS (Caddy, automatic certificate) at https://<server-ip>.sslip.io, and
# only to requests that carry the Worker's secret header, so visitors always come through the
# Worker. Prints the values the Worker needs and writes the admin password to
# /root/moodle-admin.txt. Re-running it updates the theme, plugin and courses and keeps the data.
set -euo pipefail

PUBLIC_URL=${PUBLIC_URL:?set PUBLIC_URL to the Worker address, e.g. https://projects.example.workers.dev}
PUBLIC_URL=${PUBLIC_URL%/}
WWWROOT="$PUBLIC_URL/projects"
REPO=${REPO:-https://github.com/bloomymarsh/bloomymarsh.github.io.git}
REPO_REF=${REPO_REF:-claude/gifted-shannon-4o9a50}
MOODLE_TAG=v5.3.2
APP=/opt/moodle          # Moodle code; its public/ is served at /projects
DATA=/var/moodledata     # Moodle files, outside the web root
SITE=/var/www/site       # web root: holds only the /projects link
SRC=/opt/bloomymarsh     # this repository
STATE=/root/moodle-deploy.env

[ "$(id -u)" = 0 ] || { echo "Run with sudo." >&2; exit 1; }
. /etc/os-release
[ "$VERSION_ID" = 24.04 ] || echo "Warning: written for Ubuntu 24.04, this is $PRETTY_NAME." >&2

IP=$(curl -fsS4 https://api.ipify.org)
ORIGIN_HOST="${IP//./-}.sslip.io"

# Secrets: made once, kept across re-runs.
[ -f "$STATE" ] || {
  umask 077
  printf 'DBPASS=%s\nORIGIN_KEY=%s\nADMINPASS=%s\n' "$(openssl rand -hex 16)" "$(openssl rand -hex 24)" "$(openssl rand -base64 18 | tr -d '/+=')Aa1!" > "$STATE"
}
. "$STATE"

echo "== Packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -yq ca-certificates curl gnupg git unzip caddy iptables-persistent \
  php8.3-fpm php8.3-cli php8.3-pgsql php8.3-intl php8.3-xml php8.3-mbstring php8.3-curl \
  php8.3-zip php8.3-gd php8.3-soap php8.3-opcache
# Moodle 5.3 needs PostgreSQL 17 or later; Ubuntu 24.04 ships 16, so use the PostgreSQL apt repository.
if ! command -v /usr/lib/postgresql/17/bin/postgres >/dev/null; then
  install -d /usr/share/postgresql-common/pgdg
  curl -fsSo /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc https://www.postgresql.org/media/keys/ACCC4CF8.asc
  echo "deb [signed-by=/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc] https://apt.postgresql.org/pub/repos/apt noble-pgdg main" > /etc/apt/sources.list.d/pgdg.list
  apt-get update -q
  apt-get install -yq postgresql-17
fi

echo "== PHP settings"
cat > /etc/php/8.3/mods-available/moodle.ini <<INI
max_input_vars = 5000
memory_limit = 256M
upload_max_filesize = 64M
post_max_size = 64M
INI
phpenmod moodle
systemctl restart php8.3-fpm

echo "== Database"
su postgres -c "psql -tAc \"SELECT 1 FROM pg_roles WHERE rolname='moodle'\"" | grep -q 1 ||
  su postgres -c "psql -c \"CREATE USER moodle WITH PASSWORD '$DBPASS'\""
su postgres -c "psql -tAc \"SELECT 1 FROM pg_database WHERE datname='moodle'\"" | grep -q 1 ||
  su postgres -c "createdb -O moodle -E UTF8 moodle"

echo "== Code"
[ -d "$APP/.git" ] || git clone -q --depth 1 --branch "$MOODLE_TAG" https://github.com/moodle/moodle.git "$APP"
if [ -d "$SRC/.git" ]; then git -C "$SRC" fetch -q --depth 1 origin "$REPO_REF" && git -C "$SRC" checkout -q -f FETCH_HEAD
else git clone -q --depth 1 --branch "$REPO_REF" "$REPO" "$SRC"; fi
# Copies, not links: the theme's enter.php finds config.php relative to itself.
rm -rf "$APP/public/theme/bloomymarsh" "$APP/public/local/bmanalytics"
cp -r "$SRC/moodle/theme/bloomymarsh" "$APP/public/theme/"
cp -r "$SRC/moodle/local/bmanalytics" "$APP/public/local/"
install -d -o www-data -g www-data -m 750 "$DATA"
install -d "$SITE"; ln -sfn "$APP/public" "$SITE/projects"

if [ ! -f "$APP/config.php" ]; then
  echo "== Install Moodle"
  chown -R www-data "$APP"
  sudo -u www-data php "$APP/admin/cli/install.php" --non-interactive --agree-license --lang=en \
    --wwwroot="$WWWROOT" --dataroot="$DATA" --dbtype=pgsql --dbhost=localhost --dbname=moodle \
    --dbuser=moodle --dbpass="$DBPASS" --fullname="Bloomy Marsh Projects" --shortname=Projects \
    --adminuser=admin --adminpass="$ADMINPASS" --adminemail=admin@invalid.example
  # Behind the Worker: the browser's host is the Worker's, not this server's.
  sed -i "s#^require_once(__DIR__ . '/lib/setup.php');#\$CFG->reverseproxy = true;\n\$CFG->sessioncookiepath = '/projects/';\n&#" "$APP/config.php"
fi
chown -R root:root "$APP"; chown www-data "$APP/config.php"; chmod 640 "$APP/config.php"

echo "== Upgrade, settings, courses"
cfg() { sudo -u www-data php "$APP/admin/cli/cfg.php" "$@"; }
sudo -u www-data php "$APP/admin/cli/upgrade.php" --non-interactive
for kv in forcelogin=0 guestloginbutton=1 autologinguests=1 enablemyhome=1 defaulthomepage=0 \
          frontpage=6 frontpageloggedin=6 theme=bloomymarsh; do cfg --name="${kv%%=*}" --set="${kv#*=}"; done
cfg --component=theme_bloomymarsh --name=portfoliourl --set=https://bloomymarsh.github.io/
sudo -u www-data php "$SRC/moodle/cli/seed_projects.php" --moodle="$APP" --portfolio="$SRC"
sudo -u www-data php "$APP/admin/cli/purge_caches.php"

echo "== Cron (every minute)"
cat > /etc/systemd/system/moodle-cron.service <<UNIT
[Unit]
Description=Moodle cron
[Service]
Type=oneshot
User=www-data
ExecStart=/usr/bin/php $APP/admin/cli/cron.php
UNIT
cat > /etc/systemd/system/moodle-cron.timer <<UNIT
[Unit]
Description=Moodle cron every minute
[Timer]
OnCalendar=*:*:00
[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload; systemctl enable --now moodle-cron.timer

echo "== Web server"
cat > /etc/caddy/Caddyfile <<CADDY
$ORIGIN_HOST {
	# Only the Worker may talk to this server.
	@notworker not header X-Origin-Key $ORIGIN_KEY
	respond @notworker "Not here: visit $WWWROOT/" 403
	root * $SITE
	@hidden path_regexp (/vendor/|/node_modules/|composer\.(json|lock)|/\.git|/upgrade\.txt|/install\.xml|/readme|/environment\.xml)
	respond @hidden 404
	php_fastcgi unix//run/php/php8.3-fpm.sock
	file_server
	request_body {
		max_size 64MB
	}
}
CADDY
systemctl reload caddy || systemctl restart caddy

echo "== Firewall (Oracle images block 80/443 by default)"
for p in 80 443; do iptables -C INPUT -p tcp --dport $p -j ACCEPT 2>/dev/null || iptables -I INPUT 5 -p tcp --dport $p -j ACCEPT; done
netfilter-persistent save >/dev/null

echo "== Check"
sleep 3
code=$(curl -s -o /dev/null -w '%{http_code}' -H "X-Origin-Key: $ORIGIN_KEY" "https://$ORIGIN_HOST/projects/" || true)
echo "Moodle through HTTPS on this server: HTTP $code (200 or 303 is good; if 000, the certificate may still be coming: wait a minute and run the script again)"

umask 077; printf 'Moodle admin\nuser: admin\npassword: %s\nlogin: %s/login/index.php\n' "$ADMINPASS" "$WWWROOT" > /root/moodle-admin.txt
cat <<DONE

Done. Give the Worker these two values (see moodle/deploy/README.md):
  MOODLE_ORIGIN = https://$ORIGIN_HOST
  ORIGIN_KEY    = $ORIGIN_KEY     (a secret: set it with "Encrypt", never commit it)
Admin login is in /root/moodle-admin.txt (readable by root only). Change the password after the first login.
DONE
