FROM debian:12

ENV DEBIAN_FRONTEND=noninteractive

# Local reproduction environment for domestic PHP web apps (CMS / OA / ERP / 建站系统).
# nginx + php-fpm + mariadb-server + composer + the extensions老 CMS 常用的那些。
# container.ts starts this with `sleep infinity`; the agent brings services up via exec
# (service mariadb start / php-fpm / nginx) and configures them per target.
#
# NOTE: debian:12 ships PHP 8.2. Many old TP3/TP5 CMS need PHP 5.6/7.x — when a target
# refuses to run here, build a per-target image from php:7.4 / php:5.6 instead. This is a
# convenience base, not a universal environment.

RUN sed -i 's|http://deb.debian.org|http://mirrors.tuna.tsinghua.edu.cn|g; s|http://security.debian.org|http://mirrors.tuna.tsinghua.edu.cn|g' /etc/apt/sources.list.d/debian.sources \
 && apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates curl wget git vim less unzip file procps \
      nginx mariadb-server mariadb-client \
      php php-fpm php-cli php-mysql php-gd php-mbstring php-curl \
      php-xml php-zip php-bcmath php-gmp php-intl php-sqlite3 php-redis \
      composer \
    && apt-get clean \
    && find /var/lib/apt/lists -mindepth 1 -delete

RUN composer config -g repo.packagist composer https://mirrors.tuna.tsinghua.edu.cn/composer/ || true

WORKDIR /

CMD ["sleep", "infinity"]
