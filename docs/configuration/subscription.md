# 通用订阅配置

本文档介绍 SSPanel-UIM 的通用订阅系统，支持多种客户端格式和自定义规则。

## 订阅系统概述

SSPanel-UIM 提供了灵活的订阅系统，支持主流代理客户端的订阅格式，用户可以通过一个订阅链接在不同客户端中使用。

## 订阅链接格式

### 基础订阅链接

```
https://your-domain.com/sub/{token}/{subtype}
```

其中：
- `{token}`: 用户的唯一订阅令牌
- `{subtype}`: 客户端格式（clash、singbox、v2rayjson 等）。不写就按客户端自动给：Clash 系、sing-box 系、Surge、Surfboard、Quantumult X 各给自己的格式，其他客户端给[全部节点的链接](#14-全部节点的链接)。这就是用户中心最前面的「通用订阅」

## 支持的订阅格式

SSPanel-UIM 支持多种订阅格式，满足不同客户端的需求。

:::warning 格式启用配置
部分订阅格式在后台「设置 → 订阅」中开关，默认都开启：
- Shadowsocks 格式需要启用 `enable_ss_sub`，包括 ss、sip002、sip008
- V2Ray 格式需要启用 `enable_v2_sub`
- Trojan 格式需要启用 `enable_trojan_sub`

关掉的格式，[全部节点的链接](#14-全部节点的链接)里也不再给。
:::

### 1. JSON 格式

JSON 格式的账户信息：用户名、邮箱、等级与到期时间、流量用量，以及 sing-box、Clash 和 Hysteria2 订阅地址。不包含节点列表。

**请求路径：** `/sub/{token}/json`

### 2. Clash 格式

适用于 Clash 系列客户端。

**请求路径：** `/sub/{token}/clash`

**特性：**
- YAML 格式输出
- 自动生成代理组
- 包含分流规则
- 支持故障转移

### 3. SingBox 格式

适用于 sing-box 核心的客户端。

**请求路径：** `/sub/{token}/singbox`

**特性：**
- JSON 格式输出
- 包含 Shadowsocks、Shadowsocks 2022、TUIC、VMess、VLESS、Trojan、Hysteria2、AnyTLS 节点，`network` 为 `xhttp` 或开了 VLESS 加密的 VLESS 节点除外
- VMess 节点只在自定义配置写了 `"security": "tls"` 时开启 TLS，见[节点配置](./nodes#vmess-节点配置)

:::info sing-box 版本
面板按客户端报的 sing-box 版本给它认得的配置，1.11 及以上都能用，站长和用户都不用设置。1.11 的订阅里没有 AnyTLS 节点。1.10 及更旧的打不开，只取节点的 Hiddify 2.5.7 及更旧版本除外。

没报版本的客户端（例如用 curl 下载）拿到的配置在 1.12、1.13、1.14 上都能用。自己下载给 1.15 及以上用的，在订阅地址后面加 `?flag=sing-box/1.15`。

模板怎么改、怎么随升级更新，见[订阅模板](#订阅模板)。
:::

### 4. V2Ray 格式

适用于 V2Ray 核心的客户端。

**请求路径：** `/sub/{token}/v2ray`

**特性：**
- 每行一个链接：VMess 节点为 Base64 编码的 vmess:// 链接，开启 VLESS 的节点为 vless:// 链接，Hysteria2 节点为 hysteria2:// 链接，AnyTLS 节点为 anytls:// 链接
- 需要在订阅设置中启用 `enable_v2_sub`

### 5. V2RayJson 格式

[v2fly](https://github.com/v2fly/v2ray-core) 的 V2Ray 5 的整份配置，用 `v2ray run -c <文件> -format jsonv5` 运行。v2rayN、v2rayNG 等以 Xray 为内核的客户端读不了，请用通用订阅或 V2Ray 格式。用户中心不列出它，要用的人自己按下面的路径填。

**请求路径：** `/sub/{token}/v2rayjson`

**特性：**
- JSON 格式输出
- 完整的 V2Ray 配置，只包含 Shadowsocks、Shadowsocks 2022、VMess、Trojan 节点
- 没有路由规则，全部流量走第一个节点
- V2Ray 5 不能跳过证书校验，写了 `allow_insecure` 的节点要有有效证书才连得上

### 6. Shadowsocks 格式

传统的 Shadowsocks 订阅格式。

**请求路径：** `/sub/{token}/ss`

**特性：**
- 每行一个 `ss://` 链接，`ss://` 后面是 `加密方式:密码@地址:端口` 的 Base64 编码，`#` 后面是节点名
- 需要在订阅设置中启用 `enable_ss_sub`

### 7. SIP002 格式

Shadowsocks SIP002 标准格式。

**请求路径：** `/sub/{token}/sip002`

**特性：**
- 每行一个符合 SIP002 标准的 `ss://` 链接，节点配置了 `plugin` 时带上插件参数
- 需要在订阅设置中启用 `enable_ss_sub`

### 8. SIP008 格式

Shadowsocks SIP008 JSON 格式。

**请求路径：** `/sub/{token}/sip008`

**特性：**
- JSON 格式输出
- 包含额外节点信息

### 9. Trojan 格式

Trojan 协议订阅格式。

**请求路径：** `/sub/{token}/trojan`

**特性：**
- 每行一个 trojan:// 链接，不做 Base64 编码
- 需要在订阅设置中启用 `enable_trojan_sub`

### 10. Hysteria2 格式

Hysteria2 节点的 URI 列表。

**请求路径：** `/sub/{token}/hysteria2`

**特性：**
- 每行一个 hysteria2:// 链接，只包含 Hysteria2 节点

### 11. Surge 格式

整份 Surge 配置，按后台设置的间隔自动更新。

**请求路径：** `/sub/{token}/surge`

**特性：**
- 包含 Shadowsocks、Shadowsocks 2022、VMess、Trojan、Hysteria2、AnyTLS、TUIC、VLESS 节点，用 gRPC 的 VMess 和 Trojan 除外
- VLESS、TUIC 节点和 HTTPUpgrade 要 Surge iOS 6.0、Mac 6.12 及以上，AnyTLS 要 iOS 5.21、Mac 6.8 及以上，Hysteria2 要 iOS 5.11、Mac 5.7 及以上，更早的版本看不到这些节点，其他节点照常能用

### 12. Surfboard 格式

整份 Surfboard 配置，按后台设置的间隔自动更新。

**请求路径：** `/sub/{token}/surfboard`

**特性：**
- 包含 Shadowsocks、Shadowsocks 2022、VMess、Trojan、AnyTLS 节点，传输方式只有 TCP 和 WebSocket

### 13. Quantumult X 格式

在 Quantumult X 的「节点」里作为引用资源添加。

**请求路径：** `/sub/{token}/quantumultx`

**特性：**
- Base64 编码的节点列表，包含 Shadowsocks、Shadowsocks 2022、VMess、VLESS、Trojan、AnyTLS 节点，传输方式只有 TCP 和 WebSocket

### 14. 全部节点的链接

所有节点的分享链接放在一起，给不认识上面各种格式的客户端用，例如 Shadowrocket、Loon、v2rayN。

**请求路径：** `/sub/{token}/links`

**特性：**
- 每行一个链接，整体做 Base64 编码
- Mieru 节点没有分享链接，不在里面

## 订阅设置

### 基础配置

订阅功能的开关在后台「设置 → 站点 → 订阅」，默认开启。订阅地址在 `config/.config.php` 中配置，通常与站点地址相同：

```php
$_ENV['subUrl'] = $_ENV['baseUrl'];
```

### 订阅模板

Clash、sing-box、V2Ray JSON 订阅的默认模板在 `config/appprofile.example.php`，随升级更新，不要直接改它。站点的改动写在 `config/appprofile.php`（Docker 站点是数据卷里的 `/data/sspanel/appprofile.php`），没有这个文件时全部用默认模板：

```php
<?php

require __DIR__ . '/appprofile.example.php';

// 改一个值
$_ENV['Clash_Config']['port'] = 7890;
// 在最前面加一条规则
array_unshift($_ENV['Clash_Group_Config']['rules'], 'DOMAIN-SUFFIX,example.com,🎯 Direct');
```

Docker 站点的 `require` 写 `/app/config/appprofile.example.php`，首次启动生成的文件里已经写好。

只改个别值时照上面写，其余部分会继续随升级更新。sing-box 模板按客户端版本给不同的写法，上面这样的改动会加在每一种上；各版本的 DNS 规则条数不同，不要按序号去改其中一条。给 `$_ENV['SingBox_Config']` 这样的整块重新赋值后，这一块就固定下来，不再更新；sing-box 那块从示例文件拷的时候，外面的 `SingBoxTemplate::forClient(…)` 一起留着，才会继续按客户端版本换写法，去掉它，所有版本的客户端拿到的都一样。后台「系统状态」的「订阅模板」一行列出哪些块和默认模板不同，点「查看差别」能看到具体内容。

Clash 分组里可以决定节点放在哪：`{nodes}` 是全部节点，`{nodes:/香港|HK/i}` 只放名字合得上的，斜杠之间是正则表达式。一个都没合上时，分组里只有 `REJECT`；每个用户都是这样，就是正则写错了。

```php
$_ENV['Clash_Group_Config']['proxy-groups'][] = [
    'name' => '香港',
    'type' => 'url-test',
    'url' => 'http://cp.cloudflare.com/generate_204',
    'interval' => 300,
    'proxies' => ['{nodes:/香港|HK/i}'],
];
```

Surge 和 Surfboard 的模板是两个文本文件，默认的在 `resources/subscribe/`。要改就把 `surge.conf`、`surfboard.conf` 复制到 `config/`（Docker 站点是 `/data/sspanel/`）再改，有了这个文件就不再用默认的。模板里可以写：

| 写法 | 换成 |
|---|---|
| `$proxies` | 全部节点，每行一个 |
| `$proxy_group` | 全部节点的名字，用在分组里 |
| `$subs_link` | 这份订阅的地址 |
| `$subs_interval` | 后台设置的更新间隔，单位秒 |
| `$subs_domain` | 订阅的域名 |
| `$subscribe_info` | 用量和到期时间，用在 `[Panel]` 里 |

V2Board 的 `custom.surge.conf` 和 `custom.surfboard.conf` 改名放进去就能用。

26.3 及以前的 `V2RayJson_Config` 有几处 V2Ray 5 不认的写法，改过这一块的站点不用重写，输出订阅时会自动纠正，自己加的内容不变。

`appprofile.php` 是示例文件的整份拷贝，或者里面放了从示例文件拷来的块的，升级时会去掉其中从没改过的块，让它们跟着默认模板更新；改过的块原样保留，原文件存为同一目录下的 `appprofile.php.bak`。裸机和 Docker 站点都一样。

### 订阅令牌管理

用户可以在用户面板中：
1. 查看当前订阅链接
2. 重置订阅令牌
3. 复制订阅链接

## 订阅管理

### 订阅令牌

每个用户都有唯一的订阅令牌（token），可以在用户中心查看和重置。

- 令牌由系统自动生成
- 用户可以随时重置订阅令牌
- 重置后原令牌立即失效，但已经导入客户端的节点还能用
- 要连节点一起作废，用户在「资料修改 → 使用」点「作废旧订阅」（material 主题直接在「修改资料」页），订阅地址、连接密码和 UUID 一次换掉，页面给出新的订阅地址

### 节点筛选

订阅内容会根据以下条件自动筛选：

- 节点设为显示
- 用户等级不低于节点等级
- 节点分组权限
- 节点流量未超过节点流量上限

节点离线不会被筛掉，仍会出现在订阅中。节点的先后见[节点显示顺序](./nodes#权限与次序)。

## 订阅响应信息

订阅响应会包含以下 HTTP 头部信息：

### Subscription-Userinfo

包含用户的流量和账户信息：
- `upload`: 已上传流量（字节）
- `download`: 已下载流量（字节）
- `total`: 总流量（字节）
- `expire`: 账户过期时间（Unix 时间戳）

### Content-Type

根据订阅格式返回相应的内容类型：
- Clash: `application/yaml`
- JSON 格式（json、sip008、singbox、v2rayjson）: `application/json`
- 其他格式: `text/plain`

## 访问限制

订阅链接的访问受到速率限制保护：

- 每个 IP 默认每分钟 10 次
- 每个订阅令牌默认每分钟 10 次

超过次数时返回 429，正文写明「订阅更新得太频繁」和要等几秒，`Retry-After` 响应头里是同一个秒数，客户端继续用手里的旧配置。

在后台「设置 → 站点 → 请求限制」里修改次数，或者关闭全部限制。

## 客户端配置指南

### Clash 配置

1. 打开 Clash 客户端
2. 点击「配置」→「托管配置」
3. 添加订阅链接：`https://your-domain.com/sub/{token}/clash`
4. 更新间隔由面板给出，在后台「设置 → 订阅」修改，默认 6 小时

### V2Ray 配置

1. 打开 V2Ray 客户端
2. 选择「订阅设置」
3. 添加订阅链接：`https://your-domain.com/sub/{token}/v2ray`
4. 点击更新订阅

### 通用订阅导入

对于支持通用订阅的客户端：
1. 复制完整订阅链接
2. 在客户端中选择「从 URL 导入」
3. 粘贴链接并确认

## 故障排除

### 订阅无法更新

1. **检查订阅功能状态**
   - 确认后台「设置 → 站点 → 订阅」里的「提供订阅」已开启
   - 检查订阅 URL 配置是否正确

2. **验证订阅令牌**
   - 确认令牌有效
   - 尝试重置令牌

3. **域名匹配问题**
   - 订阅请求的 Host 必须与 `$_ENV['subUrl']` 匹配
   - 检查 HTTPS 证书是否有效

4. **速率限制**
   - 返回 429 就是超过了 IP 或令牌的次数，最多等一分钟就能再更新

5. **格式不兼容**
   - 确认客户端支持的格式
   - 尝试其他订阅格式

### 节点显示不全

1. **用户权限**
   - 检查用户等级
   - 确认节点权限设置

2. **节点状态**
   - 检查节点是否在线
   - 查看节点配置

3. **流量限制**
   - 检查节点流量限制
   - 节点流量超限会被自动过滤

## 订阅日志

订阅日志在后台「设置 → 其他设置 → 用户日志」中配置：

### 配置项

- **启用订阅日志**：启用后系统会记录所有订阅请求，默认关闭
- **订阅日志保留天数**：自动清理超过指定天数的日志（默认 7 天）

### 记录内容

启用订阅日志后，系统会记录：
- 用户 ID
- 订阅类型（clash、v2ray 等）
- 请求 IP 地址
- User-Agent
- 请求时间

### 查看日志

用户可以在用户中心的「账户信息」页查看自己最近 10 次的订阅记录，了解：
- 订阅被使用的设备和客户端
- 异常的访问记录
- 订阅使用频率

这有助于用户发现订阅链接是否被盗用。

## 最佳实践

1. **使用 HTTPS**：确保订阅链接使用 HTTPS 加密传输
2. **定期重置令牌**：建议用户定期重置订阅令牌以提高安全性
3. **监控异常访问**：通过订阅日志监控异常访问模式
4. **合理设置速率限制**：防止订阅链接被滥用
5. **提供多种格式**：满足不同客户端的需求