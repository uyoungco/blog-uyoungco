---
title: Hermes Docker + Telegram Bot + 代理部署说明
description: 使用 Docker 和 Docker Compose 部署 Hermes Agent 并接入 Telegram Bot，详解容器内 HTTP/SOCKS5 代理、NO_PROXY 配置与常见问题排查。
pubDate: 2026-12-23T10:00:00+08:00
permalink: hermes-docker-telegram-proxy
categories:
  - 学习册
tags:
  - Hermes
  - Docker
  - Telegram
  - 代理
cover: /images/persona5/covers/cover-hermes-docker-telegram-proxy.jpg
---

核心思路：

- Hermes 用 Docker 跑
- Telegram Bot 单独接入
- 容器里显式配置代理
- 宿主机已有 7890 时，让容器走宿主机代理

## 关键结论

Hermes 对代理主要识别以下环境变量：

- `HTTPS_PROXY`
- `HTTP_PROXY`
- `ALL_PROXY`
- 以及它们的小写版本

如果使用 SOCKS 代理，Hermes 对 `socks://` / `socks5://` 有专门处理，并默认使用远程 DNS 解析，在复杂网络环境下更稳定。

## 推荐部署方案

### 第一步：确认宿主机 7890 的代理协议

你需要先确认本机 `7890` 实际提供的是哪种代理：

#### 情况 A：HTTP 代理

常见写法：

```text
http://host.docker.internal:7890
```

#### 情况 B：SOCKS5 代理

常见写法：

```text
socks5://host.docker.internal:7890
```

如果本地使用的是混合端口代理工具：

- `7890` 通常是 HTTP/SOCKS 混合端口
- 部分配置中 `7891` 才是独立 SOCKS 端口

所以不要直接假设，先确认再配。

## Docker 部署步骤

### 1. 准备数据目录

```bash
mkdir -p ~/.hermes
```

### 2. 先做初始化 setup

#### HTTP 代理版本

```bash
docker run -it --rm \
  -v ~/.hermes:/opt/data \
  -e HTTP_PROXY=http://host.docker.internal:7890 \
  -e HTTPS_PROXY=http://host.docker.internal:7890 \
  -e ALL_PROXY=http://host.docker.internal:7890 \
  --add-host=host.docker.internal:host-gateway \
  nousresearch/hermes-agent setup
```

#### SOCKS5 代理版本

```bash
docker run -it --rm \
  -v ~/.hermes:/opt/data \
  -e HTTP_PROXY=socks5://host.docker.internal:7890 \
  -e HTTPS_PROXY=socks5://host.docker.internal:7890 \
  -e ALL_PROXY=socks5://host.docker.internal:7890 \
  --add-host=host.docker.internal:host-gateway \
  nousresearch/hermes-agent setup
```

### 关于 `--add-host=host.docker.internal:host-gateway` 参数

因为 Linux Docker 默认不一定自带 `host.docker.internal`。

这句的作用是让容器内可以通过：

```text
host.docker.internal:7890
```

访问宿主机代理。

### 3. 配置 Telegram Bot

Hermes 的常见流程是先做 gateway 配置，再启动 gateway。

#### HTTP 代理版本

```bash
docker run -it --rm \
  -v ~/.hermes:/opt/data \
  -e HTTP_PROXY=http://host.docker.internal:7890 \
  -e HTTPS_PROXY=http://host.docker.internal:7890 \
  -e ALL_PROXY=http://host.docker.internal:7890 \
  --add-host=host.docker.internal:host-gateway \
  nousresearch/hermes-agent gateway setup
```

按提示配置 Telegram Bot。

你需要提前准备：

- Telegram Bot Token
- 如果向导要求目标 chat 或 bot 模式，按提示填写

### 4. 后台运行

#### HTTP 代理版本

```bash
docker run -d \
  --name hermes \
  --restart unless-stopped \
  -v ~/.hermes:/opt/data \
  -p 8642:8642 \
  -e HTTP_PROXY=http://host.docker.internal:7890 \
  -e HTTPS_PROXY=http://host.docker.internal:7890 \
  -e ALL_PROXY=http://host.docker.internal:7890 \
  -e NO_PROXY=localhost,127.0.0.1,host.docker.internal \
  --add-host=host.docker.internal:host-gateway \
  nousresearch/hermes-agent gateway run
```

#### SOCKS5 代理版本

```bash
docker run -d \
  --name hermes \
  --restart unless-stopped \
  -v ~/.hermes:/opt/data \
  -p 8642:8642 \
  -e HTTP_PROXY=socks5://host.docker.internal:7890 \
  -e HTTPS_PROXY=socks5://host.docker.internal:7890 \
  -e ALL_PROXY=socks5://host.docker.internal:7890 \
  -e NO_PROXY=localhost,127.0.0.1,host.docker.internal \
  --add-host=host.docker.internal:host-gateway \
  nousresearch/hermes-agent gateway run
```

## Docker Compose 推荐写法

### HTTP 代理版

