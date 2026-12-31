---
sidebar_position: 1
title: 常见问题
description: SSPanel-UIM 常见问题解决方案
---

# 常见问题解决

## 安装问题

在站点目录里处理：

- `Your requirements could not be resolved to an installable set of packages.`：PHP 要 8.4 以上。换过 PHP 版本的，先 `rm composer.lock`，再运行 `composer install --no-dev --optimize-autoloader`
- `Failed opening required '/var/www/sspanel/vendor/autoload.php'`：依赖没装好，运行 `rm -rf vendor && composer clear-cache && composer install --no-dev --optimize-autoloader`
- `SQLSTATE[HY000] [2002] No such file or directory`：`config/.config.php` 里的 `$_ENV['db_host']` 写 `127.0.0.1`，不写 `localhost`
- `Failed to open stream: Permission denied`：重新[设置目录权限](../installation/manual-install.md#设置目录权限)

## 更新维护问题

### 更新代码后出现错误

不要只执行 `git pull`，照[下面](#升级到-2640)用 `update.sh` 升级。

### 从 26.1 到 26.7.0 的版本升级 {#升级到-2640}

Docker 站点照 [Docker 部署](../installation/docker-install.md#升级)升级，再看[升级之后](#升级之后)。

比 26.1.0 更早的先升级到 26.1.0。PHP 低于 8.4 的，到了 26.1.0 再把 PHP CLI 和 PHP-FPM 都换成 8.4 或更高版本，装上和原来一样的扩展。

升级会丢掉对仓库里已有文件的修改，包括 `public/favicon.ico` 和 `config/client_display.json`，改过的先存一份。然后在站点目录运行：

```bash
git fetch --tags origin && git checkout 26.8.0 -- update.sh && ./update.sh
```

已经是 26.6.0 或更新的直接运行 `./update.sh`，升级到指定的版本是 `./update.sh release 版本号`。

- 没升成会自己退回，修好提示的问题，再运行同一条命令
- 断线、断电，网站停在 503 的，再运行同一条命令：它接着升级，或者退回升级之前，退回了就再升级一次
- 提示没有备份工具的，Debian、Ubuntu 安装 `mariadb-client`，CentOS、RHEL 安装 `mariadb`，PostgreSQL 要有 `pg_dump`。不想备份就加 `--no-backup`，但升级后不能退回
- 设置了 `opcache.validate_timestamps=0` 的，用 root 运行
- 比 26.3.2 更早的，还要读中间各版的[发布说明](https://github.com/Anankke/SSPanel-UIM/releases)，其中的升级命令和合并 `config/appprofile.php` 的步骤不用做，`auto_detect_ban_number` 改在后台「设置 → 站点 → 节点」填

退回上一次升级之前，升级之后的订单、用户、设置，和对 `.config.php`、订阅模板的修改都会丢失：

```bash
./update.sh rollback
```

升级后在「设置 → IM」点过「Reset Webhook Token」的，退回后点一次「Set Webhook」；退回 26.3.1 或更早的版本，点过「Set Webhook」的也要再点一次。

#### 升级之后

用不到的跳过。从哪个版本升上来都要看：

- **换过 `public/favicon.ico` 的**：照 [LOGO 和浏览器标签图标](../configuration/basic.md#logo-和浏览器标签图标)放到 `public/local/` 再填地址。给 `.ico` 单写过 Nginx `location` 的，要让它找不到文件时转给 `/index.php`
- **改过 `config/client_display.json` 的**：把改动再加上去
- **往「♻️ 自动选择」里加过 `DIRECT` 或别的组的**：FlClash、Stash 新版拿到的这一组里只有节点，要留着就把这一组写回 `url-test`，见[智能选路](../configuration/subscription.md#智能选路)
- **自己写过支付网关的**：`postPayment()` 要带上网关报的金额，`$this->postPayment($单号, (string) $金额)`，不是人民币的第三个参数写币种
- **有带插件的多端口 Shadowsocks 节点的**：V2Ray JSON 和 `/ss` 订阅里不再有它们，让用这两种的用户换成通用订阅
- **在 `local/views/` 里放了整页 `user/invite.tpl`、`user/index.tpl`、`user/edit.tpl` 或 `admin/user/edit.tpl` 的**：照新版的重抄一遍。material 主题只改「邀请规则」的，改成只放 `user/invite_rules.tpl`
- **启用了 PayPal 的**：从 26.4.0 起不可用，在「设置 → 财务」关掉
- **自己写的代码**：
  - `User::removeInvite()` 和 `/user/invite/reset` 没有了，删一条邀请链接用 `DELETE /user/invite/code/{编号}`
  - `Client::readsInClash()` 改用 `Client::reads('clash', $proxy)`
  - `Clash::proxies()` 里现在有带 `reality-opts` 的 AnyTLS 节点，客户端不支持的要自己去掉；序号可能不连续，输出前先 `array_values()`
  - `Base::placeNodes()` 改成 `$this->placeNodes($user, $members, $names)`，`$names` 留着 `Clash::proxies()` 的序号
  - 自己加的叫 `loon` 的订阅格式要换个名字，不然会被自带的盖住
  - `league/html-to-markdown` 和 `vectorface/googleauthenticator` 要自己装
  - `App\Services\MFA\FIDO` 没有了，安全密钥也归 `App\Services\MFA\WebAuthn`，它的登记和验证方法换了参数
  - `IM\Telegram::sendHtml()` 写成 `sendHtml(string $to, string $html)`，两个参数都必填
  - `Notification::notifyAdmin()`、`notifyUser()`、`notifyAllUser()` 发到聊天软件时也按 HTML 读，内容里的名字先用 `htmlspecialchars()` 处理

从 26.4.0 及以前升上来的还要看：

- **用 CDN 的**：缓存键里要保留查询字符串
- **在 `appprofile.php` 里给 `SingBox_Config` 整个重新赋过值的**：要让 sing-box 1.11 到 1.13 也能用，改成只写改动的几项，见[订阅模板](../configuration/subscription.md#订阅模板)
- **给 `V2RayJson_Config` 整个重新赋过值的**：把订阅存成文件，用 `v2ray test -c 文件 -format jsonv5` 检查自己加的内容
- **自己写的代码**：`user.theme` 为空表示跟随站点

从 26.1、26.2、26.3 升上来的还要看：

- **易支付（EPay）**：网关要开着 `submit.php`（页面跳转支付），只开 `mapi.php` 的不能用。每种支付方式点一次，看到收银台就行
- **「等级到期时把流量重置为（GB）」填了负数的**：到期后已用流量现在会保留，想清零就填 0 或更大的数
- **自己写的代码**：
  - 从 `.config.php` 读站点名称、主题、请求限制这类设置的，改用 `App\Models\Config::obtain()`
  - 直接改 `is_banned` 的，改用 `App\Services\AccountStanding`；改订单、账单的，改用 `App\Services\Purchase\Purchase`；改等级、流量的，改用 `App\Services\Entitlement`
- **从 26.1 升上来、有跑着 TLS 的 VMess 节点的**：自定义配置里要写 `"security": "tls"`，不然 sing-box 客户端连不上

### 备份与恢复

依次是备份到 `storage/backups`、列出已有的备份、恢复其中一份：

```bash
php xcat Backup
php xcat Restore
php xcat Restore storage/backups/文件名.zip
```

恢复只换数据库、`.config.php` 和订阅模板，不换代码。中途断了，再运行一次同一条命令。

升级时自动存的备份（文件名以 `upgrade-` 或 `failed-` 开头）满 30 天、又不是最近两次成功升级之前的会自动删掉，要长期留的另存一份。自己存的，以及 26.4.1 及以前升级时存的，要自己清理。

### 等不到表的锁

升级停在 `waiting for the tables`，或者提示 `等不到表 user 的锁` 的，是别的连接占着这张表，多半是开着没关的数据库客户端。断开它，再运行一次同一条命令，Docker 站点升级时是 `docker compose up -d`。

找不到是哪个，在 MariaDB 或 MySQL 里用 root 查，`db` 是站点的库、`Command` 是 `Sleep` 的最可能，`14` 换成它的 `Id`：

```sql
SHOW PROCESSLIST;
KILL 14;
```

网站停在 503、最后提示 `run: ./update.sh rollback` 的，断开那个连接后运行 `./update.sh rollback`，再升级一次。恢复备份停在一半的，再运行一次提示里的那条 `php xcat Restore`。

### 查看站点是否正常

定时任务完全停止时面板发不出通知，要用外部监控访问 `/healthz`：正常返回 200，数据库连不上、定时任务停止或出错、目录不可写时返回 503。

## 配置问题

### 500 内部服务器错误

在 `config/.config.php` 里设 `$_ENV['debug'] = true;`，再看 `/var/log/php8.4-fpm.log` 和 `/var/log/nginx/error.log`。

### GeoIP2

没有「IP 归属地」一栏的，是没填 MaxMind 许可证密钥，见 [GeoIP2 配置](../configuration/basic.md#geoip2-配置)。显示 `GeoIP2 service not configured` 的，是数据库文件损坏，运行 `php xcat Tool updateGeoIP2`。

## 节点问题

节点离线的，在节点服务器上测试能不能连到面板：

```bash
curl -v https://sspanel.example.com/mod_mu/nodes/{node_id}/info?key={muKey}
```

流量统计异常的，先在节点上同步时间：`ntpdate -u ntp.aliyun.com`。

## 登录会话问题

### 点登录后又回到登录页

要用 `https://` 加域名访问，用 `http://` 登录不上。面板前面有 CDN 或反向代理的，访客到 CDN 这一段也要用 HTTPS。

### 登录后自动退出

在后台「设置 → 站点 → 账户」关掉「登录状态和 IP 绑定」「登录状态和设备绑定」。登录时没勾选「记住此设备」的，停下半小时到 1 小时后退出；勾选的保持 7 天，天数在同一页改。

### 通行密钥和验证器都丢了

在后台编辑这个用户，点「清掉全部验证方式」，再用密码登录。站长自己进不去的，运行 `php xcat Tool disableMfa 邮箱`，Docker 站点前面加 `docker compose exec web`。

## Cloudflare CDN 问题

### 订阅链接配置 CDN 后不更新

缓存规则命中了订阅链接，**Edge TTL** 又选了 **Ignore cache-control header and use this TTL** 或设了 **Status Code TTL** 时才会这样。Edge TTL 改成 **Use cache-control header if present** 并去掉 Status Code TTL，或者让规则不包括 `/sub/` 和 `/api/v1/client/subscribe`。
