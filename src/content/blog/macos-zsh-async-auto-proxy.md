---
title: 在 macOS 上为 zsh 配置异步自动代理
description: 利用 zsh 的 zle -F 异步探测本地代理端口，让终端提示符零阻塞出现，并按需静默启用或跳过代理设置。
pubDate: 2026-12-11T10:00:00+08:00
updatedDate: 2026-12-11T10:00:00+08:00
permalink: macos-zsh-async-auto-proxy
categories:
  - 学习册
tags:
  - macOS
  - zsh
  - 代理
cover: /images/persona5/covers/cover-macos-zsh-async-auto-proxy.jpg
---

原来每开一个终端，都要手动运行 `proxy` 才会为 `curl`、`wget` 等命令导出代理变量。现在交互式 zsh 在后台检查本机的 `127.0.0.1:7890`，提示符可以先出现。端口可连接时静默启用代理，连接失败时跳过设置并在当前窗口提示。

## 修改 `~/.zshrc`

将原来的 `proxy`、`unproxy` 和同步端口检查替换成下面的代码。示例使用 Mihomo 的 `mixed-port`，同一个端口接受 HTTP 和 SOCKS5。使用其他地址或端口时，要一起修改探测命令、代理变量、清理条件和提示文字。

如果你还需要为 macOS 桌面应用配置按应用代理，可以参考 [在 macOS 上用 ProxyBridge 为 Antigravity 配置按应用代理](/macos-proxybridge-antigravity/)。

```zsh
_cancel_terminal_proxy_check() {
  if [[ -n ${_terminal_proxy_fd-} ]]; then
    zle -F "$_terminal_proxy_fd"
    exec {_terminal_proxy_fd}<&-
    unset _terminal_proxy_fd
  fi
}

# 为 curl wget git 等设置代理
proxy () {
  _cancel_terminal_proxy_check
  export ALL_PROXY="socks5://127.0.0.1:7890"
  export all_proxy="socks5://127.0.0.1:7890"
  export https_proxy="http://127.0.0.1:7890"
  export http_proxy="http://127.0.0.1:7890"
  echo "✓ 代理已启用"
}

unproxy () {
  _cancel_terminal_proxy_check
  unset ALL_PROXY
  unset all_proxy
  unset https_proxy
  unset http_proxy
  echo "✓ 代理已关闭"
}

_finish_terminal_proxy_check() {
  local probe_status=''
  if [[ -z ${2-} || $2 == hup ]]; then
    IFS= read -r -u "$1" probe_status
  fi
  _cancel_terminal_proxy_check

  if [[ $probe_status == 0 ]]; then
    proxy >/dev/null
    return
  fi

  # 清除从父终端继承的这一组本地代理地址。
  local proxy_var
  for proxy_var in ALL_PROXY all_proxy https_proxy http_proxy; do
    case ${(P)proxy_var} in
      socks5://127.0.0.1:7890|http://127.0.0.1:7890) unset "$proxy_var" ;;
    esac
  done
  zle -I
  print -ru2 -- '本地代理不可用（127.0.0.1:7890），已跳过自动设置。'
}

# 在后台探测端口，由行编辑器收到结果后更新当前终端。
if [[ -t 0 && -o zle && -z ${_terminal_proxy_fd-} ]] &&
   exec {_terminal_proxy_fd}< <(
     /usr/bin/nc -z -G 1 127.0.0.1 7890 >/dev/null 2>&1
     print -r -- "$?"
   ); then
  zle -F "$_terminal_proxy_fd" _finish_terminal_proxy_check || _cancel_terminal_proxy_check
fi
```

## 为什么启动时无需等待

`exec {_terminal_proxy_fd}< <(...)` 将探测放进进程替换启动的子进程，并保留一个读取结果的文件描述符。macOS 的 `/usr/bin/nc -z -G 1` 尝试建立 TCP 连接，连接超时设为 1 秒。探测结果只表示该端口能否建立 TCP 连接。

zsh 的行编辑器通过 `zle -F` 监听这个描述符，收到结果后在当前 shell 中执行回调。回调读出结果，移除监听并关闭描述符。探测成功时调用 `proxy` 导出环境变量，供之后启动的命令使用。失败时清除指向同一个本地地址的继承变量，再通过 `zle -I` 暂时让出输入行，打印失败提示。 [Zsh Line Editor](https://zsh.sourceforge.io/Doc/Release/Zsh-Line-Editor.html)

## 验证和手动切换

先检查配置语法，再打开一个新的终端窗口。

```zsh
/bin/zsh -n ~/.zshrc
```

- 代理运行时，探测完成后执行 `print -r -- "${http_proxy-未设置}"`，应输出 `http://127.0.0.1:7890`。
- 代理未运行时，新窗口会提示「本地代理不可用（127.0.0.1:7890），已跳过自动设置。」
- 在独立交互式 zsh 中模拟探测 2 秒后失败，首个提示符约 0.04 秒出现，失败提示约 2.06 秒后出现。实际终端的启动耗时还取决于其他 zsh 初始化配置。

每次读取配置时只发起一次探测。探测完成前运行的命令使用当时已有的环境变量。如果稍后才启动代理软件，在当前窗口手动运行 `proxy`。需要关闭当前窗口的代理时运行 `unproxy`。这两个命令都会取消仍在等待的自动设置，防止后台结果覆盖手动选择。
