---
sidebar_position: 1
title: 常见问题
description: SSPanel-UIM 常见问题解决方案
---

# 常见问题解决

本文档收集了 SSPanel-UIM 使用过程中的常见问题及解决方案。

## 安装问题

### Composer 安装依赖失败

**错误信息：**
```
Your requirements could not be resolved to an installable set of packages.
```

**解决方案：**

```bash
# 1. 确保 PHP 版本正确
php -v  # 需要 PHP 8.4+

# 2. 清理 Composer 缓存
composer clear-cache

# 3. 更新 Composer
composer self-update

# 4. 如果下载缓慢，可以使用镜像加速
# composer config -g repo.packagist composer https://mirrors.aliyun.com/composer/

# 5. 重新安装
composer install --no-dev --optimize-autoloader
```

**PHP 版本升级导致的兼容性问题：**

如果升级 PHP 版本后出现依赖包版本不兼容错误，删除 composer.lock 文件重新安装：

```bash
rm composer.lock
composer install --no-dev --optimize-autoloader
```


### vendor/autoload.php 文件不存在

**错误信息：**
```
PHP Warning: require(/var/www/sspanel/vendor/autoload.php): Failed to open stream: No such file or directory
PHP Fatal error: Uncaught Error: Failed opening required '/var/www/sspanel/vendor/autoload.php'
```

**问题原因：**

这个错误表示 Composer 依赖没有正确安装，`vendor` 目录不存在或为空。

**解决方案：**

1. 确保在项目根目录下：
```bash
cd /var/www/sspanel
```

2. 检查 Composer 是否安装：
```bash
composer --version
```

3. 重新安装依赖：
```bash
# 清理可能损坏的 vendor 目录
rm -rf vendor

# 清理 Composer 缓存
composer clear-cache

# 重新安装依赖
composer install --no-dev --optimize-autoloader
```

4. 确认 vendor 目录已创建：
```bash
ls -la vendor/autoload.php
```

5. 如果仍有问题，检查权限：
```bash
# 确保当前用户有写权限
chown -R $(whoami) /var/www/sspanel
composer install --no-dev --optimize-autoloader

# 安装完成后恢复 Web 用户权限
chown -R www-data:www-data /var/www/sspanel
```

### 数据库连接失败

**错误信息：**
```
SQLSTATE[HY000] [2002] No such file or directory
```

**解决方案：**

修改配置文件，使用 127.0.0.1 替代 localhost：

```php
// config/.config.php
$_ENV['db_host'] = '127.0.0.1';
```

**其他检查项：**
```bash
# 检查 MariaDB 是否运行
systemctl status mariadb

# 测试数据库连接
mariadb -u sspanel -p -h 127.0.0.1 sspanel

# 检查用户权限
mariadb -u root -p
SHOW GRANTS FOR 'sspanel'@'localhost';
```

### 目录权限问题

**错误信息：**
```
Failed to open stream: Permission denied
```

**解决方案：**

