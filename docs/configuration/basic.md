---
sidebar_position: 1
title: "基础配置"
description: "SSPanel-UIM 基础配置：邀请链接的地址、LOGO 和图标、GeoIP2"
keywords: [SSPanel, 配置, 基础设置, 邀请链接, LOGO, GeoIP]
tags: [configuration, basic]
---

# 基础配置

数据库、Redis、密钥和地址写在 `config/.config.php`，怎么填见 `config/.config.example.php` 里的注释，其余在后台「设置」里改。按[系统优化](../optimization/system-optimization.md)设置了 `opcache.validate_timestamps=0` 的，改完这个文件要重启 PHP-FPM。

## 邀请链接的地址

想让邀请链接用另一个域名，在 `config/.config.php` 里填链接的前半截。邀请码直接接在后面，结尾的 `/` 或 `=` 不能少：

```php
$_ENV['inviteUrl'] = 'https://go.example.com/invite/';
```

再让那个域名转到站点的注册页，例如在它的 Nginx 配置里写：

```nginx
location ~ ^/invite/([\w-]+)$ {
    return 302 https://sspanel.example.com/auth/register?code=$1;
}
```

Docker 站点写在 `/data/sspanel/.config.php` 末尾，改完执行 `docker compose restart web cron`。

## 换域名

改完 `$_ENV['baseUrl']`，运行 `php xcat Tool forgetPasskeys 旧域名`，不然只在旧域名上加过通行密钥的用户登录不进来。Docker 站点改 `.env` 里的 `SSPANEL_BASE_URL`，运行 `docker compose up -d`，再运行 `docker compose exec web php xcat Tool forgetPasskeys 旧域名`。

## LOGO 和浏览器标签图标

在后台「设置 → 站点」填图片的完整地址。图片放在自己站上的，把文件放进站点目录的 `public/local/`（没有就新建），填 `/local/logo.png`。

Docker 站点把图片放进 `compose.yaml` 旁边的 `local` 目录，新建 `compose.override.yaml` 写入下面的内容，运行 `docker compose up -d`，同样填 `/local/logo.png`：

```yaml
services:
  web:
    volumes:
      - ./local:/app/public/local:ro
```

换图标以后，浏览器可能过一天才显示新的。

## GeoIP2 配置

[注册 MaxMind 免费账户](https://www.maxmind.com/en/geolite2/signup)，在 [My License Keys](https://www.maxmind.com/en/accounts/current/license-key) 生成许可证密钥，和账号 ID 一起填进后台「设置 → 站点」。数据库几分钟内自动下载，想马上下载就运行 `php xcat Tool updateGeoIP2`。
