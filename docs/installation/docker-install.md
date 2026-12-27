---
sidebar_position: 3
title: Docker 部署
description: 用官方镜像和 docker compose 部署 SSPanel-UIM
keywords: [SSPanel, Docker, docker compose, 部署]
---

# Docker 部署

官方镜像 `ghcr.io/anankke/sspanel-uim` 包含面板代码、PHP 8.4 和 FrankenPHP。FrankenPHP 内置 Caddy，自动签发与续期 HTTPS 证书。镜像支持 amd64 与 arm64。

支持的部署形态是单机 `docker compose`，多个 `web` 副本同时首次启动不在支持范围内。

## 安装

先装好 Docker 和 compose 插件。`docker compose version` 能显示版本号的不用装，没有的用 root 运行：

```bash
curl -fsSL https://get.docker.com | sh
```

域名需先解析到本机，80 与 443 端口需可从公网访问，证书在首次启动时申请。

下面这一块粘贴完就装好了，用的是自带的 MariaDB。想用别的数据库，先看[用别的数据库](#用别的数据库)，不要先运行它。`https://panel.example.com` 换成自己的地址。

```bash
mkdir sspanel && cd sspanel
curl -fsSLO https://raw.githubusercontent.com/Anankke/SSPanel-UIM/master/docker/compose.yaml
cat > .env <<EOF
SSPANEL_BASE_URL=https://panel.example.com
SSPANEL_DB_PASSWORD=$(openssl rand -hex 24)
EOF
docker compose up -d
```

`.env` 中必须有这两行，`SSPANEL_BASE_URL` 以 `https://` 开头且不以 `/` 结尾。

其余可选变量见仓库中的 `docker/.env.example` 和[官方 README](https://github.com/Anankke/SSPanel-UIM/blob/master/docker/README.md)。

首次启动由 `init` 服务建库、运行迁移并导入默认设置，完成后才启动 `web` 与 `cron`。

## 创建管理员

用下面的命令创建管理员账号：

```bash
docker compose exec web php xcat Tool createAdmin admin@example.com 'your-password'
```

## 升级

`.env` 里写了 `SSPANEL_VERSION` 的，先把它改成新版本号，例如 `26.4.1`。然后执行：

```bash
docker compose pull
docker compose up -d
```

换成另一个版本的镜像后第一次 `docker compose up` 时，`init` 先把数据库、`.config.php` 和站点自己的订阅模板备份到 `/data/sspanel/backups`，再运行迁移。然后去掉 `/data/sspanel/appprofile.php` 里和某一版默认模板完全相同的块，改过的保留，原文件存为 `appprofile.php.bak`。从 26.3.2 及以前的版本升上来也一样。备份失败时 `init` 停下，数据库不动。

迁移失败时 `docker compose up -d` 报错，`web` 与 `cron` 保持停止，站点无法访问。用 `docker compose logs init` 查看原因，修好后再运行一次 `docker compose up -d`，或者[退回旧版本](#退回旧版本)。每运行一次都会多一份备份，第一份才是升级前的。

日志里是 `Another migration is running` 的，是上一次升级时断电、数据库停掉或被强行结束，留下了一把锁。先清掉它再运行：

```bash
docker compose exec mariadb sh -c 'mariadb -u sspanel -p"$MARIADB_PASSWORD" sspanel -e "TRUNCATE migration_locks"'
docker compose up -d
```

用自己的数据库服务器的，在那个库里执行 `TRUNCATE TABLE migration_locks`。用 SQLite 的，第一条命令换成：

```bash
docker compose run --rm init php -r '(new SQLite3("/data/sspanel/sspanel.sqlite"))->exec("DELETE FROM migration_locks");'
```

升级以后要检查和动手的事，见[升级之后](../troubleshooting/common-issues#升级之后)。

## 备份与恢复

随时可以手动备份。备份不会自动删除，请定期拷到别的机器并清理旧的：

```bash
docker compose exec web php xcat Backup
docker compose cp web:/data/sspanel/backups .
```

恢复会把数据库、`.config.php` 和订阅模板换成备份里的，备份之后的订单、用户和设置都会丢失。第二条命令列出已有的备份，第三条恢复其中一份，问「继续？(y/N)」时输入 `y`：

```bash
docker compose stop web cron
docker compose run --rm init php xcat Restore
docker compose run --rm init php xcat Restore storage/backups/文件名.zip
docker compose up -d
```

### 退回旧版本

迁移运行后不能直接换回旧版本镜像。先停站，列出备份，恢复升级时生成的第一份，问「继续？(y/N)」时输入 `y`：

```bash
docker compose stop web cron
docker compose run --rm init php xcat Restore
docker compose run --rm init php xcat Restore storage/backups/文件名.zip
```

恢复完成以后，再把 `.env` 里的 `SSPANEL_VERSION` 改成升级前的版本，例如 `SSPANEL_VERSION=26.3.2`，没有这一行就加上。不要先改：26.3.2 及以前的镜像里没有恢复命令。然后启动：

```bash
docker compose up -d
```

升级后在「设置 → IM」点过「Reset Webhook Token」的，退回后点一次「Set Webhook」；退回 26.3.1 或更早的版本，点过「Set Webhook」的也要再点一次。

## 用别的数据库

默认用自带的 MariaDB，没有特别的理由不用换。要换的，在第一次 `docker compose up -d` 之前写好 `.env`，不用改 `compose.yaml`：SQLite 用[下面](#sqlite)那一整块安装；别的把[安装](#安装)那一块里的 `docker compose up -d` 留到改完 `.env` 再运行。要用 26.4.1 或更新的镜像。

备份、恢复和升级的命令都和上面一样。已经在用的站点改这些变量不会把数据搬过去，得到的是一个空站点。

### PostgreSQL、MySQL 和自己的 MariaDB

先在数据库服务器上建好用户和空的库。PostgreSQL 支持 15 到 19：

```sql
CREATE USER sspanel PASSWORD '数据库密码';
CREATE DATABASE sspanel OWNER sspanel ENCODING 'UTF8' TEMPLATE template0;
```

再在 `.env` 里写明种类、地址和密码，`SSPANEL_DB_PASSWORD` 替换原来的那一行：

```bash
SSPANEL_DB_DRIVER=pgsql
SSPANEL_DB_HOST=192.0.2.10
SSPANEL_DB_PASSWORD=数据库密码
```

| 数据库 | `SSPANEL_DB_DRIVER` | 默认端口 |
| --- | --- | --- |
| MariaDB 10.11 以上 | `mariadb`，或者不写 | `3306` |
| MySQL 8.4 以上 | `mysql` | `3306` |
| PostgreSQL 15 到 19 | `pgsql` | `5432` |

端口不是默认的，加上 `SSPANEL_DB_PORT`。库名和用户名不是 `sspanel` 的，加上 `SSPANEL_DB_DATABASE` 和 `SSPANEL_DB_USERNAME`。

`SSPANEL_DB_HOST` 是从容器里连的地址。数据库装在本机时也不能写 `127.0.0.1` 或 `localhost`，要写本机的内网 IP，并让数据库监听这个地址。

### SQLite

只适合用户不多的站点。新装时用这一块代替[安装](#安装)里的，`https://panel.example.com` 换成自己的地址：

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

SQLite 用不到 `SSPANEL_DB_PASSWORD`，但这一行要留着。

数据库是数据卷里的 `/data/sspanel/sspanel.sqlite`，首次启动时自动建立。要换位置就设 `SSPANEL_DB_DATABASE`，只能写 `/data` 里的绝对路径。

### 不运行自带的 MariaDB

换了数据库以后，自带的 `mariadb` 仍会启动，空着不用。不想让它运行，就在 `compose.yaml` 里删掉 `mariadb` 服务，以及 `init` 的 `depends_on` 下面 `mariadb` 那两行。

### SQL Server

官方镜像不带 SQL Server 的驱动，因为安装它就是接受微软的[许可条款](https://aka.ms/odbc18eula)。接受的话，在 `compose.yaml` 旁边建一个 `Dockerfile`，在官方镜像上加一层：

```dockerfile
ARG SSPANEL_VERSION=latest
FROM ghcr.io/anankke/sspanel-uim:${SSPANEL_VERSION}
USER root
RUN install-php-extensions pdo_sqlsrv
USER www-data
```

先在服务器（SQL Server 2019 以上）上建好空的库，数据库用户要是它的 `db_owner`。建议打开快照隔离，不然从开始备份到备份完成，网站的写入都要等。在库里运行一次，`sspanel` 换成你的库名：

```sql
ALTER DATABASE [sspanel] SET ALLOW_SNAPSHOT_ISOLATION ON
```

再在 `.env` 里写：

```bash
SSPANEL_IMAGE=sspanel-uim-sqlsrv
SSPANEL_DB_DRIVER=sqlsrv
SSPANEL_DB_HOST=192.0.2.10
SSPANEL_DB_USERNAME=sspanel
SSPANEL_DB_PASSWORD=数据库密码
```

然后构建并启动：

```bash
docker build --pull -t sspanel-uim-sqlsrv .
docker compose up -d
```

`.env` 里写了 `SSPANEL_VERSION` 的，构建时带上同一个版本号，例如：

```bash
docker build --pull --build-arg SSPANEL_VERSION=27.0.0 -t sspanel-uim-sqlsrv:27.0.0 .
```

升级时不运行 `docker compose pull`，重新构建后再运行 `docker compose up -d`。退回旧版本时，改好 `SSPANEL_VERSION` 以后也要先构建那个版本。

备份、恢复和清迁移锁都和别的库一样。自己在库里加过东西的，有几样备份不了，见手动安装的[用别的数据库](./manual-install#用别的数据库)。升级时 `init` 因此停下的，先用 SQL Server 自己的备份，再运行它打印的命令跳过这一次备份，然后重新运行 `docker compose up -d`。

## 其他设置

站点设置在后台「设置」里修改。时区等少数设置写在数据卷的 `/data/sspanel/.config.php` 末尾，改完执行 `docker compose restart web cron`。

不要在容器中运行 `php xcat Update`。

## 反向代理

前面有 Nginx、Cloudflare 等负责证书时，让容器只提供 HTTP。

`.env` 中增加：

```bash
SERVER_NAME=:80
SSPANEL_HTTP_PORT=127.0.0.1:8080   # 代理在本机时
```

在 `compose.yaml` 的 `web` 服务下增加：

```yaml
    environment:
      CADDY_GLOBAL_OPTIONS: |
        servers {
          trusted_proxies static 127.0.0.1/32 172.16.0.0/12
          trusted_proxies_strict
          client_ip_headers X-Forwarded-For
        }
```

`trusted_proxies` 填前置代理的地址段。

本机 Nginx 填 Docker 网桥网段，如上例。

Cloudflare 填其公布的 [IP 段](https://www.cloudflare.com/ips/)，并把 `client_ip_headers` 设为 `CF-Connecting-IP`。
