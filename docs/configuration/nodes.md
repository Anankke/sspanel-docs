---
sidebar_position: 3
title: "节点配置"
description: "SSPanel-UIM 节点配置指南，支持 Shadowsocks、V2Ray、Trojan 等多种协议"
keywords: [SSPanel, 节点配置, Shadowsocks, V2Ray, Trojan, 节点管理]
tags: [configuration, nodes, proxy, protocols]
---

# 节点配置

SSPanel-UIM 支持多种代理协议的节点配置。本文将详细介绍如何添加和配置各类节点。

## 支持的节点类型

SSPanel-UIM 当前支持以下节点类型：

| 类型值 | 协议名称 | 说明 |
|-------|---------|------|
| 0 | Shadowsocks | 每个用户一个端口的 Shadowsocks |
| 1 | Shadowsocks（单端口） | 所有用户共用一个端口，用 Shadowsocks 2022 或 AEAD 加密方式 |
| 2 | TUIC | 基于 QUIC 的新协议 |
| 11 | Vmess | V2Ray 的 VMess 协议 |
| 14 | Trojan | Trojan 协议 |
| 15 | Hysteria 2 | 基于 QUIC 的 Hysteria 2 协议 |
| 16 | AnyTLS | 基于 TLS 的 AnyTLS 协议 |
| 17 | Mieru | Mieru 协议，只有 mihomo 内核的客户端能用 |

VLESS 不是单独的节点类型。在 VMess 节点的自定义配置中开启 `enable_vless` 后，订阅按 VLESS 输出，见下文「VLESS」。

## 添加节点

### 进入节点管理

1. 登录管理后台
2. 导航到 **管理** → **节点**
3. 点击 **创建**

### 基础信息

| 字段 | 说明 | 示例 |
|-----|------|------|
| 名称 | 显示给用户的名称 | 香港节点-01 |
| 连接地址 | 节点域名或 IP | node.example.com |
| 流量倍率 | 流量计算倍率 | 1.0 |
| 接入类型 | 选择协议类型 | Trojan |
| 落地节点 | 只有中转入口才选，它的流量由落地节点上报，按落地节点的倍率计费 | 无 |
| 状态 | 显示、不显示或停用，见下 | 显示 |

状态有三种：

- **显示**：用户页和订阅里都有。
- **不显示**：用户页和订阅里没有，已经拿到配置的用户还能连，流量照记。
- **停用**：不给任何人用。用户页和订阅里没有，已经拿到配置的用户一两分钟后也连不上；还没断开的连接用掉的流量照记。节点机上的程序停不停由你定，离线提醒和被墙检测都跳过它。落地节点停用后，指向它的中转入口也从用户页和订阅里去掉。改回来以后，倍率、次序和密钥都不变。后端是 InazumaV 版 V2bX（sing 内核）的，恢复后要重新启动它；别的后端不用管。

### 自定义配置

每个节点都有一个"自定义配置"字段，使用 JSON 格式配置节点的特定参数。不同的协议类型有不同的配置选项，具体配置参见下方各协议详解部分。

:::info 提示
自定义配置使用可视化 JSON 编辑器，支持代码模式和树形模式切换。
:::

### 动态倍率设置

启用动态流量倍率后，可以配置以下参数：

| 字段 | 说明 | 示例 |
|-----|------|------|
| 启用动态流量倍率 | 开关选项 | ✓ |
| 计算方式 | Logistic、Linear 或按时段 | Logistic |
| 最大倍率 | 高峰时段的流量倍率 | 2.0 |
| 最大倍率时间 | 达到最大倍率的时间点（24小时制） | 23 |
| 最小倍率 | 低谷时段的流量倍率 | 0.5 |
| 最小倍率时间 | 达到最小倍率的时间点（24小时制） | 7 |
| 时段 | 只有计算方式选「按时段」才用，每行写起点、终点和倍率 | `19:00-23:59 2` |

