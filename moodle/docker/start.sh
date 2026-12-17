#!/bin/sh
# Starts PostgreSQL, PHP-FPM, Moodle cron and Caddy. Needs ORIGIN_KEY (the Worker's secret).
# ADMIN_PASSWORD, when set, becomes the Moodle admin password; without it nobody can log in as admin.
set -e
: "${ORIGIN_KEY:?set ORIGIN_KEY, the same secret as the Worker's}"
export PUBLIC_URL=${PUBLIC_URL:-https://projects.bloomymarsh.workers.dev}
PGBIN=$(ls -d /usr/lib/postgresql/*/bin)
install -d -o postgres /run/postgresql
su postgres -c "$PGBIN/pg_ctl -D $PGDATA -w start -l /tmp/pg.log" >/dev/null

cat > /tmp/fpm.conf <<CONF
[global]
error_log = /proc/self/fd/2
daemonize = yes
[www]
user = www-data
group = www-data
listen = /run/php-fpm.sock
listen.owner = caddy
pm = ondemand
pm.max_children = 3
clear_env = no
CONF
php-fpm -y /tmp/fpm.conf

if [ -n "$ADMIN_PASSWORD" ]; then
  su www-data -s /bin/sh -c "php $APP/admin/cli/reset_password.php --username=admin --password=\"\$ADMIN_PASSWORD\" --ignore-password-policy" >/dev/null
fi
unset ADMIN_PASSWORD

# Moodle cron, every minute, while the container runs.
( while sleep 60; do su www-data -s /bin/sh -c "php $APP/admin/cli/cron.php" >/dev/null 2>&1 || true; done ) &

exec caddy run --config /etc/projects/Caddyfile --adapter caddyfile
