---
sidebar_position: 3
title: Docker 部署
description: 用官方镜像和 docker compose 部署 SSPanel-UIM
keywords: [SSPanel, Docker, docker compose, 部署]
---

# Docker 部署

只支持单机 `docker compose`，amd64 或 arm64。

## 安装

先装好 Docker 和 compose 插件，把域名解析到本机，80 与 443 端口可从公网访问。没有 Docker 的用 root 运行：

```bash
curl -fsSL https://get.docker.com | sh
```

用自带的 MariaDB 就粘贴这一块，用别的先看[用别的数据库](#用别的数据库)。`https://panel.example.com` 换成自己的地址，结尾不加 `/`：

```bash
mkdir sspanel && cd sspanel
curl -fsSLO https://raw.githubusercontent.com/Anankke/SSPanel-UIM/master/docker/compose.yaml
cat > .env <<EOF
SSPANEL_BASE_URL=https://panel.example.com
SSPANEL_DB_PASSWORD=$(openssl rand -hex 24)
EOF
docker compose up -d
```

其余可选变量见[官方 README](https://github.com/Anankke/SSPanel-UIM/blob/master/docker/README.md)。

## 创建管理员

```bash
docker compose exec web php xcat Tool createAdmin admin@example.com 'your-password'
```

## 升级

在放 `compose.yaml` 的目录里运行，`<新版本号>` 换成要升到的版本，例如 `26.6.0`。`.env` 里没写 `SSPANEL_VERSION` 或写着 `latest` 的升到最新版：

```bash
sed -i '/^[^#]*SSPANEL_VERSION *=[^#a-z]*[0-9<]/s/=.*/=<新版本号>/' .env && docker compose pull && docker compose up -d
```

报错时站点无法访问，用 `docker compose logs init` 看原因，修好后再运行一次 `docker compose up -d`，或者[退回旧版本](#退回旧版本)。升级时断电或被强行结束的，也是再运行一次 `docker compose up -d`。写着「等不到表 … 的锁」的，见[等不到表的锁](../troubleshooting/common-issues.md#等不到表的锁)。

升级以后要动手的事，见[升级之后](../troubleshooting/common-issues.md#升级之后)。

### 想要几秒内生效才换：加上节点推送

`compose.yaml` 是 26.4.1 及以前下载的才要换，只对 Xboard-Node 有用。先照上面升级，再在同一个目录里换掉它，原来那份在 `compose.yaml.bak`，自己改过的把改动加回去，最后运行 `docker compose up -d`：

```bash
cp compose.yaml compose.yaml.bak && curl -fsSLO https://raw.githubusercontent.com/Anankke/SSPanel-UIM/master/docker/compose.yaml
```

[按机器连的](../configuration/nodes.md#按机器连的后端)后端要重启一次节点程序。

## 备份与恢复

```bash
docker compose exec web php xcat Backup
docker compose cp web:/data/sspanel/backups .
```

升级时自动存的备份，文件名以 `upgrade-` 或 `failed-` 开头，满 30 天、又不是最近两次成功升级之前的会自动删掉，要长期留的另存一份。

恢复会丢失备份之后的订单、用户、设置，和对 `.config.php`、订阅模板的修改。第一条命令列出备份，第二条恢复其中一份，问「继续？(y/N)」时输入 `y`，中途断了就再运行一次：

```bash
docker compose run --rm init php xcat Restore
docker compose run --rm init php xcat Restore storage/backups/文件名.zip
```

### 退回旧版本

升级之后的订单、用户、设置，和对 `.config.php`、订阅模板的修改都会丢失。在放 `compose.yaml` 的目录里运行，问「继续？(y/N)」时输入 `y`，中途断了就再运行一次：

```bash
docker compose run --rm -u root -v "$PWD/.env:/.env" init php docker/rollback.php && docker compose up -d
```

升级失败、网站没起来时也用这一条，不要先改 `.env`。26.4.1 及更早的镜像里没有这条命令，从它们升上来以后才能用。

升级后在「设置 → IM」点过「Reset Webhook Token」的，退回后点一次「Set Webhook」；退回 26.3.1 或更早的版本，点过「Set Webhook」的也要再点一次。

## 用别的数据库

在第一次 `docker compose up -d` 之前写好 `.env`。已经在用的站点改这些变量不会把数据搬过去，得到的是一个空站点。

### PostgreSQL、MySQL 和自己的 MariaDB

[安装](#安装)那一块里的 `docker compose up -d` 留到改完 `.env` 再运行。先在数据库服务器上建好用户和空的库，PostgreSQL 这样建：

```sql
CREATE USER sspanel PASSWORD '数据库密码';
CREATE DATABASE sspanel OWNER sspanel ENCODING 'UTF8' TEMPLATE template0;
```

再在 `.env` 里写，`SSPANEL_DB_PASSWORD` 替换原来的那一行：

```bash
SSPANEL_DB_DRIVER=pgsql
SSPANEL_DB_HOST=192.0.2.10
SSPANEL_DB_PASSWORD=数据库密码
```

`SSPANEL_DB_DRIVER` 在 PostgreSQL 15 到 19 写 `pgsql`，MySQL 8.4 以上写 `mysql`，MariaDB 10.11 以上写 `mariadb`。

端口不是 `5432`（PostgreSQL）或 `3306`（另外两种）的，加上 `SSPANEL_DB_PORT`。库名和用户名不是 `sspanel` 的，加上 `SSPANEL_DB_DATABASE` 和 `SSPANEL_DB_USERNAME`。

数据库装在本机时，`SSPANEL_DB_HOST` 也不能写 `127.0.0.1` 或 `localhost`，要写本机的内网 IP，并让数据库监听这个地址。

### SQLite

只适合用户不多的站点。用这一块代替[安装](#安装)里的：

```bash
mkdir sspanel && cd sspanel
curl -fsSLO https://raw.githubusercontent.com/Anankke/SSPanel-UIM/master/docker/compose.yaml
cat > .env <<EOF
SSPANEL_BASE_URL=https://panel.example.com
SSPANEL_DB_PASSWORD=$(openssl rand -hex 24)
SSPANEL_DB_DRIVER=sqlite
EOF
docker compose up -d
```

### 不运行自带的 MariaDB

在 `compose.yaml` 里删掉 `mariadb` 服务，以及 `init` 的 `depends_on` 下面 `mariadb` 那两行。

### SQL Server

官方镜像不带驱动，安装它就是接受微软的[许可条款](https://aka.ms/odbc18eula)。在 `compose.yaml` 旁边建一个 `Dockerfile`：

```dockerfile
ARG SSPANEL_VERSION=latest
FROM ghcr.io/anankke/sspanel-uim:${SSPANEL_VERSION}
USER root
RUN install-php-extensions pdo_sqlsrv
USER www-data
```

在 SQL Server 2019 以上建好空的库，数据库用户要是它的 `db_owner`。再在库里运行一次，`sspanel` 换成你的库名，不然备份时网站的写入都要等：

```sql
ALTER DATABASE [sspanel] SET ALLOW_SNAPSHOT_ISOLATION ON
```

在 `.env` 里写：

```bash
SSPANEL_IMAGE=sspanel-uim-sqlsrv
SSPANEL_DB_DRIVER=sqlsrv
SSPANEL_DB_HOST=192.0.2.10
SSPANEL_DB_USERNAME=sspanel
SSPANEL_DB_PASSWORD=数据库密码
```

构建并启动：

```bash
docker build --pull -t sspanel-uim-sqlsrv .
docker compose up -d
```

`.env` 里写了 `SSPANEL_VERSION` 的，构建时带上同一个版本号，例如：

```bash
docker build --pull --build-arg SSPANEL_VERSION=27.0.0 -t sspanel-uim-sqlsrv:27.0.0 .
```

升级时不用上面[升级](#升级)那一条：`.env` 里写了 `SSPANEL_VERSION` 的先改成新版本号，重新构建后再运行 `docker compose up -d`。退回旧版本之前，先构建升级前的那个版本。

自己在库里加过东西的，有几样备份不了，见[用别的数据库](./manual-install.md#用别的数据库)。升级时 `init` 因此停下的，先用 SQL Server 自己的备份，再运行它打印的命令跳过这一次备份，然后重新运行 `docker compose up -d`。

## 其他设置

时区等少数设置写在 `/data/sspanel/.config.php` 末尾，改完执行 `docker compose restart web cron`。

## 反向代理

前面有 Nginx、Cloudflare 等负责证书时，在 `.env` 里加 `SERVER_NAME=:80`，代理在本机的再加 `SSPANEL_HTTP_PORT=127.0.0.1:8080` 和 `SSPANEL_HTTPS_PORT=127.0.0.1:8443`。

在 `compose.yaml` 的 `web` 服务下加：

```yaml
    environment:
      CADDY_GLOBAL_OPTIONS: |
        servers {
          trusted_proxies static 127.0.0.1/32 172.16.0.0/12
          trusted_proxies_strict
          client_ip_headers X-Forwarded-For
        }
```

`trusted_proxies` 填前置代理的地址段，本机 Nginx 如上例。Cloudflare 填其公布的 [IP 段](https://www.cloudflare.com/ips/)，并把 `client_ip_headers` 设为 `CF-Connecting-IP`。