:::tip 动态倍率说明
- 最大倍率时间不能早于最小倍率时间，填反了保存时会提示。两个时间相同时，全天都用最大倍率
- Logistic：使用逻辑斯蒂曲线平滑过渡
- Linear：使用线性计算
- 按时段：按站点时区算，每段两头都算在内，几段重叠时先写的先算，不在任何一段里的时间用「流量倍率」。跨零点的拆成两段写，例如 `22:00-23:59 2` 和 `00:00-01:59 2`。上面四个最大、最小倍率不起作用
:::

### 其他信息

#### 权限与次序

| 字段 | 说明 | 示例 |
|-----|------|------|
| 次序 | 显示次序，小的在前，可以填负数 | 0 |
| 等级 | 用户等级不低于它才能用这个节点，可以填负数 | 0 |
| 组别 | 节点所属分组 ID，0 为所有分组可用 | 0 |

#### 流量设置

| 字段 | 说明 | 示例 |
|-----|------|------|
| 可用流量 | 节点总流量限制（GB），0 为不限制 | 0 |
| 流量重置日 | 每月流量重置日期（1-31） | 1 |
| 速率限制 | 节点限速（Mbps），0 为不限制 | 0 |

:::info 节点显示顺序
用户订阅中的节点按以下规则排序：
1. 首先按「次序」从小到大排序
2. 次序相同的节点按名称排序

用户中心的节点页先按节点等级分开，同一等级里照上面的规则。
:::

## 端口偏移配置

端口偏移用于实现端口转发场景，让用户连接的端口与节点实际监听的端口不同。

### 工作原理

```json
{
  "offset_port_user": 443,   // 用户连接的端口（订阅中下发）
  "offset_port_node": 8443   // 节点实际监听的端口（WebAPI 告知节点）
}
```

- **offset_port_user**：订阅中告诉用户连接的端口
- **offset_port_node**：通过 WebAPI 告诉节点后端监听的端口；未填 `offset_port_user` 时订阅也使用这个端口，两者都未填时订阅端口为 443
- **中间的端口转发**：需要自行实现（如 iptables、nginx stream 等）

### 协议支持

:::warning 注意
- **Shadowsocks**：不支持端口偏移，始终使用用户分配的端口
- **其他协议**：都支持端口偏移
:::

### 典型使用场景

**中转机端口转发**
```
用户 → 中转机(443) → 落地机(8443)
配置：offset_port_user: 443, offset_port_node: 8443

实现示例（中转机上）：
iptables -t nat -A PREROUTING -p tcp --dport 443 -j DNAT --to-destination 落地机IP:8443
```

:::tip 实现方式
端口转发可通过以下方式实现：
- **iptables**：适合 Linux 服务器
- **nginx stream**：支持 TCP/UDP 转发
- **socat**：简单的端口转发工具
- **gost**：功能强大的转发工具
:::

## 协议特定配置

不同协议支持不同的自定义配置选项，以下是各协议的详细配置说明。

### Shadowsocks 节点配置

#### Shadowsocks

自定义配置 JSON：

```json
{
  "plugin": "",           // 插件名称，如 "obfs-server"
  "plugin_option": "",    // 插件参数
  "udp": true            // 是否启用 UDP
}
```

#### Shadowsocks（单端口）

自定义配置 JSON：

```json
{
  "offset_port_user": 443,  // 用户连接端口（可选）
  "offset_port_node": 8443,  // 备用端口（可选）
  "method": "2022-blake3-aes-256-gcm",  // 加密方式
  "server_key": "",      // 服务器密钥，只有 Shadowsocks 2022 用，留空就在保存时自动生成
  "udp": true,           // 是否启用 UDP
  "uot": false           // UDP over TCP
}
```

`method` 可以是 Shadowsocks 2022 的加密方式，也可以是 `aes-128-gcm`、`aes-256-gcm`、`chacha20-ietf-poly1305`。

