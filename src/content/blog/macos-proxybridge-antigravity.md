---
title: 在 macOS 上用 ProxyBridge 为 Antigravity 配置按应用代理
description: 在不开启全局 TUN 模式的前提下，使用 ProxyBridge 网络扩展与 launchd 为 Antigravity 配置按应用 SOCKS5 代理。
pubDate: 2026-12-04T10:00:00+08:00
permalink: macos-proxybridge-antigravity
categories:
  - 学习册
tags:
  - macOS
  - ProxyBridge
  - Antigravity
  - 代理
  - launchd
cover: /images/persona5/covers/cover-macos-proxybridge-antigravity.jpg
---

2026 年 12 月 4 日在 macOS 15 上完成配置。本机不开启全局 TUN 模式。ProxyBridge 4.1.3 通过 macOS 网络扩展接管 Antigravity 的连接，再转发给本地代理服务。后台 CLI 随用户登录启动，Antigravity 可以从 Dock 或 Finder 直接打开。

## 原来的 `agy-proxy` 覆盖哪些连接

`~/.zshrc` 里的 `agy-proxy` 检查 `127.0.0.1:7890`，端口可用时为 Antigravity 设置 `HTTP_PROXY`、`HTTPS_PROXY`、`NO_PROXY`、对应的小写环境变量，以及 `AGY_LLM_GATEWAY_PROXY_URL`。这些值由各个网络组件自行读取。端口不可用时，原函数仍会启动应用。

本机的 `7890` 是同时支持 HTTP 和 SOCKS5 的混合端口。原启动函数使用 HTTP，ProxyBridge 使用 SOCKS5。本地代理服务按规则分流，收到连接后决定转发或直连（`DIRECT`）。

## 安装 CLI 和授权网络扩展

```zsh
brew install --cask proxybridge
proxybridge --version
```

