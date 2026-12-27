---
sidebar_position: 1
title: "基础配置"
description: "SSPanel-UIM 基础配置详解，包括站点设置、数据库配置、Redis 配置等"
keywords: [SSPanel, 配置, 基础设置, 数据库, Redis]
tags: [configuration, basic, database, redis]
---

# 基础配置

连接数据库之前就要用的设置、密钥和地址写在 `config/.config.php` 里，其余设置保存在数据库中，在管理后台「设置」里修改。

:::info 从 26.3.2 及以前的版本升级
站点名称、默认主题、登录绑定、请求限制、GeoIP、客户端下载等设置以前也在 `config/.config.php` 里，现在都在后台「设置 → 站点」。升级时会按文件里的值自动搬过去，不用重新填。
:::

## 配置文件位置

SSPanel-UIM 的主配置文件位于：
```
/path/to/sspanel/config/.config.php
```

首次安装时从示例文件复制，缺少它站点无法打开：
```bash
cp config/.config.example.php config/.config.php
```

## 核心配置

### 站点基本信息

```php
// 站点地址（必须以 https:// 开头，不要以 / 结尾）
$_ENV['baseUrl'] = 'https://sspanel.example.com';

// Cookie 加密密钥，新装时由 php xcat Migration new 换成随机字符串
$_ENV['key'] = 'ChangeMe';

// 密码加密方式（推荐使用 bcrypt）
$_ENV['pwdMethod'] = 'bcrypt'; // 可选：bcrypt, argon2i, argon2id

// 盐值（bcrypt/argon2i/argon2id 会忽略此项）
$_ENV['salt'] = '';
```

### 调试模式

```php
// 调试模式开关（生产环境建议设置为 false）
$_ENV['debug'] = false;
```

## 数据库配置

SSPanel-UIM 支持 MariaDB 10.11+（推荐）、MySQL 8.4+、PostgreSQL 15+、SQLite 3.35+ 和 SQL Server 2019+，各要什么 PHP 扩展、有什么限制见[用别的数据库](../installation/manual-install#用别的数据库)。

### 基础数据库配置

```php
// 数据库类型，可选 mariadb、mysql、pgsql、sqlite、sqlsrv
$_ENV['db_driver'] = 'mariadb';

// 数据库连接方式（二选一）
// 使用主机名/IP
$_ENV['db_host'] = 'localhost';
// 或使用 Unix Socket
$_ENV['db_socket'] = '';

// 数据库名称，用 SQLite 时填数据库文件的绝对路径，其余几项不用填
$_ENV['db_database'] = 'sspanel';

// 数据库用户名
$_ENV['db_username'] = 'sspanel';

// 数据库密码
$_ENV['db_password'] = 'your_password';

// 数据库端口
$_ENV['db_port'] = '3306';

// 字符集和排序规则（建议保持默认）
$_ENV['db_charset'] = 'utf8mb4';
$_ENV['db_collation'] = 'utf8mb4_unicode_ci';

// 表前缀（可选）
$_ENV['db_prefix'] = '';
```

### 读写分离配置

对于高负载场景，SSPanel-UIM 支持数据库读写分离：

```php
// 是否开启读写分离
$_ENV['enable_db_rw_split'] = false;

// 从库地址（可配置多个）
$_ENV['read_db_hosts'] = ['192.168.1.101', '192.168.1.102'];

// 主库地址
$_ENV['write_db_host'] = '192.168.1.100';
```

## Redis 配置

Redis 用于缓存和会话存储，推荐使用 Redis 7.0+。

```php
// Redis 地址（使用 Unix Socket 时填写文件路径）
$_ENV['redis_host'] = '127.0.0.1';

// Redis 端口（使用 Unix Socket 时填写 -1）
$_ENV['redis_port'] = 6379;

// 连接超时时间（秒）
$_ENV['redis_connect_timeout'] = 2.0;

// 读取超时时间（秒）
$_ENV['redis_read_timeout'] = 8.0;

// Redis 用户名（可选）
$_ENV['redis_username'] = '';

// Redis 密码（可选）
$_ENV['redis_password'] = '';

// 是否使用 SSL 连接
$_ENV['redis_ssl'] = false;

// SSL 上下文选项
$_ENV['redis_ssl_context'] = [];
```

## GeoIP2 配置

GeoIP2 用于识别用户的地理位置信息，需要 MaxMind 账户 ID 和 License Key。

### 获取 MaxMind License Key

1. 访问 [MaxMind 官网](https://www.maxmind.com/en/geolite2/signup) 注册免费账户
2. 登录后进入 [My License Keys](https://www.maxmind.com/en/accounts/current/license-key)
3. 点击 "Generate new license key"
4. 输入描述，选择 "No" for "Will this key be used for GeoIP Update?"
5. 复制生成的 License Key

### 配置 GeoIP2

在后台「设置 → 站点」填写 MaxMind 账号 ID、许可证密钥和 IP 归属地的语言。账号 ID 登录 MaxMind 后在账户页面查看，语言可填 `zh-CN`、`en`、`ja` 等。

:::info 说明
- MaxMind 每周更新两次免费的 GeoLite2 数据库。账号 ID 和许可证密钥都填好以后，定时任务几分钟内就下载第一次，之后每六小时查一次，有新的才下载，不用自己运行命令
- 下载的数据库在 `storage/geoip/`（Docker 站点是 `/data/sspanel/geoip/`）。还没有下载过时，用代码自带的那份
- 下载失败时继续用旧的，原因写在后台「系统状态」的「GeoIP 数据库」一行
- 没有填许可证密钥时，面板不查询 IP 位置，各页面也不显示「IP 归属地」一栏
:::

:::tip 马上更新
不想等定时任务时，可以自己运行：
```bash
php xcat Tool updateGeoIP2
```
:::

## 安全配置

### 登录安全

在后台「设置 → 站点 → 账户」修改：登录状态和 IP 绑定、登录状态和设备绑定（新装的站默认都关闭，从旧版本升级的站沿用原来的值），以及勾选「记住此设备」后保持登录的天数（默认 7 天）。

### HTTPS 强制

确保 Nginx 配置中强制使用 HTTPS：

```nginx
server {
    listen 80;
    server_name sspanel.example.com;
    return 301 https://$server_name$request_uri;
}
```


## 下一步

完成基础配置后，您可以继续配置：

- [邮件设置](./email) - 配置邮件发送服务
- [节点配置](./nodes) - 添加和管理节点