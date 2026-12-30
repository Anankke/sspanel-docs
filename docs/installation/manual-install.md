---
sidebar_position: 2
title: 手动安装
description: 在 Debian、Ubuntu、CentOS/RHEL 上手动安装 SSPanel-UIM 的详细步骤
keywords: [SSPanel, 手动安装, Debian, Ubuntu, CentOS, RHEL, 部署, 配置]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# 手动安装

Debian 12、Ubuntu 22.04/24.04、CentOS 8/Stream 9 或 RHEL 8/9，x86_64，至少 1 核 CPU、1GB 内存、10GB 存储。命令都用 root 运行。

软件自己装的，要 PHP 8.4+、MariaDB 10.11+、Redis 6.2+、Nginx 1.24+。

## 安装软件

<Tabs groupId="os">
<TabItem value="debian" label="Debian/Ubuntu" default>

```bash
export DEBIAN_FRONTEND=noninteractive
apt update && apt install -y cron curl git unzip ca-certificates gnupg lsb-release
```

PHP 的软件源，Debian：

```bash
curl -fsSL https://packages.sury.org/php/apt.gpg | gpg --dearmor -o /usr/share/keyrings/php-archive-keyring.gpg
echo "deb [signed-by=/usr/share/keyrings/php-archive-keyring.gpg] https://packages.sury.org/php/ bookworm main" > /etc/apt/sources.list.d/php.list
```

Ubuntu：

```bash
apt install -y software-properties-common && add-apt-repository ppa:ondrej/php -y
ufw disable
```

然后都一样：

```bash
curl -fsSL https://nginx.org/keys/nginx_signing.key | gpg --dearmor -o /usr/share/keyrings/nginx-archive-keyring.gpg
echo "deb [signed-by=/usr/share/keyrings/nginx-archive-keyring.gpg] http://nginx.org/packages/mainline/$(. /etc/os-release; echo $ID) $(lsb_release -cs) nginx" > /etc/apt/sources.list.d/nginx.list
curl -fsSL https://packages.redis.io/keys/deb | gpg --dearmor -o /usr/share/keyrings/redis-archive-keyring.gpg
echo "deb [signed-by=/usr/share/keyrings/redis-archive-keyring.gpg] https://packages.redis.io/deb $(lsb_release -cs) main" > /etc/apt/sources.list.d/redis.list
curl -fsSL https://downloads.mariadb.com/MariaDB/mariadb_repo_setup | bash -s -- --mariadb-server-version="mariadb-11.8"

apt update && apt install -y nginx mariadb-server mariadb-client redis certbot python3-certbot-nginx \
  php8.4-{bcmath,bz2,cli,common,curl,fpm,gd,gmp,igbinary,intl,mbstring,mysql,opcache,readline,redis,soap,xml,yaml,zip}
sed -i 's/^user.*/user www-data;/' /etc/nginx/nginx.conf
systemctl enable --now nginx php8.4-fpm mariadb redis-server
```

</TabItem>
<TabItem value="centos" label="CentOS/RHEL">

8 系的把 `crb` 换成 `powertools`，`remi-release-9` 换成 `remi-release-8`。

```bash
setenforce 0; sed -i 's/^SELINUX=enforcing/SELINUX=disabled/' /etc/selinux/config
systemctl disable --now firewalld

dnf install -y epel-release
dnf config-manager --set-enabled crb
dnf install -y https://rpms.remirepo.net/enterprise/remi-release-9.rpm
curl -fsSL https://downloads.mariadb.com/MariaDB/mariadb_repo_setup | bash -s -- --mariadb-server-version="mariadb-11.8"
cat > /etc/yum.repos.d/nginx.repo <<EOF
[nginx-mainline]
name=nginx mainline repo
baseurl=http://nginx.org/packages/mainline/rhel/\$releasever/\$basearch/
gpgcheck=1
gpgkey=https://nginx.org/keys/nginx_signing.key
module_hotfixes=true
EOF

dnf module reset php -y
dnf module install php:remi-8.4 -y
dnf install -y cronie git unzip tar nginx MariaDB-server MariaDB-client redis certbot python3-certbot-nginx \
  php-{bcmath,cli,common,fpm,gd,gmp,intl,json,mbstring,mysqlnd,opcache,pdo,pecl-redis5,pecl-yaml,process,soap,sodium,xml,zip}
sed -i 's/^user = apache/user = nginx/; s/^group = apache/group = nginx/' /etc/php-fpm.d/www.conf
systemctl enable --now crond nginx php-fpm mariadb redis certbot-renew.timer
```

</TabItem>
</Tabs>

## 创建数据库

```bash
mariadb-secure-installation
```

第一问直接回车，接着两问答 `n`，其余都答 `Y`。然后：

```bash
DB_PASSWORD=$(openssl rand -base64 16)
mariadb -u root <<EOF
CREATE DATABASE sspanel CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'sspanel'@'localhost' IDENTIFIED BY '$DB_PASSWORD';
GRANT ALL PRIVILEGES ON sspanel.* TO 'sspanel'@'localhost';
EOF
echo "数据库密码: $DB_PASSWORD"
```

### 用别的数据库

没有特别的理由就用 MariaDB，装好以后不能换成另一种。要用别的，建好一个空库，装上 PHP 扩展，在 `.config.php` 里改这两项：

| 数据库 | PHP 扩展 | `db_driver` | `db_port` |
|---|---|---|---|
| MariaDB 10.11+ | `pdo_mysql` | `mariadb` | `3306` |
| MySQL 8.4+ | `pdo_mysql` | `mysql` | `3306` |
| PostgreSQL 15+ | `pdo_pgsql` | `pgsql` | `5432` |
| SQLite 3.35+ | `pdo_sqlite`、`sqlite3` | `sqlite` | 不用改 |
| SQL Server 2019+ | `pdo_sqlsrv` | `sqlsrv` | `1433` |