```yaml
services:
  hermes:
    image: nousresearch/hermes-agent
    container_name: hermes
    restart: unless-stopped
    ports:
      - "8642:8642"
    volumes:
      - /home/.hermes:/opt/data
    environment:
      HTTP_PROXY: http://host.docker.internal:7890
      HTTPS_PROXY: http://host.docker.internal:7890
      ALL_PROXY: http://host.docker.internal:7890
      NO_PROXY: localhost,127.0.0.1,host.docker.internal
    extra_hosts:
      - "host.docker.internal:host-gateway"
    command: ["gateway", "run"]
```

### SOCKS5 代理版

```yaml
services:
  hermes:
    image: nousresearch/hermes-agent
    container_name: hermes
    restart: unless-stopped
    ports:
      - "8642:8642"
    volumes:
      - /home/.hermes:/opt/data
    environment:
      HTTP_PROXY: socks5://host.docker.internal:7890
      HTTPS_PROXY: socks5://host.docker.internal:7890
      ALL_PROXY: socks5://host.docker.internal:7890
      NO_PROXY: localhost,127.0.0.1,host.docker.internal
    extra_hosts:
      - "host.docker.internal:host-gateway"
    command: ["gateway", "run"]
```

## Telegram Bot 接入思路

你可以把接入过程理解为两步：

### 第一步：创建 Bot

去 Telegram 的 `@BotFather`：

- `/newbot`
- 获取 bot token

### 第二步：让 Hermes gateway 使用这个 token

通常通过 `gateway setup` 写入配置或 secrets。

配置一般会落在挂载的数据目录，也就是：

```text
~/.hermes
```

所以最稳的顺序是：

1. `setup`
2. `gateway setup`
3. `gateway run`

## 代理配置建议

### 推荐优先级

#### 如果 7890 是 HTTP 代理

优先用：

```text
HTTP_PROXY=http://host.docker.internal:7890
HTTPS_PROXY=http://host.docker.internal:7890
ALL_PROXY=http://host.docker.internal:7890
```

#### 如果 7890 是 SOCKS5 代理

优先用：

```text
HTTP_PROXY=socks5://host.docker.internal:7890
HTTPS_PROXY=socks5://host.docker.internal:7890
ALL_PROXY=socks5://host.docker.internal:7890
```

Hermes 对 SOCKS 有专门处理，因此在复杂网络环境中，SOCKS 往往更稳，前提是该端口本身确实是 SOCKS。

## `NO_PROXY` 配置建议

建议至少写：

```text
NO_PROXY=localhost,127.0.0.1,host.docker.internal
```

如果你还有内网服务，也可以继续追加：

```text
NO_PROXY=localhost,127.0.0.1,host.docker.internal,192.168.0.0/16,10.0.0.0/8
```

不过并不是所有程序都完美支持 CIDR，所以更稳的仍然是按域名/IP 粒度维护。

## 常见问题与排查

### 1. 容器内访问不到宿主机 7890

这是最常见的问题。

解决方式：

```bash
--add-host=host.docker.internal:host-gateway
```

然后容器里统一访问：

```text
host.docker.internal:7890
```

### 2. 把 `127.0.0.1:7890` 直接写进容器环境变量

通常不行。

因为容器内的 `127.0.0.1` 指向容器自己，不是宿主机。

### 3. 代理类型写错

例如：

- 宿主机 `7890` 实际是 HTTP，却写成 `socks5://...`
- 或实际是 SOCKS，却写成 `http://...`

这两种都会导致代理不可用。

### 4. DNS 解析异常导致连接失败

如果你走的是 SOCKS，Hermes 对 SOCKS connector 启用了远程 DNS，这有助于避免本地 DNS 解析异常带来的连接问题。

因此在这类网络环境下，SOCKS 通常比纯 HTTP 代理更稳。

### 5. 跳过 `setup` / `gateway setup`

如果直接 `gateway run`，很可能会因为配置未写入而失败。

顺序不要省。

## 部署验证

### 查看容器日志

```bash
docker logs -f hermes
```

重点关注是否出现：

- Telegram 连接成功
- Gateway started
- Bot ready
- 没有代理连接错误 / DNS 错误 / timeout

### 在 Telegram 给 Bot 发消息

这是最直接的验证方式。

如果发了消息没回：

1. 检查 bot token 是否正确
2. 查看容器日志
3. 检查代理连通性是否正常

### 在容器里检查代理环境变量

```bash
docker exec -it hermes env | grep -i proxy
```

## 推荐部署顺序

如果宿主机已经有 `7890` 代理，推荐按这个顺序部署：

1. 先确认 `7890` 是 HTTP 还是 SOCKS
2. 先运行一次 `setup`
3. 再运行一次 `gateway setup`
4. 最后运行 `gateway run`
5. 统一通过 `host.docker.internal:7890` 走代理
6. 不要写 `127.0.0.1:7890`

## 参考链接

- GitHub：https://github.com/NousResearch/hermes-agent
- 官方文档：https://hermes-agent.nousresearch.com/docs/
- Docker 文档：https://hermes-agent.nousresearch.com/docs/user-guide/docker/
- MCP 文档：https://hermes-agent.nousresearch.com/docs/user-guide/features/mcp/
- OpenClaw 迁移文档：https://hermes-agent.nousresearch.com/docs/guides/migrate-from-openclaw/

一句话建议：

> 如果宿主机已有可用代理，最稳的做法就是让 Hermes 容器显式走宿主机代理，并按 `setup → gateway setup → gateway run` 的顺序完成部署。