`server_key` 留空时，面板按加密方式的长度生成一把，节点后端从面板取。要用已有的，填它的 Base64：`2022-blake3-aes-128-gcm` 解码后是 16 字节，其余的 2022 加密方式是 32 字节，长度不对时保存会报出来。

从 V2Board、Xboard 搬来的 Shadowsocks 2022 节点多一行 `"user_key": "uuid"`，用户的密钥照旧站从 UUID 取。请留着它：删掉或者加上都会换掉这个节点所有用户的密钥，他们要更新订阅才连得上。

### Vmess 节点配置

自定义配置 JSON：

```json
{
  "offset_port_user": 443,  // 用户连接端口（可选）
  "offset_port_node": 8443,  // 节点监听端口（可选）
  "security": "none",        // 传输层加密：none, tls
  "encryption": "auto",      // 加密方式：auto, aes-128-gcm, chacha20-poly1305
  "network": "tcp",          // 传输协议：tcp, ws, h2, http, grpc, httpupgrade
  "host": "",               // 伪装域名/SNI
  "allow_insecure": false,  // 是否允许不安全连接（TLS 时有效）
  "udp": true               // 是否启用 UDP
}
```

:::warning TLS 节点
订阅里的 VMess 节点开不开 TLS 只看 `security`，Clash、sing-box、V2Ray 和 V2Ray JSON 订阅都一样。后端跑着 TLS 的节点要写 `"security": "tls"`，没写的话所有订阅都按不带 TLS 输出这个节点，客户端连不上。
:::

#### WebSocket 配置

当 `network` 为 `ws` 时，写顶层的 `path`，`host` 同时作为 WebSocket 的 Host 头；也可以照 Clash 的格式写 `ws-opts` 或 `ws_opts`。写一种就够，各订阅格式和节点后端拿到的一样，`httpupgrade` 也这样写：

```json
{
  "network": "ws",
  "security": "tls",  // 可选，启用 TLS
  "host": "cdn.example.com",  // SNI 和 Host 头
  "path": "/ray"
}
```

:::info 注意
两种都写、又写得不一样时，路径和 gRPC 服务名在 Clash 系订阅里用 `ws-opts`、`grpc-opts` 的，其他订阅格式和节点后端用顶层的；Host 头都用 `ws-opts` 里的。`h2-opts` 只会写入 Clash 订阅。
:::

#### HTTP/2 配置

当 `network` 为 `h2` 时，可以添加 `h2-opts` 或 `h2_opts`：

```json
{
  "network": "h2",
  "security": "tls",  // H2 需要 TLS
  "host": "cdn.example.com",
  "h2-opts": {
    "host": ["cdn.example.com"],
    "path": "/ray"
  }
}
```

#### gRPC 配置

当 `network` 为 `grpc` 时，写顶层的 `servicename` 作为 gRPC 服务名，或者照 Clash 的格式写 `grpc-opts`、`grpc_opts` 里的 `grpc-service-name`，写一种就够：

```json
{
  "network": "grpc",
  "security": "tls",  // 通常需要 TLS
  "host": "cdn.example.com",
  "servicename": "grpc"  // gRPC 服务名
}
```

### Trojan 节点配置

自定义配置 JSON：

```json
{
  "offset_port_user": 443,  // 用户连接端口（可选）
  "offset_port_node": 8443,  // 节点监听端口（可选）
  "network": "tcp",         // 传输协议：tcp, ws, grpc, httpupgrade
  "host": "cdn.example.com",    // SNI
  "allow_insecure": false,  // 是否允许不安全连接
  "mux": false,            // 是否启用多路复用，仅 Trojan 订阅链接使用
  "udp": true              // 是否启用 UDP
}
```

#### Trojan WebSocket 配置

当 `network` 为 `ws` 或 `httpupgrade` 时，写法和 VMess 相同，`path` 和 `ws-opts` 写一种就够：

```json
{
  "network": "ws",
  "host": "cdn.example.com",  // SNI 和 Host 头
  "path": "/trojan"
}
```

