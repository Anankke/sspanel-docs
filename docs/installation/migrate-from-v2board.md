---
sidebar_position: 4
title: 从 V2Board、Xboard 迁移
description: 把 V2Board 1.7.4、wyx2685 分支或 Xboard 站点搬到 SSPanel-UIM，并逐项核对
keywords: [SSPanel, V2Board, Xboard, wyx2685, 迁移, 导入]
---

# 从 V2Board、Xboard 迁移

把旧站导入一个新装的 SSPanel-UIM，比对两站，再把域名指过来。旧站不会被改动，节点后端、客户端和订阅地址都不用改。

旧站可以是 V2Board 1.7.4、wyx2685 分支的当前版本（MySQL、MariaDB），或者 Xboard 的当前版本（SQLite、MySQL、MariaDB、PostgreSQL），版本旧的 Xboard 要先更新。

## 准备

### 装好新站

按[手动安装](./manual-install.md)或 [Docker 部署](./docker-install.md)装一个新站，不要创建管理员、节点和商品：导入只往空库里写，旧站的管理员会带过来，密码不变。

旧站用 SQLite 或 PostgreSQL 的，新站的 PHP 要有对应的扩展，例如 Debian 上的 `php8.4-sqlite3`、`php8.4-pgsql`，Docker 镜像自带。

以下命令都在新站的根目录里运行，Docker 站点在每条 `php xcat` 前加 `docker compose exec web`。

### 准备旧站的文件

在新站的服务器上建一个目录 `/root/old`，把旧站的这些文件直接放进去，不建子目录：

- **V2Board**：`.env` 和 `config/v2board.php`。改过订阅模板的，再放 `resources/rules/` 里以 `custom.` 开头的文件
- **Xboard**：`.env`。用 SQLite 的再放库文件，位置写在 `.env` 的 `DB_DATABASE` 里，一般是 `.docker/.data/database.sqlite`；旁边有 `database.sqlite-wal` 和 `database.sqlite-shm` 的要一起拷，不然会缺最近的数据。运行命令的用户要能写这个目录

用 MySQL 或 PostgreSQL 的，把 `/root/old/.env` 里的 `DB_HOST` 改成从新站能连到的地址，账号最好换成一个只读的，MySQL 这样建：

```sql
CREATE USER 'readonly'@'新站的 IP' IDENTIFIED BY '一个随机密码';
GRANT SELECT ON 旧站的库名.* TO 'readonly'@'新站的 IP';
```

Docker 站点再把这个目录拷进容器，后面命令里的 `/root/old` 都换成 `/data/old`：

```bash
docker compose exec -u root web rm -rf /data/old
docker compose cp /root/old web:/data/old
docker compose exec -u root web chown -R www-data /data/old
```

### 节点密钥和地址

导入时会照旧站填好新站 `config/.config.php`（Docker 站点是 `/data/sspanel/.config.php`）里的 `muKey`、`webAPIUrl` 和 `subUrl`。要自己改的，导入结束时会写明，例如：

- 节点后端里填的面板地址和旧站后台的站点网址不一样：把 `webAPIUrl` 改成后端里填的，以 `https://` 开头，结尾不带 `/`，有端口的写上端口
- Docker 站点在 `.env` 里写了 `SSPANEL_MU_KEY`：改成旧站的 `server_token`，再执行 `docker compose up -d`

### Docker 站点另外要做的

比对要用 HTTP 连新站，在 `.env` 里加一行：

```bash
SERVER_NAME=新站的域名, :80
```

搬完之前停掉定时任务：

```bash
docker compose up -d
docker compose stop cron
```

## 先试一次

旧站照常开着，导入，再比对：

```bash
php xcat V2board import /root/old
php xcat V2board compare /root/old http://旧站地址 http://新站地址
```

两个地址要直接连到旧站和新站，不能经过 CDN。新站在本机的写 `http://127.0.0.1:端口`，Docker 站点写 `http://127.0.0.1`。

最后一行是「两站相同」就可以搬了，「本来就不同」后面列的不影响。导入之后旧站有人注册、付款或到期，也会报出几处不同，重新导一次再比。

重新导入用同一条命令，它会先清空新站的整个库，试搬以后在新站后台改过的设置也会没有。

## 正式搬

