---
sidebar_position: 1
title: 系统优化指南
description: SSPanel-UIM 系统性能优化和配置调优
---

# 系统优化指南

## PHP 优化

`PHP_VERSION` 换成实际安装的版本，`pm.max_children` 按 `(总内存 - 其他服务占用) / 30MB` 算：

```bash
PHP_VERSION="8.4"
sed -i -E 's/^(;?pm\s*=\s*).*/pm = static/' /etc/php/${PHP_VERSION}/fpm/pool.d/www.conf
sed -i -E 's/^(;?pm.max_children\s*=\s*).*/pm.max_children = 50/' /etc/php/${PHP_VERSION}/fpm/pool.d/www.conf
sed -i -E 's/^;?(pm.max_requests\s*=\s*).*/pm.max_requests = 500/' /etc/php/${PHP_VERSION}/fpm/pool.d/www.conf
sed -i -E 's/^;?(opcache.enable\s*=\s*).*/opcache.enable=1/' /etc/php/${PHP_VERSION}/fpm/php.ini
sed -i -E 's/^;?(opcache.memory_consumption\s*=\s*).*/opcache.memory_consumption=256/' /etc/php/${PHP_VERSION}/fpm/php.ini
sed -i -E 's/^;?(opcache.interned_strings_buffer\s*=\s*).*/opcache.interned_strings_buffer=16/' /etc/php/${PHP_VERSION}/fpm/php.ini
sed -i -E 's/^;?(opcache.max_accelerated_files\s*=\s*).*/opcache.max_accelerated_files=20000/' /etc/php/${PHP_VERSION}/fpm/php.ini
sed -i -E 's/^;?(opcache.validate_timestamps\s*=\s*).*/opcache.validate_timestamps=0/' /etc/php/${PHP_VERSION}/fpm/php.ini
systemctl restart php${PHP_VERSION}-fpm
```

设置 `opcache.validate_timestamps=0` 后，改了代码要重启 PHP-FPM 才能生效。

## MariaDB 优化

`max_connections` 要略高于 `pm.max_children`：

```bash
cat > /etc/mysql/mariadb.conf.d/99-sspanel.cnf <<EOF
[mysqld]
max_connections = 500
connect_timeout = 10
wait_timeout = 600
interactive_timeout = 600
character-set-server = utf8mb4
collation-server = utf8mb4_unicode_ci
sql_mode = 'STRICT_TRANS_TABLES,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION'
EOF
systemctl restart mariadb
```

## Redis 优化

```bash
if ! grep -q "appendonly yes" /etc/redis/redis.conf; then
    cat >> /etc/redis/redis.conf <<EOF
save 900 1
save 300 10
save 60 10000
appendonly yes
appendfsync everysec
tcp-keepalive 60
timeout 300
EOF
fi
systemctl restart redis-server
```

## 系统级优化

```bash
if ! grep -q "net.core.somaxconn" /etc/sysctl.conf; then
    cat >> /etc/sysctl.conf <<EOF
net.ipv4.tcp_fin_timeout = 30
net.ipv4.tcp_keepalive_time = 1200
net.ipv4.tcp_syncookies = 1
net.ipv4.tcp_tw_reuse = 1
net.ipv4.tcp_max_syn_backlog = 8192
net.ipv4.ip_local_port_range = 10000 65000
net.ipv4.tcp_max_tw_buckets = 5000
net.core.somaxconn = 65535
net.core.netdev_max_backlog = 262144
EOF
fi
sysctl -p
```