#### Trojan gRPC 配置

当 `network` 为 `grpc` 时，`servicename` 和 `grpc-opts` 写一种就够：

```json
{
  "network": "grpc",
  "host": "cdn.example.com",
  "servicename": "trojan-grpc"
}
```

### TUIC 节点配置

自定义配置 JSON：

```json
{
  "offset_port_user": 443,  // 用户连接端口（可选）
  "offset_port_node": 8443,  // 节点监听端口（可选）
  "host": "cdn.example.com",              // SNI
  "congestion_control": "bbr",        // 拥塞控制算法
  "udp_relay_mode": "native",         // UDP 转发方式，native 或 quic（可选）
  "zero_rtt_handshake": true,         // 是否启用 0-RTT 握手（可选，默认启用）
  "user_key": "uuid",                 // 后端是 v2node 或 Xboard-Node 时必须写，见下
  "allow_insecure": false             // 是否允许不安全连接
}
```

v2node 和 Xboard-Node 把用户的 UUID 同时当用户名和密码，节点要写 `"user_key": "uuid"`，订阅里的密码才和它们一致。从 V2Board、Xboard 搬来的节点已经带着，请留着它。没写的 TUIC 节点用用户的连接密码，只能由走 `/mod_mu` 接口的后端对接。加上或者删掉这一项以后，用户都要更新订阅才连得上。

