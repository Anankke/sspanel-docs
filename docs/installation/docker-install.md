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

域名需先解析到本机，80 与 443 端口需可从公网访问，证书在首次启动时申请。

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

`.env` 里写了 `SSPANEL_VERSION` 的，先把它改成新版本号，例如 `26.4.0`。然后执行：

```bash
docker compose pull
docker compose up -d
```

换成另一个版本的镜像后第一次 `docker compose up` 时，`init` 先把数据库、`.config.php` 和站点自己的订阅模板备份到 `/data/sspanel/backups`，再运行迁移。从 26.3.2 及以前的版本升上来也一样。备份失败时 `init` 停下，数据库不动。

迁移失败时 `docker compose up -d` 报错，`web` 与 `cron` 保持停止，站点无法访问。用 `docker compose logs init` 查看原因，修好后再运行一次 `docker compose up -d`，或者[退回旧版本](#退回旧版本)。每运行一次都会多一份备份，第一份才是升级前的。

日志里是 `Another migration is running` 的，是上一次升级时断电、数据库停掉或被强行结束，留下了一把锁。先清掉它再运行：

```bash
docker compose exec mariadb sh -c 'mariadb -u sspanel -p"$MARIADB_PASSWORD" sspanel -e "TRUNCATE migration_locks"'
docker compose up -d
```

升级到 26.4.0 以后要检查和动手的事，见[升级之后](../troubleshooting/common-issues#升级之后)。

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

升级后点过「Set Webhook」的，退回后再点一次。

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
