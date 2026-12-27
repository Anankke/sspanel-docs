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

首次启动由 `init` 服务建库、运行迁移并导入默认设置，完成后才启动 `web`、`cron` 与 `push`。

## 创建管理员

用下面的命令创建管理员账号：

```bash
docker compose exec web php xcat Tool createAdmin admin@example.com 'your-password'
```

## 升级

在放 `compose.yaml` 的目录里运行，`<新版本号>` 换成要升到的版本，例如 `26.5.0`：

```bash
sed -i '/^[^#]*SSPANEL_VERSION *=[^#a-z]*[0-9<]/s/=.*/=<新版本号>/' .env && docker compose pull && docker compose up -d
```

`.env` 里写了 `SSPANEL_VERSION` 的，这一行会改成新版本；没写的升到最新版。

换成另一个版本的镜像后第一次 `docker compose up` 时，`init` 先把数据库、`.config.php` 和站点自己的订阅模板备份到 `/data/sspanel/backups`，再运行迁移。然后去掉 `/data/sspanel/appprofile.php` 里和某一版默认模板完全相同的块，改过的保留，原文件存为 `appprofile.php.bak`。从 26.3.2 及以前的版本升上来也一样。备份失败时 `init` 停下，数据库不动。

迁移失败时 `docker compose up -d` 报错，`web`、`cron` 与 `push` 保持停止，站点无法访问。用 `docker compose logs init` 查看原因，修好后再运行一次 `docker compose up -d`，或者[退回旧版本](#退回旧版本)。再运行不会多存一份备份。

上一次升级时断电、数据库停掉或被强行结束的，也是再运行一次 `docker compose up -d`，它会接着做。

升级以后要检查和动手的事，见[升级之后](../troubleshooting/common-issues#升级之后)。

### 想要几秒内生效才换：加上节点推送

新装的站自带 `push` 服务：封禁、换密码、改限速这类改动，几秒内就告诉 Xboard-Node，别的后端照旧每分钟来取。`compose.yaml` 是 26.4.1 及以前下载的，里面没有它，节点都是每分钟来取，不换也不会少什么。

想要的，先照上面升级，再在放 `compose.yaml` 的目录里重新下载它。自己改过这个文件的，换完把改动再加回去，原来那份在 `compose.yaml.bak`：

```bash
cp compose.yaml compose.yaml.bak && curl -fsSLO https://raw.githubusercontent.com/Anankke/SSPanel-UIM/master/docker/compose.yaml && docker compose up -d
```

后台「系统状态」多一行「节点推送」就是好了。已经在运行的节点最多等 5 分钟自己连上，[按机器连的](../configuration/nodes#按机器连的后端)要重启一次节点程序。以后升级和退回都不用管它；退回 26.4.1 或更早的版本以后，`push` 会不停重启，网站和节点不受影响，再升级就好了。

## 备份与恢复

随时可以手动备份，再拷到别的机器：

```bash
docker compose exec web php xcat Backup
docker compose cp web:/data/sspanel/backups .
```

升级时自动存的备份，文件名以 `upgrade-` 或 `failed-` 开头。满 30 天、又不是最近两次成功升级之前的，下一次升级成功后自动删掉。自己存的，以及 26.4.0、26.4.1 升级时存的，不会删。要留住哪一份，给它改个名。

恢复会把数据库、`.config.php` 和订阅模板换成备份里的，备份之后的订单、用户和设置都会丢失。第一条命令列出已有的备份，第二条恢复其中一份，问「继续？(y/N)」时输入 `y`：

```bash
docker compose run --rm init php xcat Restore
docker compose run --rm init php xcat Restore storage/backups/文件名.zip
```

网站和定时任务会自己停下，恢复完再开。备份比现在的版本旧时，会再问一次要不要接着升到现在的版本。中途断了，再运行一次同一条命令。

### 退回旧版本

在放 `compose.yaml` 的目录里运行，问「继续？(y/N)」时输入 `y`：

```bash
docker compose run --rm -u root -v "$PWD/.env:/.env" init php docker/rollback.php && docker compose up -d
```

数据库、`.config.php` 和订阅模板回到上一次升级之前，`.env` 里的 `SSPANEL_VERSION` 改成升级前的版本。升级之后的订单、用户和设置都会丢失。升级失败、网站没起来时也用这一条，不要先改 `.env`。中途断了，再运行一次。

26.4.1 及更早的镜像里没有这条命令，从它们升上来以后才能用。升级前是 26.3.0 的，会退到 26.3.1，两版的数据库一样。以后要再升级，还是用[升级](#升级)那一条命令。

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

升级时不用上面[升级](#升级)那一条：`.env` 里写了 `SSPANEL_VERSION` 的，先改成新版本号，重新构建后再运行 `docker compose up -d`。退回旧版本之前，先照升级前的版本号构建那个版本，镜像还在的不用。

备份和恢复都和别的库一样。自己在库里加过东西的，有几样备份不了，见手动安装的[用别的数据库](./manual-install#用别的数据库)。升级时 `init` 因此停下的，先用 SQL Server 自己的备份，再运行它打印的命令跳过这一次备份，然后重新运行 `docker compose up -d`。

## 其他设置

站点设置在后台「设置」里修改。时区等少数设置写在数据卷的 `/data/sspanel/.config.php` 末尾，改完执行 `docker compose restart web cron`，`push` 会自己重启。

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