请参考[手动安装文档](../installation/manual-install#设置目录权限)中的权限设置部分，确保正确设置文件所有者和权限。

## 更新维护问题

### 更新代码后出现错误

**问题描述：**
执行 `git pull` 更新代码后，网站出现错误或无法访问。

**常见原因：**
1. 新版本可能需要更新数据库结构
2. 新增了依赖包需要安装
3. 配置文件格式发生变化

**解决方案：**

先读目标版本在 [GitHub Releases](https://github.com/Anankke/SSPanel-UIM/releases) 上的发布说明，再用站点目录下的 `update.sh` 升级，不要只执行 `git pull`：

```bash
cd /var/www/sspanel
# 升级到最新的发行版
./update.sh
# 升级到指定的发行版
./update.sh release 版本号
# 退回上一次升级之前
./update.sh rollback
```

:::info 从 26.1 到 26.4.0 的版本升级
第一次升级换成下面这一条，先取来新的 `update.sh` 再运行它，别的都一样，见[从 26.1 到 26.4.0 的版本升级](#升级到-2640)。以后才是 `./update.sh`：

```bash
git fetch --tags origin && git checkout 26.5.0 -- update.sh && ./update.sh
```

26.1 到 26.3 自带的 `update.sh` 没有上面的用法。26.4.0 自带的也能升级，只是用 root 运行又没升成时，文件会留给 root；数据库是 SQL Server 的，它会停在备份那一步，站点不受影响。
:::

用 root 或者网站用户运行都可以。用 root 运行的，升级和退回之后文件仍然归原来的用户。`update.sh` 的过程：

1. 检查 PHP 版本、扩展、备份工具和目录权限，下载新版本的依赖包。不满足条件就退出，站点不受影响
2. 关闭站点，访问时返回 503，定时任务跳过。通常只关几十秒
3. 把数据库、`config/.config.php` 和站点自己的订阅模板备份到 `storage/backups`。不想备份时加 `--no-backup`
4. 换代码、装依赖、合并配置文件、迁移数据库、导入新设置
5. 从本机访问站点的 `/healthz`，确认新版本能运行，然后重新开放站点

中途哪一步失败，或者新版本运行不起来，代码、依赖、配置和数据库都会自动退回升级之前的样子。

需要注意：

- 切换代码用的是 `git reset --hard`，对仓库里已有文件的本地修改会被丢弃
- `update.sh` 会让 PHP-FPM 换用新代码。按[系统优化](../optimization/system-optimization)设置了 `opcache.validate_timestamps=0` 的，请用 root 运行：从 26.3 及以前升级，或者从本机访问不到站点时，要重新加载 PHP-FPM，只有 root 能做
- 备份要用 `mariadb-dump` 或 `mysqldump`。提示没有找到时，Debian、Ubuntu 安装 `mariadb-client`，CentOS、RHEL 安装 `mariadb`。使用 PostgreSQL 的站点需要 `pg_dump`。SQLite 和 SQL Server 不用装工具
- 备份请定期拷到别的机器。升级时自动存的（文件名以 `upgrade-` 或 `failed-` 开头）满 30 天、又不是最近两次成功升级之前的，下一次升级成功后自动删掉；自己存的，以及 26.4.0、26.4.1 升级时存的，不会删。要留住哪一份，给它改个名
- 升级中途断电或被强行结束时，站点会一直返回 503。再运行一次 `./update.sh`：能接着升级就接着，不能就退回升级之前的样子，这时再升级一次。也可以运行 `./update.sh rollback` 退回
- `rollback` 会用升级前的备份替换数据库，升级之后的订单、用户和设置都会丢失

### 备份与恢复

```bash
# 备份到 storage/backups
php xcat Backup
# 列出已有的备份
php xcat Restore
# 恢复
php xcat Restore storage/backups/文件名.zip
```

恢复之前会问「继续？(y/N)」，输入 `y` 后网站和定时任务自己停下，先把当前的状态另存一份备份，恢复完再打开。恢复只换数据库、`.config.php` 和订阅模板，不换代码；备份比现在的代码旧时，会再问一次要不要接着升到现在的版本。中途断了，再运行一次同一条命令。

### 查看站点是否正常

后台「系统状态」列出定时任务、发信、丢弃的邮件、目录权限、PHP、GeoIP、证书和新版本的情况，有问题的会写明怎么处理。

外部监控可以访问 `/healthz`。正常时返回 200；数据库连不上、定时任务停止或出错、目录不可写时返回 503。发信一直失败不影响它，在「系统状态」里看。刚装好或升级后的 15 分钟里在等第一轮定时任务，不算故障；过了时间还没有跑，就是 crontab 没有配好；Docker 站点是 `cron` 服务没有在运行，用 `docker compose ps -a` 看。

定时任务出错或发信一直失败时，面板还会通过 Telegram、Discord 或 Slack 通知绑定了账号的管理员。定时任务完全停止时面板发不出通知，要靠上面两处发现。

### 从 26.1 到 26.4.0 的版本升级 {#升级到-2640}

比 26.1.0 更早的站点先升级到 26.1.0，从 26.1.0 起可以直接升级到最新版。还在用 PHP 8.2 或 8.3 的，先照[升级到 26.2.0](#升级到-2620)里的 1 到 3 步做。

用 Docker 部署的站点按 [Docker 部署](../installation/docker-install#升级)升级，升级完看[升级之后](#升级之后)。

不用 Docker 的站点，在站点目录里执行下面这一条，以后才是 `./update.sh`：

```bash
git fetch --tags origin && git checkout 26.5.0 -- update.sh && ./update.sh
```

它先取来新的 `update.sh`，再升级到最新的发行版，过程见[更新代码后出现错误](#更新代码后出现错误)。不用先停 Web 服务器和定时任务，也不用自己备份、改文件归属或重启 PHP-FPM。失败时代码、依赖、`config` 目录和数据库会自动退回升级之前，站点照常打开；修好提示的问题，再执行同一条命令。

要退回升级之前的版本：

```bash
./update.sh rollback
```

升级之后的订单、用户和设置会丢失。升级后在「设置 → IM」点过「Reset Webhook Token」的，退回后点一次「Set Webhook」；退回 26.3.1 或更早的版本，点过「Set Webhook」的也要再点一次。

需要注意：

- 没有安装 `mariadb-dump` 或 `mysqldump` 的，会在改动之前停下并写明要装什么
- 设置了 `opcache.validate_timestamps=0` 又不是用 root 运行的，会停下并请你用 root 运行，站点不受影响
- 升级中途断线或断电的，再执行同一条命令。它能接着升级就接着；不能就退回升级之前，这时再执行一次。也可以运行 `./update.sh rollback` 退回
- 习惯用旧命令 `bash update.sh release 版本号 数据库版本号` 的也可以，新版本同样会先关站和备份，失败时退回，数据库版本号填什么都会升到最新

比 26.3.2 更早的，还要读中间各个版本的发布说明，其中的升级命令不用执行。合并 `config/appprofile.php` 的步骤也不用做，升级时自动完成。说明里提到的 `auto_detect_ban_number` 现在在「设置 → 站点 → 节点」，叫「审计自动封禁：触发多少次后封禁」。

#### 升级之后

需要你自己做的，用不到的跳过。从哪个版本升上来都要看：

- **PayPal** 从 26.4.0 起不可用，启用了的请在「设置 → 财务」关掉
- **备份**请定期拷到别的机器。升级自己存的旧备份会自动清理；你自己存的，以及 26.4.1 及以前升级时存的，要自己清理

从 26.4.1 升上来的到这里就完了。从 26.4.0 及以前升上来的还要看：

- **整块改过订阅模板的**：在 `appprofile.php` 里给下面这几块整个重新赋过值的，这一块一直用你自己的，有几处面板不替你改，见[订阅模板](../configuration/subscription#订阅模板)
  - `SingBox_Config`：不会按客户端版本换写法。想让 1.11 到 1.13 的客户端也能用，改成只写改动的几项
  - `V2RayJson_Config`：26.3 及以前默认模板里的错写会自动纠正，你自己加的内容 V2Ray 5 认不认，面板不检查。可以把订阅存成文件，运行 `v2ray test -c 文件 -format jsonv5` 看一下
- **自己写的代码**读用户主题的：没有自己挑过主题的用户，`user.theme` 现在是空的，表示跟随站点

只有从 26.1、26.2、26.3 升上来的才要看：

- **易支付（EPay）**：付款改成跳到网关自己的收银台页，网关要开着 `submit.php`（页面跳转支付），只开 `mapi.php` 的不能用。每种支付方式点一次，看到收银台就行，不用真付
- **等级到期时的流量**：「设置 → 站点 → 账户」的「等级到期时把流量重置为（GB），小于 0 时不重置」填了负数的，到期后已用流量现在会保留。想清零就填 0 或更大的数
- **自己写的代码**：
  - 读 `.config.php` 里站点名称、主题、请求限制这类设置的，改用 `App\Models\Config::obtain()`，这些设置搬到了后台「设置 → 站点」，值已经自动带过去
  - 直接改 `is_banned` 的，改用 `App\Services\AccountStanding`；直接改订单、账单的，改用 `App\Services\Purchase\Purchase`；直接改等级、流量的，改用 `App\Services\Entitlement`
- **从 26.1 升上来、有跑着 TLS 的 VMess 节点**：自定义配置里没写 `"security": "tls"` 的要写上，不然 sing-box 客户端连不上，见[节点配置](../configuration/nodes#vmess-节点配置)

用起来和以前不一样的，不用做什么。26.5.0 起：

- 要退已经生效的订单，在后台打开订单详情，用「退款」一栏退到用户余额，见[退款处理](../configuration/shop#退款处理)
- 开了审计自动封禁的，用户触发到设定的次数当场就封，不再等到整点
- 发信一直失败，`/healthz` 不再返回 503，在「系统状态」里看，也照样通知管理员
- 节点可以改成「停用」，谁也用不了，不用到节点机上停程序，见[节点配置](../configuration/nodes)
- Docker 站点退回上一版只要一条命令，见[退回旧版本](../installation/docker-install#退回旧版本)

26.4.1 起，从 26.4.1 升上来的站点已经是这样：

- 付完款当场生效：充值马上进余额，流量包、时间包和套餐马上激活，前面还有套餐在跑、又设成排队的才等
- 取消和超时的订单不再占名额：库存、累计销售和优惠码的使用次数都还回去，也不算进「每人能用几次」和「仅限新用户」
- 登录一直在用就不会到点退出，停下半小时到 1 小时后才退出
- 没有自己挑过主题的用户跟随站点，在后台换默认主题，他们跟着变
- 没有接过的 Telegram 机器人，升级后第一轮定时任务自动接到本站，没有接好的原因写在「系统状态」里，见[接到站点](../configuration/im#接到站点)
- 用 R2 提供客户端下载的，或者在服务器上运行过 `php xcat ClientDownload` 的，缺了的文件由定时任务补上；填了 MaxMind 账号 ID 和密钥的，GeoIP 数据库自动更新
- sing-box 订阅按客户端版本给不同的写法，1.11 及以上都能用；旧的 Clash、Surge 客户端认不得的节点，不放进它的订阅
- 订阅更新得太频繁时返回 429 并写明等几秒，不再说「订阅链接无效」
- 已经关闭的工单，用户可以直接回复，回复后重新打开

26.4.0 起，从 26.4.0 升上来的站点已经是这样：

- 站点名称、主题、登录绑定、请求限制、GeoIP、客户端下载等设置在后台「设置 → 站点」改，改 `.config.php` 里的旧键不起作用
- 用户绑定 Telegram 时打开机器人就绑好，不再用网页登录，见[绑定流程](../configuration/im#绑定流程)
- 订阅里的节点按「次序」和名称排序，不再先按等级
- 在用户页隐藏的节点继续服务已经拿到配置的用户，不想让人用就把节点的状态改成「停用」
- 流量用尽的节点会断开它的用户
- 部分支付的订单满一天没有付清会自动取消，抵掉的余额退回，以前积下的也一样
- 邮箱地址一律存成小写
- 后台的列表改成一页一页加载
- 用户中心和机器人不再列出 V2Ray JSON 和 JSON 两种地址，要用的在订阅地址后面加 `/v2rayjson` 或 `/json`
- CSS 和 JS 文件的地址末尾带 `?v=`，26.4.1 起图片也带。用 CDN 的站点，缓存键里要保留查询字符串

### 升级到 26.3.0

升级前备份数据库，然后从 26.2.0 升级：

```bash
bash update.sh release 26.3.0 2025073100
```

用 Docker 部署的站点按 [Docker 部署](../installation/docker-install#升级) 升级。

### 升级到 26.2.0

26.2.0 要求 PHP 8.4 或更高版本，26.1.0 是最后一个能跑在 PHP 8.2 和 8.3 上的版本。升级前：

1. 先升级到 26.1.0。它的 `update.sh` 在改动任何东西之前会先检查 PHP 和扩展
2. 把 PHP CLI 和 PHP-FPM 都换成 8.4 或更高版本，装上和原来一样的扩展
3. 跑着 TLS 的 VMess 节点，在自定义配置里写上 `"security": "tls"`，sing-box 订阅现在也按这个字段决定开不开 TLS，见[节点配置](../configuration/nodes#vmess-节点配置)
4. 备份数据库

然后从 26.1.0 升级：

```bash
bash update.sh release 26.2.0 2025073100
```

## 配置问题

### 站点无法访问

**检查步骤：**

```bash
# 1. 检查 Nginx 配置
nginx -t
systemctl status nginx

# 2. 检查 PHP-FPM
systemctl status php8.4-fpm

# 3. 检查端口监听
netstat -tlnp | grep -E ':80|:443'

# 4. 检查防火墙
ufw status  # Ubuntu
```

### 500 内部服务器错误

**调试步骤：**

1. **开启调试模式**
```php
// config/.config.php
$_ENV['debug'] = true;
```

2. **查看错误日志**
```bash
# PHP 错误日志
tail -f /var/log/php8.4-fpm.log

# Nginx 错误日志
tail -f /var/log/nginx/error.log
tail -f /var/log/nginx/access.log

# 系统日志
journalctl -xe
```

3. **常见原因**
- PHP 扩展缺失
- 配置文件语法错误
- 数据库连接问题
- Redis 连接问题

### 邮件发送失败

邮件配置通过管理面板进行：

1. 登录管理后台
2. 进入 **设置** → **邮件**
3. 选择邮件驱动为 "SMTP"
4. 填写 SMTP 配置
5. 使用"发送测试邮件"功能验证

## 节点问题

### 节点离线

**检查步骤：**

1. **验证节点配置**
```bash
# 在节点服务器上测试 WebAPI
curl -v https://sspanel.example.com/mod_mu/nodes/{node_id}/info?key={muKey}
```

2. **检查节点日志**
```bash
# XrayR 日志
journalctl -u XrayR -f

# V2Ray 日志
journalctl -u v2ray -f
```

### 用户无法连接

**排查流程：**

1. 检查用户状态（是否被禁用或流量用尽）
2. 检查节点状态（是否在线）
3. 检查订阅链接（是否过期）
4. 检查客户端配置

### 流量统计异常

**可能原因：**
- 节点时间不同步
- WebAPI 认证失败
- 数据库写入延迟

**解决方案：**
```bash
# 同步时间
ntpdate -u ntp.aliyun.com

# 节点是否在线，看用户中心的「节点」页
```

## 性能问题

### 网站加载缓慢

**优化建议：**

1. **启用 PHP OPcache**
```ini
; /etc/php/8.4/fpm/conf.d/10-opcache.ini
opcache.enable=1
opcache.memory_consumption=256
opcache.max_accelerated_files=20000
```

2. **配置 Redis 缓存**
```bash
redis-cli
CONFIG SET maxmemory 512mb
CONFIG SET maxmemory-policy allkeys-lru
```

### 数据库查询慢

**优化步骤：**

```sql
-- 分析表
ANALYZE TABLE user;
ANALYZE TABLE hourly_usage;

-- 优化表
OPTIMIZE TABLE user;
OPTIMIZE TABLE online_log;
```

## GeoIP2 配置

**问题描述：**
各页面没有「IP 归属地」一栏，或 IP 位置显示为 `GeoIP2 service not configured`。前者是没有填 MaxMind 许可证密钥，后者是 GeoIP2 数据库文件损坏，填了 MaxMind 账号 ID 和密钥的，定时任务会在六小时内重新下载，也可以马上运行 `php xcat Tool updateGeoIP2`。

**解决方案：**

请参考[基础配置文档](../configuration/basic#geoip2-配置)中的 GeoIP2 配置部分。

## 登录会话问题

### 点登录后又回到登录页

站点是用 `http://` 打开的。登录状态存在只经 HTTPS 发送的 Cookie 里，浏览器在 `http://` 的页面上不保存它，登录成功也会退回登录页，注册也一样。登录页和注册页会写出这个原因。

给域名配好 HTTPS 证书，再用 `https://` 加域名访问。用 IP 地址访问的，先把域名解析到这台服务器，见[手动安装](../installation/manual-install)或 [Docker 部署](../installation/docker-install)。面板前面有 CDN 或反向代理的，访客到 CDN 这一段要用 HTTPS。

### 登录后自动退出

用户登录后几秒钟或几分钟内自动退出，通常是由于会话配置或安全验证导致。

**原因分析：**

1. **太久没有操作**
   - 未勾选「记住此设备」时，登录 1 小时后到期，到期前半小时内有操作就再延长 1 小时，一直在用不会退出，停下半小时到 1 小时后退出
   - 勾选「记住此设备」可延长至 7 天，最后半小时内有操作同样再延长 1 小时

2. **安全绑定机制触发**（新装的站默认都关闭，从旧版本升级的站沿用原来的值）
   - IP 绑定：IP 地址变化会导致退出
   - 设备绑定：User-Agent 变化会导致退出

**常见触发场景：**
- 使用动态 IP（移动网络、家庭宽带）
- 使用 VPN 或代理服务器
- 浏览器开发者工具改变 User-Agent
- NAT 网络环境下的 IP 变化

**解决方案：**

### 临时方案
登录时勾选「记住此设备」，可将会话延长至 7 天。

### 永久方案

在后台「设置 → 站点 → 账户」修改：

- 「登录状态和 IP 绑定」「登录状态和设备绑定」改为关闭
- 「勾选「记住此设备」后保持登录的天数」改大，例如 30，原值为 7

开着「登录状态和 IP 绑定」时，换到节点的 IP 上网也能继续用，但那时的操作不延长登录。

### 安全考量

| 配置选项 | 安全性 | 用户体验 | 推荐场景 |
|---------|--------|----------|---------|
| IP 绑定开启 | 高 | 差 | 固定 IP 环境 |
| IP 绑定关闭 | 中 | 好 | 动态 IP 环境 |
| 设备绑定开启 | 中 | 中 | 一般使用 |
| 设备绑定关闭 | 低 | 好 | 多设备切换 |

### 推荐配置

| 场景 | IP 绑定 | 设备绑定 | 保持登录 |
|------|--------|----------|----------|
| 用户 IP 经常变化 | 关闭 | 开启 | 30 天 |
| 重视账号安全 | 开启 | 开启 | 7 天 |

## Cloudflare CDN 问题

### 订阅链接配置 CDN 后不更新

一般不用设置。Cloudflare 默认只按文件扩展名缓存，订阅链接没有扩展名；面板给订阅的响应也都带 `Cache-Control: private, no-store`，有「缓存所有内容」（Cache Everything、Eligible for cache）的规则时也不会存。

只有一种情况要改：你的缓存规则命中了订阅链接，又让 Cloudflare 不看这个响应头，也就是 **Edge TTL** 选了 **Ignore cache-control header and use this TTL**，或者设了 **Status Code TTL**。把 Edge TTL 改成 **Use cache-control header if present**、去掉 Status Code TTL，或者让这条规则不包括 `/sub/` 和 `/api/v1/client/subscribe`。

## 支付问题

### 支付回调失败

**检查项：**
- 回调 URL 是否正确
- HTTPS 证书是否有效
- 支付密钥是否正确
- IP 白名单设置

**调试方法：**
- 在管理面板查看支付记录
- 检查数据库中的 `paylist` 和 `invoice` 表
- 查看 Nginx 访问日志中的回调请求

### 订单未到账

**处理流程：**

1. 在管理面板查看订单状态
2. 检查支付网关配置
3. 确认定时任务正常运行：
   ```bash
   crontab -l
   # 确保有 SSPanel 定时任务
   ```

:::tip 提示
遇到问题时，首先开启调试模式并查看相关日志。大部分问题都有明确的错误提示。
:::