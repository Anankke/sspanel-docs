---
sidebar_position: 2
title: "邮件配置"
description: "SSPanel-UIM 邮件服务配置指南，支持 SMTP、SendGrid、Mailgun 等多种邮件服务"
keywords: [SSPanel, 邮件配置, SMTP, SendGrid, Mailgun, 邮件服务]
tags: [configuration, email, smtp, mail-service]
---

# 邮件配置

在「设置 → 邮件」选定服务商之前，不会发送任何邮件。

- SMTP 开启 SSL/TLS 后，587 端口用 STARTTLS，其他端口用 SSL
- Gmail 的密码填应用专用密码，许多服务商填授权码
- AWS SES 的区域填 `us-east-1` 这样的代码，阿里云的 Endpoint 填 `dm.ap-southeast-1.aliyuncs.com` 这样的地址
- SendGrid、AWS SES、Postmark 和 Resend 的发件人要先在它们那边验证

测试邮件用的是页面上还没保存的值，收到以后再点「保存」。

用户打不开站点地址时，改 `config/.config.php` 里的 `mailUrl`，发给用户的链接用它。

## 发不出去

原因在「系统状态」的「发信」和「日志 → 系统日志」。

通知和公告由[定时任务](../installation/manual-install.md#添加定时任务)发，满 24 小时没发出去的丢弃，不补发。改好设置并保存，还没丢弃的下一轮就重试。

## 给用户开工单

在后台「工单」里开，或者用命令，正文从标准输入读，邮箱也可以换成用户编号：

```bash
php xcat Ticket check user@example.com
```

```bash
php xcat Ticket open user@example.com '你的订单已经退款' <<'EOF'
退款已经回到余额。
有问题直接在这里回复。
EOF
```

```bash
php xcat Ticket reply 12 <<'EOF'
已经处理好了，请更新订阅再试。
EOF
```

- Docker 站点把 `php xcat` 换成 `docker compose exec -T web php xcat`
- `check` 只看能不能给他开，不能的退出码是 1
- `--type` 是 `howto`、`billing`、`account` 或 `other`，默认 `other`
- `--notice content` 让通知带上内容，默认只有工单号和链接
- `--close` 回复完就关闭
- 退出码 1 是没有写进去，2 是命令写错，3 是回复了却没有关上，不要再回复一次
- 通知没有发出去的，退出码还是 0，标准错误里会写明
