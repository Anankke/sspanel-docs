---
sidebar_position: 3
title: "节点配置"
description: "SSPanel-UIM 节点配置指南，支持 Shadowsocks、V2Ray、Trojan 等多种协议"
keywords: [SSPanel, 节点配置, Shadowsocks, V2Ray, Trojan, 节点管理]
tags: [configuration, nodes, proxy, protocols]
---

# 节点配置

## 权限与次序

- 次序小的在前，相同的按名称排；用户中心的节点页先按等级分开。次序和等级都可以填负数。
- 用户等级不低于节点的等级才能用。组别填 0，所有分组都能用。
- 可用流量用尽后，节点断开所有用户。可用流量和速率限制填 0 是不限制。
- 停用落地节点，指向它的中转入口也从用户页和订阅里去掉。

## 端口偏移配置

`offset_port_user` 是订阅里给用户的端口，`offset_port_node` 是后端监听的端口。没写 `offset_port_user` 时订阅用 `offset_port_node`，都没写是 443。两个端口不同时，中间的转发要自己做。

每个用户一个端口的 Shadowsocks 不能用这两项。

## Shadowsocks 节点配置

### Shadowsocks

每个用户一个端口。不用插件就不写 `plugin` 和 `plugin_option`。

```json
{
  "plugin": "obfs-local",
  "plugin_option": "obfs=http;obfs-host=www.example.com",
  "udp": true
}
```

`plugin_option` 也可以照 Clash 写成对象：

```json
{
  "plugin": "obfs",
  "plugin_option": {"mode": "http", "host": "www.example.com"},
  "udp": true
}
```

- simple-obfs 的 `plugin` 填 `obfs-local` 或 `obfs`，必须写明 `http` 还是 `tls`，不然不出现在任何订阅里。
- v2ray-plugin 的 `plugin` 填 `v2ray-plugin`，参数写 `tls;host=cdn.example.com;path=/ws` 或 `{"tls": true, "host": "cdn.example.com", "path": "/ws"}`。走 QUIC 的要写 `tls`，证书写进 `certRaw`，不能用 `cert`，不然不出现在 sing-box 订阅里；走 QUIC 或指定了证书的都不出现在 Clash 订阅里。
- 带插件的节点不出现在 V2Ray JSON 和 `/ss` 订阅里，用 v2ray-plugin 的也不出现在 Surge、Surfboard、Quantumult X 和 Loon 订阅里。
- 节点上要有插件的服务端在跑，先确认后端会不会自己启动它。

### Shadowsocks（单端口）

```json
{
  "offset_port_user": 443,
  "offset_port_node": 8443,
  "method": "2022-blake3-aes-256-gcm",
  "server_key": "",
  "udp": true,
  "uot": false
}
```

- `method`：Shadowsocks 2022 的加密方式（`2022-blake3-aes-128-gcm`、`2022-blake3-aes-256-gcm` 等）、`aes-128-gcm`、`aes-256-gcm`、`chacha20-ietf-poly1305`。
- `server_key` 只有 Shadowsocks 2022 用，留空就在保存时自动生成，要用已有的就填它的 Base64。
- 从 V2Board、Xboard 搬来的 Shadowsocks 2022 节点多一行 `"user_key": "uuid"`，不要删。加上或删掉它，用户都要更新订阅才连得上。

## Vmess 节点配置

```json
{
  "offset_port_user": 443,
  "offset_port_node": 8443,
  "security": "none",
  "encryption": "auto",
  "network": "tcp",
  "host": "",
  "allow_insecure": false,
  "udp": true
}
```

- `security`：`none`、`tls`。后端跑着 TLS 就要写 `"security": "tls"`，不然客户端连不上。
- `encryption`：`auto`、`aes-128-gcm`、`chacha20-poly1305`。
- `network`：`tcp`、`ws`、`h2`、`http`、`grpc`、`httpupgrade`。
- `host`：SNI，用 `ws`、`httpupgrade` 时也是 Host 头。

`ws` 和 `httpupgrade`，`path` 也可以照 Clash 写在 `ws-opts` 里，只写一种：

