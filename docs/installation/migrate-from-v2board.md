---
sidebar_position: 4
title: 从 V2Board、Xboard 迁移
description: 把 V2Board 1.7.4、wyx2685 分支或 Xboard 站点搬到 SSPanel-UIM，并逐项核对
keywords: [SSPanel, V2Board, Xboard, wyx2685, 迁移, 导入]
---

# 从 V2Board、Xboard 迁移

两条命令可以把 V2Board 或 Xboard 站点搬到一个新装的 SSPanel-UIM：

- `php xcat V2board import`：读旧站的数据库，写进空的新站。旧站只读，不会被改动。
- `php xcat V2board compare`：替每个节点后端、每个用户向新旧两站各问一遍，逐项比对，有不同就列出来。

搬完以后，节点后端的配置、用户的客户端、用户手里的订阅地址都不用改，把域名指向新站即可。

支持的旧站：

| 旧站 | 版本 | 数据库 |
| --- | --- | --- |
| V2Board 原版 | 1.7.4 | MySQL、MariaDB |
| V2Board wyx2685 分支 | 当前版本 | MySQL、MariaDB |
| Xboard | 当前版本，旧版要先更新 | SQLite、MySQL、MariaDB、PostgreSQL |

新站用[支持的哪种数据库](./manual-install#用别的数据库)都可以。

## 准备

### 装好新站

按[手动安装](./manual-install)或 [Docker 部署](./docker-install)装一个新站，先不要创建管理员、节点和商品：导入只往空库里写，旧站的管理员会带过来，密码不变。

旧站用 SQLite 或 PostgreSQL 的，新站的 PHP 要有对应的扩展，例如 Debian 上的 `php8.4-sqlite3`、`php8.4-pgsql`。官方 Docker 镜像这几种都能读，只有 26.4.0 的读不了 PostgreSQL。

以下命令都在新站的根目录里跑，Docker 站点在每条 `php xcat` 前加 `docker compose exec web`。

### 准备旧站的文件

在新站的服务器上建一个目录，这里用 `/root/old`，把旧站的这些文件放进去：

- **V2Board**：`.env` 和 `config/v2board.php`。改过订阅模板的，再放 `resources/rules/` 里以 `custom.` 开头的文件。
- **Xboard，用 MySQL 或 PostgreSQL**：只要 `.env`。
- **Xboard，用 SQLite**（官方 Docker 装法的默认）：`.env` 和库文件。库文件的位置写在 `.env` 的 `DB_DATABASE` 里，一般是 `.docker/.data/database.sqlite`。旁边如果有 `database.sqlite-wal` 和 `database.sqlite-shm`，要一起拷，不然会缺最近的数据，命令看出来少了会提醒。跑命令的用户要能写这个目录，不然打不开库。

库文件、`v2board.php` 和 `custom.` 开头的文件也可以直接放在 `.env` 旁边，不建子目录。

Docker 站点要把这个目录拷进容器，后面命令里的 `/root/old` 都换成 `/data/old`。以后重拷也用这三条：

```bash
docker compose exec -u root web rm -rf /data/old
docker compose cp /root/old web:/data/old
docker compose exec -u root web chown -R www-data /data/old
```

用 MySQL 或 PostgreSQL 的，改一下 `/root/old/.env`：`DB_HOST` 改成从新站能连到的地址，账号最好换成一个只读的。

```sql
CREATE USER 'readonly'@'新站的 IP' IDENTIFIED BY '一个随机密码';
GRANT SELECT ON 旧站的库名.* TO 'readonly'@'新站的 IP';
```

### 节点密钥和地址

不用自己填。导入时会照旧站后台的设置改好新站 `config/.config.php`（Docker 站点是数据卷里的 `/data/sspanel/.config.php`）里的三项，原来的文件存成 `.config.php.bak`：

| 项 | 照旧站的 |
| --- | --- |
| `muKey` | `server_token`，Xboard 后台叫「通讯密钥」 |
| `webAPIUrl` | 站点网址 |
| `subUrl` | 订阅网址，填了几个的用第一个，没填的用站点网址 |

只有这几种情况要你改，导入结束时会写明改哪一行：

- 节点后端里填的面板地址和旧站后台的站点网址不一样：把 `webAPIUrl` 改成后端里填的，以 `https://` 开头，结尾不带 `/`，有端口的写上端口。
- 旧站后台没有填站点网址。
- Docker 站点在 `.env` 里写了 `SSPANEL_MU_KEY`：改成旧站的 `server_token`，再执行 `docker compose up -d`。
- `config/.config.php` 不让跑命令的用户写。

### Docker 站点另外要做的

比对要从本机用 HTTP 连新站。在 `.env` 里加一行，新站自己的域名照常走 HTTPS：

```bash
SERVER_NAME=新站的域名, :80
```

Docker 站点的定时任务装好就在跑，搬完之前先停掉：

```bash
docker compose up -d
docker compose stop cron
```

## 先试一次

旧站照常开着，先导一次，看看会带来什么：

```bash
php xcat V2board import /root/old
```

命令会报出每样东西带来多少、哪些没有带过来、哪些要你处理。要么全部导入，要么一样都不写，中途出错不会留下半个站。

再把两站比一遍。比的时候会临时关掉新站的请求限制和订阅日志，比完或者中途停下都会恢复：

```bash
php xcat V2board compare /root/old http://旧站地址 http://新站地址
```

两个地址要各自直接连到旧站和新站，不能经过 CDN。新站在本机的话，可以写 `http://127.0.0.1:端口`；Docker 站点写 `http://127.0.0.1`，不带端口。

最后一行是「两站相同」就可以搬了。「本来就不同」后面列的是预先知道、不影响搬家的差别，见下面的[搬过来以后不一样的地方](#搬过来以后不一样的地方)。旧站这时还在跑，导入之后有人注册、付款或到期，也会报出几处不同，重新导一次再比就没有了。

试过以后把新站的库清空，正式搬的时候重新导，空表和设置由 `import` 自己建：

```sql
DROP DATABASE sspanel;
CREATE DATABASE sspanel CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

用别的数据库的，照装新站时的做法重新建一个空库；SQL Server 删库以后，库里的用户和快照隔离也要重新设。

Docker 站点用这一条：

```bash
docker compose exec mariadb sh -c 'mariadb -u sspanel -p"$MARIADB_PASSWORD" -e "DROP DATABASE sspanel; CREATE DATABASE sspanel CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"'
```

## 正式搬

1. **停旧站**：停掉旧站的定时任务和队列（V2Board 是 crontab 里的 `schedule:run` 和 `horizon`），再让旧站的 Web 服务器只回答新站的 IP。旧站的程序和数据库先开着，比对时还要问它。
2. **拷最新的数据**：SQLite 的库文件连同 `-wal`、`-shm` 重新拷一次，Docker 站点再跑一遍[准备旧站的文件](#准备旧站的文件)里拷进容器的三条命令。用 MySQL 或 PostgreSQL 的不用。
3. **导入**：`php xcat V2board import /root/old`。
4. **比对**：跑 `php xcat V2board compare`，看到「两站相同」再往下走。
5. **看设置**：站点名、注册方式、新用户试用、返利比例、提现、到期和流量提醒、发信和能注册的邮箱后缀会照旧站填好。支付方式带过来以后都没有启用，在后台「设置 → 财务」核对了再打开，见[支付方式](#支付方式)。导入时写着没有带过来的，在后台填。
6. **改域名**：把旧站的域名（用户用的、节点后端用的、订阅用的）都解析到新站，新站的 Web 服务器要认这几个域名，并有它们的证书。后端里填的是 `http://` 的，新站的 80 端口也要直接回答，不能跳转到 HTTPS。

   Docker 站点把 `.env` 里的 `SERVER_NAME` 换成新站和旧站的全部域名，用逗号隔开，再执行 `docker compose up -d`，证书会自动申请。后端里填的是 `http://` 的，那个域名再写一遍带 `http://` 的：

   ```bash
   SERVER_NAME=新站的域名, 旧站的域名, 旧站的订阅域名, http://旧站的域名
   ```

7. **开定时任务**：按安装文档加上新站的定时任务。Docker 站点在上一步执行 `docker compose up -d` 时已经开了。

改完域名后，在用户中心的「节点」页看每个节点的在线状态，几分钟内都应该变成在线。后台「概况」有在线、离线的总数。

**退回去**：把域名指回旧站，再开旧站的定时任务和队列。旧站的数据没有动过，改域名之后在新站发生的流量和付款不会回到旧站。

## 带过来的和不带的

| 带过来 | 说明 |
| --- | --- |
| 用户 | 编号、邮箱、密码、UUID、订阅令牌、流量、到期时间、封禁、上级。很早以前从别的面板带进旧站的密码也照样能登录 |
| 余额 | 旧站能提现的，佣金照旧单独记，满多少元能提现和提现方式也照填；旧站关了提现的，佣金并进余额 |
| 套餐 | 变成商品，几种周期和重置流量的价格都在，不许续费的不能自动续费。一次性的套餐变成另一个商品。流量是 0 的套餐照样带，旧站里 0 就是没有流量、不是不限，会列出来 |
| 订单 | 付过款的，连同账单。付了款还在开通的，由新站的定时任务接着开通。没付的不带，扣住的余额还给用户 |
| 权限组 | 换成等级和群组，每个用户能用的节点不变 |
| 节点 | 见下 |
| 订阅模板 | 改过的 Clash、Surge、Surfboard、Stash 和 sing-box 模板。sing-box 1.14 认不了的旧写法、用了 `fallback` 的分组，以及旧内核 Clash、旧版 sing-box 单独的模板不带，会报出来 |
| 设置 | 发信服务器；Turnstile 人机验证；试用套餐的等级和流量，天数不足一天的按一天；支付宝当面付、易支付和 Stripe 的账号 |
| 其他 | 优惠券、送余额的礼品卡、邀请码、工单、公告、知识库、返利记录，连同还没到账的返利 |

不带的：别的支付方式和支付手续费，reCAPTCHA，个人折扣和个人返利比例，路由规则，统计，主题和插件，送天数、送流量、能用多次或有使用条件的礼品卡。导入结束时会逐样报出个数。

节点带 Shadowsocks、VMess、VLESS、Trojan、Hysteria 2、AnyTLS，Xboard 的 Mieru 也带。下面几种不带，导入时按种类报个数，比对时也单独列出：

- TUIC、Hysteria 1、SOCKS、HTTP、NaiveProxy
- 开了混淆或插件的 Shadowsocks，加密方式是 `aes-192-gcm` 的
- 用 mKCP、QUIC、HTTP/2 传输的，VMess 以外开了 HTTP 伪装的
- 用 REALITY 的 Trojan
- 开了 ECH 的，V2Board 上证书由面板下发的

### 支付方式

新站每种网关只有一个账号，旧站同一种填了几个的，带正在用的第一个，其余的报个数。密钥直接写进新站的设置，命令不会打印出来。打开之前核对这几样：

- **易支付**：旧站填了支付类型的，照着打开对应的通道；没填的，在后台选好要开的通道。
- **Stripe**：点一次「Set Webhook」再打开，旧站的 Webhook 是发给旧站的，不点的话付了款不会到账。
- **支付宝当面付**：不用另外改。

## 搬过来以后不一样的地方

- **管理员**能用所有节点。
- **换套餐**：旧站在下单时就把没用完的部分抵掉，新站是开通新套餐时退进余额，按那一刻的剩余算。旧站关掉了折抵的，新站也不退。
- **返利**：旧站等三天才到账，新站在付款后马上到账。旧站还在等的那几笔，在搬的时候就发，比例和收款人照旧站算，最多比旧站早三天；旧站关了自动确认的，等你确认的那几笔不带，请先在旧站确认或者驳回。
- **端口写成一段的节点**：旧站每次随机给一个端口，新站都给第一个。
- **一次性或限时的订阅地址**（V2Board 的 `show_subscribe_method`）：里面没有真的令牌，搬过来以后失效，用户要到新站重新复制。
- **Xboard 按机器连面板的后端**（填的是 `machine_id` 和机器自己的令牌）：照旧连得上，不用改后端。哪些节点归哪台机器，新站的后台不能改，要用[命令](../configuration/nodes#按机器连的后端)。
- **Xboard 按时段变的节点倍率**：新站一直用平时的那个倍率。
- **Xboard 上流量用完的节点**：旧站只从订阅里拿掉，新站连后端也不给用户，正连着的会断开。
- **Xboard 上开了多路复用的节点**：新站的订阅不再开多路复用，后端照旧接受，已经导入的客户端不受影响。
- **知识库里的按钮**：`copy()` 和 `jump()` 照旧能用，用 `onclick` 调别的函数的要自己改，导入时会报个数。

## 命令停下来的时候

- **新站的库里已经有数据**：按「先试一次」末尾的办法清空重建，再导。
- **有订单付了款，套餐却已经删了**：这种单在旧站也开通不了。请在旧站把钱退给用户，再把订单取消。
- **权限组能用的节点有重叠，又不是一组包含另一组**：新站用等级表示谁能用什么节点，等级高的能用等级低的全部节点。请在旧站把列出来的节点的权限组改成一层包一层，再导。
- **旧站的 Xboard 太旧**：把旧站更新到最新版，再导。
- **连不上旧站的库**：核对 `.env` 里的地址、账号和密码，以及旧站数据库是否允许新站的 IP。用 SQLite 又提示 `unable to open database file` 的，是跑命令的用户不能写库文件所在的目录。
- **新站不认旧站的 server_token**：`muKey` 或 `webAPIUrl` 和旧站的不一样，见[节点密钥和地址](#节点密钥和地址)。
