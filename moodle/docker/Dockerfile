# The project library as one self-contained image: Moodle 5.3.2, PostgreSQL, PHP-FPM and Caddy,
# installed and loaded with the projects at build time. For free container hosts whose disk is
# wiped on every restart: each start begins from this image, so nothing typed into Moodle survives
# a restart. Project content comes from moodle/projects.json; change it there and redeploy.
#
# Build from the repository root:  docker build -f moodle/docker/Dockerfile -t projects .
FROM ubuntu:26.04

ARG PUBLIC_URL=https://projects.bloomymarsh.workers.dev
ARG MOODLE_TAG=v5.3.2
ENV DEBIAN_FRONTEND=noninteractive APP=/opt/moodle DATA=/var/moodledata PGDATA=/var/lib/pg

RUN apt-get update -q && apt-get install -yq --no-install-recommends ca-certificates git caddy postgresql \
      php-fpm php-cli php-pgsql php-intl php-xml php-mbstring php-curl php-zip php-gd php-soap \
    && rm -rf /var/lib/apt/lists/* \
    && PHPV=$(php -r 'echo PHP_MAJOR_VERSION.".".PHP_MINOR_VERSION;') \
    && printf 'max_input_vars = 5000\nmemory_limit = 192M\nupload_max_filesize = 32M\npost_max_size = 32M\n' > /etc/php/$PHPV/mods-available/moodle.ini \
    && phpenmod moodle \
    && ln -s /usr/sbin/php-fpm$PHPV /usr/local/sbin/php-fpm

RUN git clone -q --depth 1 --branch "$MOODLE_TAG" https://github.com/moodle/moodle.git "$APP" && rm -rf "$APP/.git"
COPY moodle/theme/bloomymarsh $APP/public/theme/bloomymarsh
COPY moodle/local/bmanalytics $APP/public/local/bmanalytics
COPY moodle/cli /src/moodle/cli
COPY moodle/projects.json /src/moodle/projects.json
COPY assets /src/assets
COPY moodle/docker/start.sh moodle/docker/Caddyfile /etc/projects/

# Install Moodle into a database that lives inside the image. The admin password set here is
# random and thrown away; start.sh sets the real one from ADMIN_PASSWORD at runtime.
RUN set -e; PGBIN=$(ls -d /usr/lib/postgresql/*/bin); \
    install -d -o postgres "$PGDATA" && install -d -o www-data "$DATA" /var/www/site && ln -s "$APP/public" /var/www/site/projects; \
    su postgres -c "$PGBIN/initdb -D $PGDATA -E UTF8 --auth=trust >/dev/null"; \
    printf "shared_buffers = 32MB\nmax_connections = 20\nlisten_addresses = ''\nunix_socket_directories = '/run/postgresql'\n" >> "$PGDATA/postgresql.conf"; \
    install -d -o postgres /run/postgresql; su postgres -c "$PGBIN/pg_ctl -D $PGDATA -w start >/dev/null"; \
    su postgres -c "createuser moodle && createdb -O moodle moodle"; \
    chown www-data "$APP"; \
    su www-data -s /bin/sh -c "php $APP/admin/cli/install.php --non-interactive --agree-license --lang=en \
      --wwwroot=$PUBLIC_URL/projects --dataroot=$DATA --dbtype=pgsql --dbhost= --dbname=moodle --dbuser=moodle --dbpass= \
      --fullname='Bloomy Marsh Projects' --shortname=Projects --adminuser=admin \
      --adminpass=$(head -c 24 /dev/urandom | base64 | tr -d '/+=')Aa1! --adminemail=admin@invalid.example >/dev/null"; \
    sed -i "s#^require_once(__DIR__ . '/lib/setup.php');#\$CFG->reverseproxy = true;\n\$CFG->sslproxy = true;\n&#" "$APP/config.php"; \
    for kv in forcelogin=0 guestloginbutton=1 autologinguests=1 enablemyhome=1 defaulthomepage=0 frontpage=6 frontpageloggedin=6 theme=bloomymarsh; do \
      su www-data -s /bin/sh -c "php $APP/admin/cli/cfg.php --name=${kv%%=*} --set=${kv#*=}"; done; \
    su www-data -s /bin/sh -c "php $APP/admin/cli/cfg.php --component=theme_bloomymarsh --name=portfoliourl --set=https://bloomymarsh.github.io/"; \
    su www-data -s /bin/sh -c "php /src/moodle/cli/seed_projects.php --moodle=$APP --portfolio=/src"; \
    su www-data -s /bin/sh -c "php $APP/admin/cli/purge_caches.php"; \
    su postgres -c "$PGBIN/pg_ctl -D $PGDATA -w stop >/dev/null"; \
    chown -R root:root "$APP"; chown www-data "$APP/config.php"; chmod 640 "$APP/config.php"; \
    chmod +x /etc/projects/start.sh

EXPOSE 10000
CMD ["/etc/projects/start.sh"]