```json
{
  "network": "ws",
  "security": "tls",
  "host": "cdn.example.com",
  "path": "/ray"
}
```

`h2` 要开 TLS。`h2-opts` 和 `http` 用的 `http-opts` 只写进 Clash 订阅：

```json
{
  "network": "h2",
  "security": "tls",
  "host": "cdn.example.com",
  "h2-opts": {
    "host": ["cdn.example.com"],
    "path": "/ray"
  }
}
```

`grpc`，服务名也可以照 Clash 写在 `grpc-opts` 的 `grpc-service-name` 里，只写一种：

```json
{
  "network": "grpc",
  "security": "tls",
  "host": "cdn.example.com",
  "servicename": "grpc"
}
```

## VLESS

接入类型选 Vmess，在自定义配置里加上：

```json
{
  "enable_vless": true,
  "flow": "",
  "enable_reality": true,
  "reality-opts": {
    "server_names": ["www.example.com"]
  }
}
```

- `offset_port_node` 必须写。
- 不用 REALITY 就不写 `enable_reality` 和 `reality-opts`。用的话，`security` 不能是 `none` 或 `tls`；`reality-opts` 里的 `private_key` 和 `short_ids` 不写就在保存时自动生成。
- `flow` 填 `xtls-rprx-vision` 时，`network` 必须是 `tcp`，并开启 TLS 或 REALITY，开了 VLESS 加密的除外。
- VLESS 加密：把 `xray vlessenc` 打印的一对值填进 `vless_decryption` 和 `vless_encryption`。
- VLESS 节点不出现在 V2Ray JSON 订阅里；`network` 为 `xhttp` 的不出现在 sing-box 订阅里，开了 VLESS 加密的不出现在 sing-box 和 Quantumult X 订阅里。
- 后端是 Xray-core 26.9 及以上时，REALITY 要加 `"reality_x25519mlkem768": true`，Clash 和 Loon 才连得上；更旧的后端不要加。
- 后端是 Xray-core 26.10 时，sing-box 1.14.4 连不上 REALITY，请用户更新到 1.14.11。

## Trojan 节点配置

```json
{
  "offset_port_user": 443,
  "offset_port_node": 8443,
  "network": "tcp",
  "host": "cdn.example.com",
  "allow_insecure": false,
  "mux": false,
  "udp": true
}
```

`network`：`tcp`、`ws`、`grpc`、`httpupgrade`，写法和 VMess 相同。`mux` 只写进 `trojan://` 链接。

```json
{
  "network": "ws",
  "host": "cdn.example.com",
  "path": "/trojan"
}
```

```json
{
  "network": "grpc",
  "host": "cdn.example.com",
  "grpc-opts": {
    "grpc-service-name": "trojan"
  }
}
```

## TUIC 节点配置

```json
{
  "offset_port_user": 443,
  "offset_port_node": 8443,
  "host": "cdn.example.com",
  "congestion_control": "bbr",
  "udp_relay_mode": "native",
  "zero_rtt_handshake": true,
  "user_key": "uuid",
  "allow_insecure": false
}
```

- `udp_relay_mode`：`native`、`quic`。
- 后端是 v2node 或 Xboard-Node 时必须写 `"user_key": "uuid"`。加上或删掉它，用户都要更新订阅才连得上。

## Hysteria2 节点配置

```json
{
  "offset_port_node": "443",
  "offset_port_user": "443",
  "host": "",
  "allow_insecure": false,
  "hysteria2": {
    "version": 2,
    "udpIdleTimeout": 60,
    "masquerade": {"type": "404"},
    "finalmask": {
      "udp": [],
      "quicParams": {"congestion": "bbr"}
    },
    "portHopping": {"autoConfigureFirewall": false, "ports": ""}
  }
}
```

- 端口跳跃：在 `portHopping.ports` 里填端口范围，例如 `20000-30000`。里面有 `"enabled": false` 的要删掉它。
- salamander 混淆：在 `finalmask.udp` 里加 `{"type": "salamander", "settings": {"password": "混淆密码"}}`。
- 写进订阅的带宽：`finalmask.quicParams` 里的 `brutalUp`、`brutalDown`。