1. **停旧站**：停掉定时任务和队列（V2Board 是 crontab 里的 `schedule:run` 和 `horizon`），让 Web 服务器只回答新站的 IP。程序和数据库先开着，比对时要用。
2. **拷最新的数据**：用 SQLite 的，库文件连同 `-wal`、`-shm` 重新拷一次，Docker 站点再运行一遍[准备旧站的文件](#准备旧站的文件)里的三条命令。
3. **导入和比对**：再运行一次 `import` 和 `compare`，看到「两站相同」再往下走。
4. **看设置**：导入时写着没有带过来的，在后台填。支付方式都没有启用，核对了再打开，见[支付方式](#支付方式)。
5. **改域名**：把旧站的域名（用户用的、节点后端用的、订阅用的）都解析到新站，新站的 Web 服务器要认这几个域名，并有它们的证书。后端里填的是 `http://` 的，新站的 80 端口也要直接回答，不能跳转到 HTTPS。

   Docker 站点改 `.env` 里的 `SERVER_NAME`，再执行 `docker compose up -d`。后端里填的是 `http://` 的，那个域名再写一遍带 `http://` 的：

   ```bash
   SERVER_NAME=新站的域名, 旧站的域名, 旧站的订阅域名, http://旧站的域名
   ```

6. **开定时任务**：照[手动安装](./manual-install.md#添加定时任务)加上，Docker 站点上一步已经开了。

几分钟内，用户中心的「节点」页里每个节点都应该变成在线。

**退回去**：把域名指回旧站，再开旧站的定时任务和队列。改域名之后在新站发生的流量和付款不会回到旧站。

## 不带过来的

- **节点**：
  - TUIC 4、Hysteria 1、SOCKS、HTTP、NaiveProxy
  - 开了混淆或插件的 Shadowsocks，加密方式是 `aes-192-gcm` 的
  - 用 mKCP、QUIC、HTTP/2 传输的，VMess 以外开了 HTTP 伪装的
  - 用 REALITY 的 Trojan
  - 开了 ECH 的，V2Board 上证书由面板下发的
- **订阅模板**：用了 `fallback` 的分组，sing-box 1.14 认不了的旧写法，旧内核 Clash 和旧版 sing-box 单独的模板
- **支付**：支付宝当面付、易支付和 Stripe 以外的支付方式，支付手续费
- **优惠**：送天数、送流量、能用多次或有使用条件的礼品卡；只限重置流量包的优惠券带过来但停用
- **其他**：没付的订单（扣住的余额还给用户），reCAPTCHA，路由规则，统计，主题和插件

### 支付方式

每种网关只带正在用的第一个账号。

- **易支付**：旧站没填支付类型的，在后台选好要开的通道
- **Stripe**：先点一次「Set Webhook」再打开，不点的话付了款不会到账

## 搬过来以后不一样的地方

- **返利**：旧站关了自动确认的，等你确认的那几笔不带，搬之前先在旧站确认或者驳回。
- **一次性或限时的订阅地址**（V2Board 的 `show_subscribe_method`）：搬过来以后失效，用户要到新站重新复制。
- **Xboard 按机器连面板的后端**：照旧连得上，以后改哪些节点归哪台机器要用[命令](../configuration/nodes.md#按机器连的后端)。
- **Xboard 上停用的节点**：按机器连的，以后要恢复，除了改状态，还要用[命令](../configuration/nodes.md#按机器连的后端)把它加回那台机器。按节点连的，带过来还能用，导入时会列出来，不要的自己停用。
- **Xboard 按时段变的节点倍率**：时段是上海时间，新站的 `timeZone` 和它不同时不带，一直用平时的倍率。
- **知识库里的按钮**：`copy()` 和 `jump()` 照旧能用，用 `onclick` 调别的函数的要自己改。

## 命令停下来的时候

- **新站的库里已经有数据**：换一个空库，或者自己清空重建，再运行一次。
- **导入到一半断掉，网站打不开了**：再运行一次同样的命令。它给出一条 `php xcat Restore` 的，照着运行完再重新导。
- **等不到表的锁**：断开占着新站的表的连接，再运行一次，见[等不到表的锁](../troubleshooting/common-issues.md#等不到表的锁)。
- **有订单付了款，套餐却已经删了**：在旧站把钱退给用户，再取消订单。
- **权限组能用的节点有重叠，又不是一组包含另一组**：在旧站把列出来的节点的权限组改成一层包一层，再导。
- **连不上旧站的库**：核对 `.env` 里的地址、账号和密码，以及旧站数据库是否允许新站的 IP。提示 `unable to open database file` 的，是运行命令的用户不能写库文件所在的目录。
- **新站不认旧站的 server_token**：`muKey` 或 `webAPIUrl` 和旧站的不一样，见[节点密钥和地址](#节点密钥和地址)。