Debian、Ubuntu 上 PostgreSQL 的扩展装 `php8.4-pgsql`，SQLite 的装 `php8.4-sqlite3`，装完 `systemctl restart php8.4-fpm`。SQL Server 的照微软的[安装说明](https://learn.microsoft.com/sql/connect/php/installation-tutorial-linux-mac)装。

**PostgreSQL**：备份要用 `postgresql-client`，版本不能比服务器旧。

**SQLite**：只适合用户不多的单机站。不用建库，`db_database` 填 `/var/lib/sspanel/sspanel.sqlite`，先建好目录：

```bash
mkdir -p /var/lib/sspanel
chown www-data:www-data /var/lib/sspanel
```

**SQL Server**：数据库用户要是这个库的 `db_owner`。在库里运行一次下面这句，`sspanel` 换成你的库名，不然备份期间网站的写入都要等：

```sql
ALTER DATABASE [sspanel] SET ALLOW_SNAPSHOT_ISOLATION ON
```

自己建的视图、存储过程、函数、序列和同义词不在备份里，搬到别的库要重新建。`xcat Backup` 报错说哪一个对象备份不了的，删掉或改好它；要留着的，用 SQL Server 自己的备份，升级时给 `update.sh` 加上 `--no-backup`。

## 下载面板

```bash
export COMPOSER_ALLOW_SUPERUSER=1
curl -fsSL https://getcomposer.org/installer | php -- --install-dir=/usr/local/bin --filename=composer
git clone https://github.com/Anankke/SSPanel-UIM.git /var/www/sspanel
cd /var/www/sspanel
git config --global --add safe.directory /var/www/sspanel
composer install --no-dev --optimize-autoloader
cp config/.config.example.php config/.config.php
```

### 设置目录权限

CentOS、RHEL 把 `www-data` 换成 `nginx`：

```bash
chown -R www-data:www-data /var/www/sspanel
chmod -R u=rwX,go=rX /var/www/sspanel
chmod -R 777 /var/www/sspanel/storage
```

提示 `./update.sh: Permission denied` 的，运行 `chmod +x /var/www/sspanel/update.sh`。

## 配置面板

在 `/var/www/sspanel/config/.config.php` 里改这几项，`baseUrl` 以 `https://` 开头，结尾不带 `/`：

```php
$_ENV['baseUrl'] = 'https://your-domain.com';
$_ENV['db_host'] = '127.0.0.1';
$_ENV['db_username'] = 'sspanel';
$_ENV['db_password'] = '上面生成的数据库密码';
```

再建表、导入设置、创建管理员，数据库要是空的：

```bash
cd /var/www/sspanel
php xcat Migration new
php xcat Tool importSetting
php xcat Tool createAdmin
```

客户端安装包要放在本机的，再运行一次 `php xcat ClientDownload`。用 R2 的不用。

## 配置 Nginx 和 HTTPS

`your-domain.com` 两处都换成你的域名。`fastcgi_pass` 后面的，CentOS、RHEL 换成 `unix:/run/php-fpm/www.sock`：

```bash
cat > /etc/nginx/conf.d/sspanel.conf <<'EOF'
server {
    listen 80;
    listen [::]:80;
    server_name your-domain.com;

    root /var/www/sspanel/public;
    index index.php;

    location / {
        try_files $uri /index.php$is_args$args;
    }

    location ~ \.php$ {
        fastcgi_pass unix:/run/php/php8.4-fpm.sock;
        fastcgi_index index.php;
        fastcgi_param SCRIPT_FILENAME $document_root$fastcgi_script_name;
        include fastcgi_params;
    }

    location ~ /\.(?!well-known).* {
        deny all;
    }
}
EOF
nginx -t && systemctl reload nginx
certbot --nginx -d your-domain.com
```

## 添加定时任务

```bash
(crontab -l 2> /dev/null | grep -vF 'sspanel/xcat Cron'; echo '*/5 * * * * /usr/bin/php /var/www/sspanel/xcat Cron >> /var/log/sspanel-cron.log 2>&1') | crontab -
```

用 systemd 定时器代替 crontab 的，在服务单元的 `[Service]` 里写 `KillMode=process`，不然客户端下载和 GeoIP 更新会被中途停掉。

## 想要几秒内生效才装：节点推送

封禁、换密码、改限速最多一分钟到节点，装上这个几秒就到，只对 Xboard-Node 有用。先配好 HTTPS，Nginx 站点配置里要有 `root /var/www/sspanel/public;` 这一行：

```bash
cat > /etc/systemd/system/sspanel-push.service <<EOF
[Unit]
Description=SSPanel-UIM node push
After=network.target

[Service]
User=$(stat -c %U /var/www/sspanel)
ExecStart=/usr/bin/php /var/www/sspanel/xcat NodePush
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload && systemctl enable --now sspanel-push

cat > /etc/nginx/sspanel-push.conf <<'EOF'
location = /ws/node {
    access_log off;
    error_log /dev/null;
    proxy_pass http://127.0.0.1:8076;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection upgrade;
    proxy_set_header Host $http_host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_read_timeout 120s;
}
EOF
grep -rq 'include /etc/nginx/sspanel-push.conf' /etc/nginx/ || sed -i '\|^ *root /var/www/sspanel/public;|a\    include /etc/nginx/sspanel-push.conf;' $(grep -rl 'root /var/www/sspanel/public;' /etc/nginx/)
nginx -t && systemctl reload nginx
```

已经在运行的节点最多等 5 分钟自己连上，[按机器连的](../configuration/nodes.md#按机器连的后端)要重启一次节点程序。