## AnyTLS 节点配置

```json
{
  "offset_port_node": "443",
  "offset_port_user": "443",
  "host": "",
  "allow_insecure": false
}
```

- REALITY 的写法和 [VLESS](#vless) 相同，开了以后只出现在 sing-box、Quantumult X 和 Loon 订阅里。
- 有 AnyTLS 或 Mieru 节点时，不报版本的旧 Clash 客户端（例如 OpenClash）整份订阅加载失败，要更新客户端。

## Mieru 节点配置

```json
{
  "offset_port_node": "443",
  "offset_port_user": "443",
  "transport": "TCP",
  "multiplexing": "MULTIPLEXING_LOW",
  "traffic_pattern": ""
}
```

`transport`：`TCP`、`UDP`。后端是 soga 时只能用 `TCP`；`UDP` 的只出现在 Clash 订阅里。

## 节点后端

面板不包含节点后端，要在节点服务器上另装一个。

- **XrayR**：面板类型选 `SSpanel`。上游仓库已清空，最后的 v0.9.4 不支持 Hysteria2，要用 HoshinoNeko/XrayR 分支的 v0.9.6 及以上。v0.9.4 和分支的 v0.9.8 都接不了 Shadowsocks 2022，启动时报 `bad key` 退出。
- **soga**：`type` 填 `soga-v1` 或 `sspanel-uim`。VLESS、Hysteria2、AnyTLS、Mieru 只能用前者，TUIC 和每个用户一个端口的 Shadowsocks 只能用后者。能接 Shadowsocks 2022。
- **V2bX、v2node、Xboard-Node、ppanel-node**：照下表填，接不了每个用户一个端口的 Shadowsocks，TUIC 只有 v2node 和 Xboard-Node 能接。

| 后端 | 面板地址 `webAPIUrl` | 通讯密钥 `muKey` | 节点 ID |
| --- | --- | --- | --- |
| v2node | `ApiHost` | `ApiKey` | `NodeID` |
| Xboard-Node | `panel` 下的 `url` | `token` | `node_id` |
| ppanel-node | `Api` 下的 `ApiHost` | `SecretKey` | `ServerID` |
| V2bX | `ApiHost` | `ApiKey` | `NodeID` |

V2bX 还要填 `NodeType`，和面板上的节点一致：`shadowsocks`、`vmess`、`vless` 或 `trojan`，wyx2685 的版本还可以填 `hysteria2`。

### 按机器连的后端

从 Xboard 搬来的 Xboard-Node，配置里填的是 `machine_id` 的，在面板里叫 `xboard/machine-<machine_id>`。在站点根目录运行，依次是让 3 号机器加跑节点 12、不再跑节点 12、列出它跑的节点：

```bash
php xcat NodeCredential issue --node-id 12 --deployment xboard/machine-3 --same-key
php xcat NodeCredential revoke --deployment xboard/machine-3 --node-id 12
php xcat NodeCredential list --deployment xboard/machine-3
```

机器上的节点全部拿掉以后，它的令牌就作废了，不能再加节点。新加的机器填 `node_id`，令牌填 `muKey`。

### WebAPI 认证

后端报 401 `Invalid request.` 时，逐条核对：

- 「设置 → 站点 → 节点」里的「开启节点接口（WebAPI）」已开启。
- 通讯密钥等于 `config/.config.php` 里的 `$_ENV['muKey']`，或者是用 `php xcat NodeCredential` 给这个节点签发的。
- 面板地址用 `https://`，域名和端口与 `$_ENV['webAPIUrl']` 完全相同，它默认等于 `baseUrl`。

报 `Invalid request IP.` 是同一页开了「核对节点接口请求的来源 IP」，而来源不是任何节点的 IP。连接地址指向中转机的节点，要在「设置 → 其他设置 → 节点」关闭「由连接地址解析节点 IP」，再在节点编辑页填机器的真实 IP。