若当前网络环境下 Homebrew 下载较慢，可先通过本地代理下载安装包。在无交互终端中 `sudo` 无法读取管理员密码时，可以使用官方 `.pkg` 安装包，核对 SHA-256 和 macOS 安装包签名后，通过系统安装器完成认证。安装包同时提供 `/Applications/ProxyBridge.app` 和 `/usr/local/bin/proxybridge`。[Homebrew Cask](https://formulae.brew.sh/cask/proxybridge) · [ProxyBridge 4.1.3](https://github.com/InterceptSuite/ProxyBridge/releases/tag/v4.1.3_Macos)

首次启动时，CLI 显示 `Extension: waiting for your approval`。在 macOS 的「系统设置 → 通用 → 登录项与扩展 → 网络扩展」启用 ProxyBridge，并在系统提示时允许添加网络配置。日志依次出现 `Extension: active` 和 `Redirecting traffic` 后，CLI 开始转发匹配的连接。[ProxyBridge CLI 参数和授权说明](https://github.com/InterceptSuite/ProxyBridge/blob/v4.1.3_Macos/MacOS/ProxyBridge/ProxyBridge/CLIArguments.swift)

## Antigravity 的 SOCKS5 配置

把下面的 JSON 保存为 `~/.config/proxybridge/antigravity.pbprofile`。进程规则匹配 Antigravity 主应用、Electron Helper 的签名标识，以及应用包内的可执行文件路径，涵盖 `Contents/Resources/bin/language_server`。回环 TCP 规则排在前面，让应用和语言服务间的本机通信直连。其余匹配的 TCP 和 UDP 连接交给 SOCKS5 `127.0.0.1:7890`。[ProxyBridge macOS 规则](https://proxybridge.interceptsuite.com/docs/macos-rules/)

```json
{
  "name": "Antigravity",
  "dnsEnabled": false,
  "defaultProxyId": "local-socks5",
  "proxyConfigs": [
    {
      "id": "local-socks5",
      "name": "Local SOCKS5",
      "type": "socks5",
      "host": "127.0.0.1",
      "port": 7890,
      "sendDomain": true
    }
  ],
  "proxyRules": [
    {
      "name": "Antigravity loopback",
      "processNames": "com.google.antigravity;com.google.antigravity.helper*;/Applications/Antigravity.app/Contents/*",
      "targetHosts": "127.*.*.*;::1",
      "targetPorts": "*",
      "protocol": "TCP",
      "action": "DIRECT",
      "enabled": true
    },
    {
      "name": "Antigravity SOCKS5",
      "processNames": "com.google.antigravity;com.google.antigravity.helper*;/Applications/Antigravity.app/Contents/*",
      "targetHosts": "*",
      "targetPorts": "*",
      "protocol": "BOTH",
      "action": "local-socks5",
      "enabled": true
    }
  ]
}
```

`dnsEnabled` 设为 `false`，系统 DNS 解析继续由 macOS 管理。ProxyBridge 的域名规则和依赖其 DNS 映射的域名转发功能此时不可用。当前规则按进程匹配，`sendDomain: true` 本身不会接管系统 DNS。[ProxyBridge macOS 转发与 DNS](https://proxybridge.interceptsuite.com/docs/macos-how-it-works/)

## GUI 导入和 CLI 共享配置

首次用 `proxybridge --profile - --verbose 2 < "$HOME/.config/proxybridge/antigravity.pbprofile"` 从标准输入启动时，CLI 将两条规则加载到了网络扩展。GUI 仍显示自己保存的 `Default`，所以 `Proxy Rules` 页面是空的。[ProxyBridge CLI 配置加载逻辑](https://github.com/InterceptSuite/ProxyBridge/blob/v4.1.3_Macos/MacOS/ProxyBridge/ProxyBridge/CLIProfile.swift)

1. 停止前台 CLI，或用 `launchctl bootout "gui/$(id -u)/local.proxybridge.antigravity"` 卸载正在运行的后台任务。
2. 打开 ProxyBridge GUI，从菜单栏选 **Profile → Import Profile…**，导入整个 `.pbprofile` 文件。这个入口会一起导入代理服务器和规则，并把当前配置切换到 `Antigravity`。
3. 打开 **Proxy → Proxy Rules…**，确认有 `Antigravity loopback` 和 `Antigravity SOCKS5`。退出 ProxyBridge GUI。
4. 用 `proxybridge --list-profiles` 确认 `Antigravity` 已保存。手动运行时使用 `proxybridge --profile Antigravity --verbose 2`。配置编辑后，CLI 在下次启动时重新读取已保存的规则。

## 用 launchd 随登录启动

将以下配置保存为 `~/Library/LaunchAgents/local.proxybridge.antigravity.plist`。在其他 Mac 上使用时，将 `<YOUR_HOME>` 替换为实际用户主目录，并按 `command -v proxybridge` 输出调整可执行文件路径。

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>Label</key>
	<string>local.proxybridge.antigravity</string>
	<key>ProgramArguments</key>
	<array>
		<string>/usr/local/bin/proxybridge</string>
		<string>--profile</string>
		<string>Antigravity</string>
	</array>
	<key>RunAtLoad</key>
	<true/>
	<key>StandardErrorPath</key>
	<string><YOUR_HOME>/Library/Logs/ProxyBridge-Antigravity.error.log</string>
	<key>StandardOutPath</key>
	<string><YOUR_HOME>/Library/Logs/ProxyBridge-Antigravity.log</string>
</dict>
</plist>
```

首次加载前先退出 ProxyBridge GUI。如果同名服务已经加载，先用 `launchctl bootout "gui/$(id -u)/local.proxybridge.antigravity"` 卸载，再重新加载文件。

```zsh
plutil -lint "$HOME/Library/LaunchAgents/local.proxybridge.antigravity.plist"
launchctl bootstrap "gui/$(id -u)" "$HOME/Library/LaunchAgents/local.proxybridge.antigravity.plist"
launchctl print "gui/$(id -u)/local.proxybridge.antigravity"
```

ProxyBridge GUI 和 CLI 共用同一个网络扩展。打开 GUI 的过程中曾出现后台 CLI 报 `The tunnel was stopped by something else` 并退出。若后台任务仍已加载，退出 GUI 后用下面的命令恢复。若先前执行过 `bootout`，用上面的 `bootstrap` 重新加载。

```zsh
launchctl kickstart "gui/$(id -u)/local.proxybridge.antigravity"
```

## 如何确认连接真的走了代理

1. 查看 `~/Library/Logs/ProxyBridge-Antigravity.log`。启动日志应显示 `Profile "Antigravity": 1 proxies, 2 rules applied`。异常见同目录下的 `ProxyBridge-Antigravity.error.log`。
2. 从 Dock 或 Finder 打开 Antigravity。用 macOS 统一日志观察扩展是否接收 `language_server` 的流量。

   ```zsh
   /usr/bin/log show --last 5m --style compact --predicate \
     'process == "com.interceptsuite.ProxyBridge.extension" AND eventMessage CONTAINS[c] "provider accepted new flow"'
   ```

3. 在本地代理客户端的连接页或日志中查看实际分流记录。扩展接收流量与本地代理服务匹配规则是两个观察点，最终出口以本地代理的命中记录为准。

实测中，macOS 日志显示 ProxyBridge 接收了 Antigravity 语言服务的 TCP 和 UDP 连接。代理服务日志显示，多条由 `com.interceptsuite.ProxyBridge.extension` 转发的 TCP 连接已按预期规则完成转发。UDP 已确认被扩展接收，最终出口未逐条核实。本地代理仍按规则分流，命中 `DIRECT` 时会从本机直连。
