# 通用订阅配置

订阅地址是 `https://your-domain.com/sub/{token}/{subtype}`，不写 `{subtype}` 就按客户端自动给。

域名在 `config/.config.php` 的 `$_ENV['subUrl']` 改，请求的 Host 和它不一致时订阅打不开。

返回 429「订阅更新得太频繁」，是超过了每个 IP 或每个令牌每分钟 10 次，次数在后台「设置 → 站点 → 请求限制」改。

## 支持的订阅格式

`clash`、`trojan`、`hysteria2`、`json`（账户信息，没有节点），另外几种要注意：

| `{subtype}` | 带哪些节点 |
|---|---|
| `singbox` | 不带 Mieru、`network` 为 `xhttp` 或开了 VLESS 加密的 VLESS |
| `v2ray` | 只带 VMess、VLESS、Hysteria2、AnyTLS |
| `v2rayjson` | 只带 Shadowsocks、Shadowsocks 2022、VMess、Trojan，带插件的 Shadowsocks 除外 |
| `sip002`、`sip008` | 只带 Shadowsocks，不带 Shadowsocks 2022 |
| `ss` | 同上，带插件的也不带 |
| `surge` | 不带 Mieru、用 gRPC 的 VMess 和 Trojan、加密方式是 `2022-blake3-chacha20-poly1305` 的 |
| `surfboard` | 只带 Shadowsocks、Shadowsocks 2022、VMess、Trojan、AnyTLS，传输方式只有 TCP 和 WebSocket，不带加密方式是 `2022-blake3-chacha20-poly1305` 的 |
| `quantumultx` | 不带 TUIC 和 `transport` 为 `UDP` 的 Mieru，传输方式只有 TCP、WebSocket 和不带 TLS 的 HTTP 伪装 |
| `loon` | 不带 TUIC、用 HTTPUpgrade 或 HTTP/2 传输的、`transport` 为 `UDP` 的 Mieru、加密方式是 `2022-blake3-chacha20-poly1305` 的 |

- `singbox` 要 sing-box 1.11 及以上。用 curl 这类工具下载给 1.15 及以上用的，在地址后面加 `?flag=sing-box/1.15`
- `v2rayjson` 只给 v2fly 的 V2Ray 5，用 `v2ray run -c <文件> -format jsonv5` 运行，v2rayN、v2rayNG 读不了。写了 `allow_insecure` 的节点也要有有效证书

### 全部节点的链接 {#15-全部节点的链接}

`links` 给不认识上面各种格式的客户端用，例如 Shadowrocket、v2rayN。不带 Mieru 和开了 REALITY 的 AnyTLS，也不带后台「设置 → 订阅」里关掉的格式。

## 订阅模板

Clash、sing-box、V2Ray JSON 的改动写在 `config/appprofile.php`，没有就新建。不要改 `appprofile.example.php`，升级会覆盖它：

```php
<?php

require __DIR__ . '/appprofile.example.php';

$_ENV['Clash_Config']['port'] = 7890;
array_unshift($_ENV['Clash_Group_Config']['rules'], 'DOMAIN-SUFFIX,example.com,🎯 Direct');
```

Docker 站点是 `/data/sspanel/appprofile.php`，`require` 写 `/app/config/appprofile.example.php`。

- 只写要改的那几项。给 `$_ENV['SingBox_Config']` 这样的整块重新赋值，这一块就不再随升级更新
- sing-box 各版本的 DNS 规则条数不同，不要按序号改其中一条
- 整块重写 sing-box 时，示例文件里外面的 `SingBoxTemplate::forClient(…)` 要一起留着，不然所有版本的客户端拿到的都一样

Clash、sing-box、Surge、Surfboard 的分组里，`{nodes}` 是全部节点，`{nodes:/香港|HK/i}` 只放名字合得上这个正则的，`{nodes:<=3x}` 只放最高倍率不超过 3 的。组里一个成员都没有时，这一组不通。例如让「♻️ 自动选择」只挑 3 倍以内的：

```php
$_ENV['Clash_Group_Config']['proxy-groups'][1]['proxies'] = ['{nodes:<=3x}'];
```

Surge 和 Surfboard 的，把 `resources/subscribe/` 里的 `surge.conf`、`surfboard.conf` 复制到 `config/`（Docker 站点是 `/data/sspanel/`）再改。V2Board 的 `custom.surge.conf` 和 `custom.surfboard.conf` 改成这两个名字放进去就能用。

## 链接里挑节点

订阅地址后面加 `?only=HK-JP-3x`（已经有 `?` 的加 `&only=HK-JP-3x`），就只给香港或日本、最高 3 倍的节点，`ZZ` 是认不出地区的。没有符合的返回 404，客户端留着原来的节点。看得到超过 20 个节点的用户，可以在用户中心「订阅里放哪些节点」里选。

## 智能选路

默认模板的「♻️ 自动选择」是智能选路（`smart`），不支持的客户端拿到的是 `url-test`。换过模板的站要用，把自己模板里那一组的 `url-test` 改成 `smart`。

不想用的，Surge 照[订阅模板](#订阅模板)复制出 `surge.conf`，把那一组的 `smart` 改成 `url-test`；Clash 在 `appprofile.php` 末尾加上：

```php
$_ENV['Clash_Group_Config']['proxy-groups'] = array_map(
    fn ($group) => $group['name'] === '♻️ 自动选择' ? ['type' => 'url-test'] + $group : $group,
    $_ENV['Clash_Group_Config']['proxy-groups']
);
```

- `smart` 组里的 `DIRECT`、`REJECT` 和别的组会被去掉，要放它们就用 `url-test`
- `smart` 组里不要写 `policy-priority`：Surge 和 Stash 是数越小越优先，FlClash 是数越大越优先

## 一键导入的链接

用户中心列出的客户端写在 `config/client_display.json`。升级会把它换成新版的，改过的先存一份，升级后再加上去。`importUrl` 里可以写：

| 写法 | 换成 |
|---|---|
| `{sub}` | 不带格式的订阅地址，后面自己接格式，例如 `{sub}/clash` |
| `{base64}` | 带 `format` 那种格式的订阅地址，做了 URL 安全的 Base64 编码，末尾没有 `=` |
| `{urlencoded}` | 带 `format` 那种格式的订阅地址，做了 URL 编码 |
| `{name}` | 站点名称，做了 URL 编码 |