:::info TUIC 支持
TUIC 节点出现在 Clash、sing-box、Surge 订阅和[全部节点的链接](./subscription#14-全部节点的链接)中，都按 TUIC v5 生成。Clash 需要使用 mihomo（Clash.Meta）内核。
:::

### VLESS

在 VMess 节点的自定义配置中加入：

```json
{
  "enable_vless": true,         // 开启 VLESS
  "flow": "",                   // 可选，如 xtls-rprx-vision
  "enable_reality": true,       // 可选，开启 REALITY
  "reality-opts": {
    "server_names": ["www.example.com"]
  }
}
```

- 开启 REALITY 时，`reality-opts` 里的 `private_key`（X25519 私钥）和 `short_ids` 不填就在保存时自动生成，节点后端从面板取；要用已有的就自己填上。AnyTLS 节点开 REALITY 也一样
- 面板从私钥推出公钥写进订阅，需要 PHP 的 sodium 扩展，没装时保存会报出来
- `offset_port_node` 必须填写，`enable_reality` 与 `security` 互相矛盾的组合在保存时会被拒绝
- `flow` 为 `xtls-rprx-vision` 时，`network` 必须是 `tcp`，并开启 TLS 或 REALITY，开了 VLESS 加密的除外
- VLESS 加密把 `xray vlessenc` 打印的一对值填进 `vless_decryption` 和 `vless_encryption`，开了以后节点不出现在 sing-box 和 Quantumult X 订阅中
- 节点后端是 Xray-core 26.9 及以上版本时，在自定义配置中加 `"reality_x25519mlkem768": true`，Clash 订阅才能连上；旧版本后端不要加
- sing-box 1.14.4 连 Xray-core 26.10 后端的 REALITY 不通，1.14.11 能通，请用户更新客户端
- V2Ray JSON 订阅不包含 VLESS 节点；`network` 为 `xhttp` 的节点不进 sing-box 订阅

### Hysteria2 节点配置

节点类型选 Hysteria 2 后，自定义配置会自动填入以下模板：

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

- 用户以自己的 UUID 作为 Hysteria2 密码
- 端口跳跃在 `portHopping.ports` 里填端口范围就开启，例如 `20000-30000`。写着 `"enabled": false` 时不开，26.4.0 及以前建的节点模板里带着这一项，删掉它再填；旧写法 `enable` 保存时会换成 `enabled`
- 在 `finalmask.udp` 中加入 `{"type": "salamander", "settings": {"password": "混淆密码"}}` 即开启 salamander 混淆
- `finalmask.quicParams` 中的 `brutalUp`、`brutalDown` 作为带宽写进订阅
- 自定义配置缺少 `hysteria2` 对象时，该节点不出现在订阅中
- Hysteria2 节点出现在 Clash、sing-box、Surge、V2Ray 订阅和 `/hysteria2` 订阅中，不出现在 V2Ray JSON 订阅中

### AnyTLS 节点配置

节点类型选 AnyTLS 后，自定义配置会自动填入以下模板：

```json
{
  "offset_port_node": "443",
  "offset_port_user": "443",
  "host": "",
  "allow_insecure": false
}
```

- 用户以自己的 UUID 作为 AnyTLS 密码
- 客户端需要 mihomo 1.19.3、sing-box 1.12、Surge iOS 5.21 或 Mac 6.8 及以上版本。面板按客户端报的版本，不把这种节点放进更旧客户端的订阅，其余节点照常。不报版本的旧 Clash 客户端（例如 OpenClash）仍会整份订阅加载失败，要更新
- AnyTLS 节点出现在 Clash、sing-box、V2Ray、Surge、Surfboard 和 Quantumult X 订阅中；用 VLESS 的写法开启 REALITY 后，只出现在 sing-box 订阅中

### Mieru 节点配置

节点类型选 Mieru 后，自定义配置会自动填入以下模板：

```json
{
  "offset_port_node": "443",
  "offset_port_user": "443",
  "transport": "TCP",
  "multiplexing": "MULTIPLEXING_LOW",
  "traffic_pattern": ""
}
```

- 用户以自己的 UUID 作为用户名和密码
- `transport` 可以是 `TCP` 或 `UDP`，后端是 soga 时只能用 `TCP`
- 客户端需要 mihomo 1.19.0 及以上版本。面板按客户端报的版本，不把这种节点放进更旧客户端的订阅，其余节点照常。不报版本的旧客户端仍会整份订阅加载失败，要更新
- Mieru 节点只出现在 Clash 订阅中

## 节点监控

### 在线状态检测

SSPanel-UIM 通过心跳机制检测节点状态：
- 心跳超过 600 秒判定为离线
- 节点后端每次成功拉取用户列表时，面板更新该节点的心跳时间。中转入口的心跳跟着落地节点

### 离线检测配置

在后台「设置 → 站点 → 节点」开关「节点离线时通知管理员」，默认开启。

## 节点管理功能

### 批量操作

- **复制节点**：快速创建相似配置的节点
- **重置密码**：重新生成 32 位随机字符的节点密码，当前 WebAPI 认证不使用节点密码
- **重置流量**：清零节点已使用流量

### 节点通知

进行以下操作时，系统会向已配置的 Telegram、Discord、Slack 群组发送通知，每项可在后台 IM 设置中单独开关，默认只开启创建节点的通知：
- 创建新节点
- 更新节点信息
- 删除节点

### IP 自动更新

系统会自动通过 DNS 解析更新节点 IP 地址，确保域名变更时节点配置保持正确。连接地址指向中转机的节点，要在「设置 → 其他设置 → 节点」关闭「由连接地址解析节点 IP」，再在节点编辑页填写机器的真实 IP，否则[来源 IP 核对](#webapi-认证)会拒绝它。

## 节点后端配置

### 节点后端

面板不包含节点后端。节点服务器上要运行一个支持 SSPanel-UIM WebAPI 的后端程序，WebAPI 即面板的 `/mod_mu` 接口：

- **XrayR**：面板类型选 `SSpanel`。XrayR 上游仓库已于 2026 年 7 月清空并标注「项目已废弃」，最后一个发行版是 2024 年 7 月的 v0.9.4，不支持 Hysteria2。Hysteria2 节点需要 HoshinoNeko/XrayR 分支的 v0.9.6 及以上版本。v0.9.4 和 HoshinoNeko 分支的 v0.9.8 都不读 `server_key`，接不了 Shadowsocks 2022 节点，启动时报 `bad key` 退出。
- **soga**：闭源，对接类型 `type` 可以填 `soga-v1` 或 `sspanel-uim`。VLESS、Hysteria2、AnyTLS、Mieru 节点要选 `soga-v1`，TUIC 和每个用户一个端口的 Shadowsocks 不能选它。Shadowsocks 2022 节点可以用 soga 对接。

V2bX、v2node、Xboard-Node 和 ppanel-node 也能对接，它们用的是 V2Board、Xboard 或 PPanel 的接口。都没有「面板类型」要选，照各自的配置文件填三样：面板地址填 `webAPIUrl`，通讯密钥填 `muKey`，节点编号填面板上的节点 ID：

| 后端 | 面板地址 | 通讯密钥 | 节点编号 | 节点类型 |
| --- | --- | --- | --- | --- |
| v2node | `ApiHost` | `ApiKey` | `NodeID` | 没有这一项，由面板告诉它 |
| Xboard-Node | `panel` 下的 `url` | `token` | `node_id` | 不用填，由面板告诉它 |
| ppanel-node | `Api` 下的 `ApiHost` | `SecretKey` | `ServerID` | 没有这一项，由面板告诉它 |
| V2bX | `ApiHost` | `ApiKey` | `NodeID` | `NodeType` 必须填，和面板上的节点一致：`shadowsocks`、`vmess`、`vless` 或 `trojan`，wyx2685 的版本还可以填 `hysteria2` |

它们的接口不支持每个用户一个端口的 Shadowsocks；TUIC 只有 v2node 和 Xboard-Node 能接，写法见 [TUIC 节点配置](#tuic-节点配置)。从 V2Board 或 Xboard 搬过来的站点，后端的配置不用改，见[从 V2Board、Xboard 迁移](../installation/migrate-from-v2board)。

面板有改动时，它们一分钟内来取。Xboard-Node 还可以几秒内就知道：手动安装的见[节点推送](../installation/manual-install#想要几秒内生效才装节点推送)，Docker 部署的见[加上节点推送](../installation/docker-install#想要几秒内生效才换加上节点推送)。

#### 按机器连的后端

从 Xboard 搬过来的 Xboard-Node，配置里填的是 `machine_id` 和机器自己的令牌的，面板照旧认，由面板告诉它要跑哪些节点。每台机器在面板里叫 `xboard/machine-<机器编号>`，编号就是后端配置里的 `machine_id`。

增减机器上的节点，在站点根目录运行，后端一分钟左右自己启动或停掉那个节点，连着[节点推送](../installation/manual-install#想要几秒内生效才装节点推送)的几秒就行：

```bash
# 让 3 号机器也跑节点 12
php xcat NodeCredential issue --node-id 12 --deployment xboard/machine-3 --same-key
# 3 号机器不再跑节点 12
php xcat NodeCredential revoke --deployment xboard/machine-3 --node-id 12
# 看 3 号机器跑哪些节点
php xcat NodeCredential list --deployment xboard/machine-3
```

机器上的节点全部拿掉以后，它的令牌就作废了，不能再加节点。新加的机器按节点连：后端填 `node_id`，令牌填 `muKey`。

### WebAPI 认证

后端请求 `/mod_mu` 接口时用 `key` 参数携带 `muKey`。下列条件任一不满足，面板都返回 401 `Invalid request.`：

- 后台「设置 → 站点 → 节点」里的「开启节点接口（WebAPI）」已开启
- `key` 等于 `$_ENV['muKey']`，或者是用 `php xcat NodeCredential` 给这个节点签发的密钥
- `https://` 加上请求的 Host 头，与 `$_ENV['webAPIUrl']` 完全相同，`webAPIUrl` 默认等于 `baseUrl`。后端里填写的面板地址，域名和端口都要与 `webAPIUrl` 一致
- 同一页的「核对节点接口请求的来源 IP」开启时，请求来源 IP 必须是某个节点的 IPv4 或 IPv6 地址，`127.0.0.1` 和 `::1` 不受此限制。只有这一条不满足时，返回的是 `Invalid request IP.`

在 `config/.config.php` 中：

```php
$_ENV['webAPIUrl'] = $_ENV['baseUrl'];
// WebAPI 密钥，新装时已经换成随机字符串，节点后端的通讯密钥照它填
$_ENV['muKey'] = '一段随机字符串';
```


## 其他配置说明

### 通用配置项

#### UDP 支持

`udp` 在 Clash、Surge、Surfboard 和 Quantumult X 订阅中生效：

```json
{
  "udp": true  // 默认为 true
}
```

#### 多路复用（Mux）

`mux` 只作为 `trojan://` 链接的 `mux` 参数写入，其他订阅格式不读取：

```json
{
  "mux": false  // 默认为 false，建议保持关闭
}
```

### 配置兼容性

:::tip 配置格式
- SSPanel-UIM 支持下划线和连字符两种格式：`ws_opts` 和 `ws-opts`
- `ws-opts`、`grpc-opts` 和顶层的 `path`、`host`、`servicename` 写一种就够；`h2-opts`、`http-opts` 只写入 Clash 订阅
- 旧版格式（如 `header.type`）仍然兼容
:::

## 高级配置

### 传统配置格式兼容

SSPanel-UIM 兼容一些旧版配置格式：

```json
{
  "header": {
    "type": "ws",  // 等同于 network
    "request": {
      "headers": {
        "Host": ["example.com"]  // 等同于 host
      }
    }
  }
}
```

### 完整配置示例

#### Vmess + WebSocket + TLS

```json
{
  "offset_port_user": 443,
  "offset_port_node": 8443,
  "network": "ws",
  "security": "tls",
  "host": "cdn.example.com",
  "path": "/vmess",
  "allow_insecure": false,
  "udp": true
}
```

#### Trojan + gRPC + TLS

```json
{
  "offset_port_user": 443,
  "offset_port_node": 8443,
  "network": "grpc",
  "host": "cdn.example.com",
  "grpc-opts": {
    "grpc-service-name": "trojan"
  },
  "allow_insecure": false,
  "udp": true
}
```

## 性能优化建议

### 系统优化

编辑 `/etc/sysctl.conf`：

```bash
# TCP BBR
net.core.default_qdisc = fq
net.ipv4.tcp_congestion_control = bbr

# 开启 TCP Fast Open
net.ipv4.tcp_fastopen = 3

# 连接数优化
net.core.somaxconn = 32768
net.ipv4.tcp_max_syn_backlog = 8192
```

应用设置：
```bash
sysctl -p
```


## 故障排查

### 节点离线

1. 检查节点后端是否正常运行
2. 核对后端里填的面板地址、通讯密钥和节点 ID，见 [WebAPI 认证](#webapi-认证)
3. 检查防火墙规则
4. 在用户中心的「节点」页看节点是否在线

### 流量统计异常

1. 检查流量倍率设置
2. 验证动态倍率配置
3. 查看流量重置日期

### 用户无法连接

1. 确认用户等级满足节点要求
2. 检查节点分组权限
3. 检查节点流量是否用尽，用尽后节点会断开所有用户
4. 查看速度限制设置
5. 检查端口偏移计算是否正确
6. 验证自定义配置 JSON 格式

### 配置不生效

1. **检查 JSON 格式**
   - 使用在线 JSON 验证工具
   - 确保没有语法错误
   
2. **重启节点服务**
   - 配置更改后需要重启节点后端
   
3. **查看日志**
   - 检查节点后端日志
   - 查看面板错误日志

## 最佳实践

1. **合理设置流量倍率**：根据节点成本和质量调整
2. **使用节点分组**：方便管理不同等级的节点
3. **定期监控节点状态**：及时发现和处理问题
4. **保护通讯密钥**：不要泄露 `muKey`
5. **优化节点配置**：根据实际使用情况调整参数