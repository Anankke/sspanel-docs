# 即时通讯（IM）配置

本文档介绍如何配置 SSPanel-UIM 支持的各种即时通讯平台，实现通知推送和用户交互功能。

## 概述

SSPanel-UIM 支持多种即时通讯平台：

- **Telegram** - 功能最完整，支持机器人交互、群组管理等
- **Discord** - 支持消息推送通知
- **Slack** - 支持消息推送通知

## 配置方式

:::info 重要说明
所有 IM 配置都存储在数据库中，需要通过管理面板进行配置，而不是修改配置文件。
:::

### 进入配置页面

1. 登录管理后台
2. 导航到 **设置** → **IM**
3. 在 IM 设置页面配置相应平台

## Telegram 配置

Telegram 是功能最完整的 IM 平台，支持双向交互。

### 功能特性

- 用户账号绑定验证
- 每日签到
- 查看账号信息和订阅
- 节点状态通知
- 群组管理（自动踢出未绑定用户）
- 系统通知推送

### 创建 Telegram 机器人

#### 1. 获取 Bot Token

1. 在 Telegram 中搜索 [@BotFather](https://t.me/botfather)
2. 发送 `/newbot` 创建新机器人
3. 按提示设置机器人名称和用户名
4. 获得 Bot Token，格式如：`123456789:AAFxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx`
5. 填进「设置 → IM」的「Bot Token」并保存，机器人就接好了，见[接到站点](#接到站点)

#### 2. 获取群组 ID

先用管理员账号[绑定 Telegram](#绑定流程)，再把机器人拉进群组。机器人会把群组 ID 私聊发给你；已经在群里的，在群组中发送 `/ping` 也一样，开着「机器人在群组中不回应」也会发。

一天之内打开「设置 → IM」的「Telegram Bot」标签页，「Group ID」旁边有一个「填入」按钮，点它再保存就行。

「允许 Bot 加入下方配置之外的群组」默认关闭，这时机器人发出群组 ID 后会退出。把 ID 加进「允许加入的群组 ID」并保存，再拉一次。

自己的 ID 在和机器人的私聊里发送 `/ping` 查看。

### 配置项

#### 基础设置

在 IM 设置的「Telegram Bot」标签页：

- **Bot Token**：机器人令牌 (`telegram_token`)
- **Webhook Token**：用于验证 Webhook 请求 (`telegram_webhook_token`)，由面板生成，不能手填
- **Bot Account Username**：机器人的用户名 (`telegram_bot`)，由面板向 Telegram 查询后填写，不能手填
- **Group ID**：默认群组 ID (`telegram_chatid`)
- **Enable Telegram group notify**：向群组发送下面的通知 (`enable_telegram_group_notify`)，默认关闭

#### 通知设置

以下通知在「Notification」标签页开关，同时发往已启用群组通知的 Telegram 群组、Discord 频道和 Slack 频道：

- **节点新增通知**：新增节点时发送通知 (`im_bot_group_notify_add_node`)
- **节点更新通知**：节点信息更新时发送通知 (`im_bot_group_notify_update_node`)
- **节点删除通知**：删除节点时发送通知 (`im_bot_group_notify_delete_node`)
- **节点离线通知**：节点离线时发送通知 (`im_bot_group_notify_node_offline`)
- **节点上线通知**：节点恢复时发送通知 (`im_bot_group_notify_node_online`)
- **节点被墙通知**：节点被 GFW 阻断时发送通知 (`im_bot_group_notify_node_gfwed`)
- **节点解封通知**：节点恢复可访问时发送通知 (`im_bot_group_notify_node_ungfwed`)
- **每日任务通知**：每日任务跑完时发送通知 (`im_bot_group_notify_daily_job`)
- **每日统计通知**：发送当天的签到人数和流量用量 (`im_bot_group_notify_diary`)
- **公告通知**：新建或更新公告时发送通知 (`im_bot_group_notify_ann_create`、`im_bot_group_notify_ann_update`)

#### 群组管理

- **机器人在群组中不回应** (`telegram_group_quiet`)，默认开启
- **仅允许已绑定 Telegram 账户的用户加入群组** (`telegram_group_bound_user`)，默认关闭
- **解绑 Telegram 账户后自动踢出群组** (`telegram_unbind_kick_member`)，默认关闭

### 接到站点

保存新的 Bot Token 时，面板会查出机器人的用户名，生成 Webhook Token，并让 Telegram 把消息发到下面的地址：

```
https://your-domain.com/callback/telegram
```

地址由 `config/.config.php` 里的 `callbackUrl` 拼成。`callbackUrl` 默认等于 `baseUrl`，Telegram 访问不到站点地址时才需要改。地址必须以 `https://` 开头，SSL 证书要有效，端口只能是 443、80、88 或 8443，防火墙要允许 Telegram 的服务器访问。不需要特殊的 Nginx 配置。

没有接好时，保存后的提示会写明原因，其他设置照样保存。后台「系统状态」的「Telegram 机器人」一直显示现在的情况。

从旧版本升级、已经填了 Bot Token 却没有接过的站点，升级后第一轮定时任务会自动接一次。

- **机器人接在别的程序上**：面板不会改动，「系统状态」写明现在接在哪个域名。要改由站点接收，点击「Set Webhook」
- **别的程序用 getUpdates 收消息**：一个机器人只能有一个接收方。升级后自动接的那次会先检查，发现有别的程序在收就不改动。自己保存新的 Bot Token 或点击「Set Webhook」时不检查，接好以后那个程序就收不到消息了

两个按钮平时用不到：

- **Set Webhook**：重新接到本站，改了 `callbackUrl` 以后点一次
- **Reset Webhook Token**：换一个新的 Webhook Token，同时告诉 Telegram

### 机器人命令

#### 用户可用命令

- `/start` - 开始使用机器人，带上绑定码时绑定账号
- `/help` - 获取帮助信息
- `/ping` - 在私聊中查看自己的 ID；管理员在群组里发送时，机器人把群组的 ID 私聊发给他
- `/menu` - 在私聊中显示功能菜单
- `/unbind` - 解除账号绑定，在私聊中以 `/unbind 邮箱地址` 的形式发送
- `/dc` - 在私聊中查看自己账号所在的 Telegram 数据中心
- `/my` - 查看账号信息
- `/checkin` - 每日签到

#### 绑定流程

1. 用户登录网站，在账号资料页（`/user/edit`）的「IM 账号绑定」里点击「绑定 Telegram」，浏览器会打开机器人
2. 在 Telegram 里点击「开始」，机器人回复绑定好的网站账号；打不开链接时，把按钮下面的 `/start 绑定码` 私聊发给机器人，效果一样
3. 完成绑定后可以在机器人中使用各项功能

绑定码 10 分钟内有效，只能用一次；账号资料页开着时会自己换新的，绑好以后也会自己更新。在群组里发送绑定码不起作用。一个 Telegram 账号只能绑定一个网站账号，已经绑定别的账号时，用新账号的按钮再绑一次，机器人会问要不要换，点「换绑」就换过来，原来的自动解绑。

:::info 什么时候显示
账号资料页只列出已经配置好的平台：Telegram 需要 Bot Token 和 Webhook Token 都有值，Discord 和 Slack 需要各自的 Client ID 和 Client Secret。一个都没有配置时，没有绑定过的用户看不到「IM 账号绑定」。

不需要在 @BotFather 中设置域名。
:::

### 消息格式

Telegram 机器人支持 HTML 和 Markdown 格式的消息。

#### HTML 格式示例

```html
<b>粗体文本</b>
<i>斜体文本</i>
<code>代码</code>
<a href="https://sspanel.example.com">链接</a>
```

#### Markdown 格式示例

```markdown
*粗体文本*
_斜体文本_
`代码`
[链接](https://sspanel.example.com)
```

### 测试功能

在管理面板的 IM 设置页面，可以向指定的 Telegram 用户 ID 发送测试消息，验证配置是否正确。

### 故障排除

#### 常见问题

1. **机器人没有反应**
   - 在后台「系统状态」查看「Telegram 机器人」写的原因
   - 确认 HTTPS 证书有效
   - 点击一次「Set Webhook」
   - 查看 Nginx 错误日志和系统日志

2. **无法绑定账号**
   - 账号资料页没有「绑定 Telegram」：机器人还没有接好，在「系统状态」查看原因
   - 机器人说绑定码无效或已过期：回到账号资料页，再点一次按钮

3. **群组管理失效**
   - 确保机器人是群管理员
   - 检查群组 ID 是否正确
   - 验证机器人权限设置

#### 日志查看

```bash
# 查看 Webhook 请求日志
tail -f /var/log/nginx/access.log | grep callback/telegram
```

## Discord 配置

Discord 主要用于系统通知推送。

### 配置步骤

1. **创建 Discord Bot**
   - 访问 [Discord Developer Portal](https://discord.com/developers/applications)
   - 创建新应用程序
   - 在 Bot 部分创建机器人
   - 获取 Bot Token

2. **配置说明**
   - 在 IM 设置的「Discord Bot」标签页填写 Bot Token (`discord_bot_token`)
   - 群组通知发到「Discord Channel ID」填的频道，要把「Enable Discord channel notify」打开
   - 要让用户绑定账号，再填 Client ID 和 Client Secret，并在 Discord 应用的 OAuth2 设置里添加回调地址 `https://your-domain.com/oauth/discord`

3. **使用方式**
   - 用户在网站上绑定 Discord 账号，并把偏好的联系方式设为 IM 后，通知以 Discord 私信发到这个账号

## Slack 配置

Slack 主要用于团队通知。

### 配置步骤

1. **创建 Slack App**
   - 访问 [Slack API](https://api.slack.com/apps)
   - 创建新的 App
   - 添加 OAuth 权限：`chat:write`
   - 安装到工作区
   - 获取 Bot User OAuth Token

2. **配置说明**
   - 在 IM 设置的「Slack Bot」标签页，把 Bot User OAuth Token 填进「App Token」(`slack_token`)
   - 群组通知发到「Slack Channel ID」填的频道，要把「Enable Slack channel notify」打开
   - 要让用户绑定账号，再填 Client ID、Client Secret 和 Team ID，并在 Slack App 的 OAuth 设置里添加回调地址 `https://your-domain.com/oauth/slack`

3. **使用方式**
   - 用户在网站上绑定 Slack 账号，并把偏好的联系方式设为 IM 后，通知发到这个账号

## 通知使用

### 系统通知

系统可以通过配置的 IM 平台发送以下通知：

- 节点新增、更新、删除通知
- 节点状态变化通知
- 公告通知
- 每日统计报告

### 用户通知

用户绑定了 Telegram、Discord 或 Slack 账号，并把偏好的联系方式设为 IM 时，以下通知发到绑定的账号，否则发到账户邮箱：

- 账户到期提醒
- 流量用尽提醒
- 重要系统公告

## 定时任务

IM 相关功能集成在系统的 Cron 任务中，包含节点状态检查、每日通知等。手动安装的站点照[添加定时任务](../installation/manual-install#添加定时任务)做，做过的不用再做。Docker 站点已经配好。

:::info Cron 任务说明
SSPanel-UIM 的 Cron 任务会自动处理：
- 节点在线状态检查（发送上线/离线通知）
- 每日任务通知（如果启用）
- 其他定期维护任务
:::

## 开发说明

### 通知服务调用

在代码中使用通知服务：

```php
use App\Services\Notification;

// 发送给管理员
Notification::notifyAdmin('标题', '内容');

// 发送给用户
Notification::notifyUser($user, '标题', '内容');
```

### 添加新的 IM 平台

如需支持新的 IM 平台：

1. 在 `src/Services/IM/` 目录创建新类
2. 继承 `Base` 类并实现 `send()` 方法
3. 在数据库配置中添加相应配置项

## 安全建议

1. **保护 Token**：不要在公开场合泄露任何平台的 Token
2. **限制权限**：只授予机器人/应用必要的权限
3. **定期更换**：如发现异常及时更换 Token
4. **监控活动**：关注异常的使用模式

## 最佳实践

1. **选择合适的平台**
   - Telegram：适合需要用户交互的场景
   - Discord：适合游戏社区
   - Slack：适合企业团队

2. **通知频率控制**
   - 避免过于频繁的通知
   - 提供用户自主选择通知类型的选项

3. **用户体验**
   - 提供清晰的命令说明
   - 友好的错误提示
   - 快速的响应时间

4. **多平台策略**
   - 可以同时启用多个平台
   - 根据用户群体选择主要平台
   - 提供用户自选通知平台的功能