---
sidebar_position: 5
---

# 数据库配置管理

后台「设置」里的配置项存在 `config` 表。

## 读写配置项

```php
use App\Models\Config;

$enabled = Config::obtain('enable_checkin');
Config::set('ticket_limit', 5);
Config::set('payment_gateway', ['stripe', 'paypal']);
```

- `obtain()` 按 `type` 转成 `string`、`int`、`bool` 或 `array`。表里没有的返回 `config/settings.json` 中的默认值，那里也没有就返回 `''`
- `array` 存成 JSON，读出来最外层总是数组，里面嵌套的对象是 stdClass
- `set()` 不会新建配置项，配置项不存在时也返回 `true`

## 示例：添加新配置项

写在 `local/settings.json`。直接用 SQL 插入的，或者写进 `config/settings.json` 的，下次升级就没了：

```json
[
    {
        "item": "custom_feature_enabled",
        "value": "0",
        "class": "site",
        "is_public": 0,
        "type": "bool",
        "default": "0",
        "mark": "自定义功能开关"
    }
]
```

然后运行：

```bash
php xcat Tool importSetting
```

- `class` 写 `site`、`account`、`node`、`limit`、`template` 或 `download`，配置项出现在后台「设置 → 站点」对应的标签页，`mark` 是显示的名字。写成其他设置页的分类，那一页会保存失败
- 密钥、密码的 `is_public` 必须是 0
- `default` 最多 2048 个字符，`value` 在 MariaDB 和 MySQL 上最多 64 KB
