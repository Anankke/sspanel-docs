# 即时通讯（IM）配置

## Telegram 配置

1. 在 [@BotFather](https://t.me/botfather) 发送 `/newbot`，把 Bot Token 填进「设置 → IM」并保存
2. 用管理员账号[绑定 Telegram](#绑定流程)
3. 把机器人拉进群组，它会把群组 ID 私聊发给你；已经在群里的，在群组里发送 `/ping`
4. 把 ID 填进「Group ID」，打开「Enable Telegram group notify」

机器人发出 ID 后退群的，把 ID 加进「允许加入的群组 ID」并保存，再拉一次。

要机器人踢人，先把它设成群管理员。

### 接到站点

站点地址要以 `https://` 开头，证书有效，端口是 443、80、88 或 8443，防火墙放行 Telegram。Telegram 访问不到它时，改 `config/.config.php` 里的 `callbackUrl`，再点「Set Webhook」。

一个机器人只能接一个程序：保存新的 Bot Token 或点「Set Webhook」以后，别的程序就收不到它的消息了。

机器人没有反应，或者用户看不到「绑定 Telegram」的，原因写在「系统状态」的「Telegram 机器人」。

### 绑定流程

用户在账号资料页（`/user/edit`）点「绑定 Telegram」，再在 Telegram 里点「开始」。打不开链接的，把按钮下面的 `/start 绑定码` 私聊发给机器人，发在群组里不起作用。

绑定以后把偏好的联系方式设为 IM，通知才发到聊天软件，Discord 和 Slack 也一样。

## Discord 配置

1. 在 [Discord Developer Portal](https://discord.com/developers/applications) 创建应用和 Bot，填 Bot Token
2. 要让用户绑定，再填 Client ID 和 Client Secret，并在应用的 OAuth2 里添加回调地址 `https://your-domain.com/oauth/discord`

## Slack 配置

1. 在 [Slack API](https://api.slack.com/apps) 创建 App，添加 OAuth 权限 `chat:write`，安装到工作区
2. 把 Bot User OAuth Token 填进「App Token」
3. 要让用户绑定，再填 Client ID、Client Secret 和 Team ID，并在 App 的 OAuth 里添加回调地址 `https://your-domain.com/oauth/slack`

## 公告

超过 4096 字的发不到 Telegram，Discord 是 2000 字，Slack 是 40000 字。直接粘进编辑器的图片也发不过去。
