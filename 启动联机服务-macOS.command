#!/bin/bash
# ============================================================
# 摸鱼勇者 · macOS 一键启动联机服务
# 双击本文件即可启动本地服务器并打开游戏页面
# ============================================================

set -u

cd "$(dirname "$0")" || {
  echo "[ERROR] 无法进入游戏目录。"
  read -r -p "按回车键关闭窗口..."
  exit 1
}

PORT="${PORT:-8787}"
export PORT
export NODE_ENV=production

# 在常见安装位置中寻找 Node.js 18+，兼容 Homebrew / nvm / fnm / Volta
pick_node() {
  local p major
  for p in "$@"; do
    [ -n "$p" ] && [ -x "$p" ] || continue
    major="$("$p" -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"
    case "$major" in
      ''|*[!0-9]*) major=0 ;;
    esac
    if [ "$major" -ge 18 ]; then
      printf '%s\n' "$p"
      return 0
    fi
  done
  return 1
}

shopt -s nullglob
NODE_CANDIDATES=(
  "$(command -v node 2>/dev/null || true)"
  "/opt/homebrew/bin/node"
  "/usr/local/bin/node"
  "/usr/local/opt/node/bin/node"
  "/opt/local/bin/node"
  "$HOME/.volta/bin/node"
  "$HOME/n/bin/node"
  "$HOME"/.nvm/versions/node/*/bin/node
  "$HOME"/.fnm/node-versions/*/installation/bin/node
  "$HOME"/.local/share/fnm/node-versions/*/installation/bin/node
)
shopt -u nullglob

NODE_BIN="$(pick_node "${NODE_CANDIDATES[@]}" || true)"

# Homebrew 安装了但未链接的情况
if [ -z "$NODE_BIN" ] && command -v brew >/dev/null 2>&1; then
  BREW_NODE="$(brew --prefix node 2>/dev/null)/bin/node"
  NODE_BIN="$(pick_node "$BREW_NODE" || true)"
fi

echo ""
echo "=========================================="
echo "  摸鱼勇者 · 联机服务（macOS）"
echo "=========================================="

if [ -z "$NODE_BIN" ]; then
  echo "  [错误] 没有找到 Node.js 18 或更高版本。"
  echo ""
  echo "  请先安装 Node.js："
  echo "    1. 打开 https://nodejs.org/zh-cn 下载 LTS 版本"
  echo "    2. 或者已安装 Homebrew 时运行：brew install node"
  echo ""
  echo "  安装完成后，重新双击本文件即可。"
  echo "=========================================="
  if [ "${MOYU_NO_BROWSER:-0}" != "1" ] && command -v open >/dev/null 2>&1; then
    open "https://nodejs.org/zh-cn" >/dev/null 2>&1 || true
  fi
  echo ""
  read -r -p "按回车键关闭窗口..."
  exit 1
fi

NODE_VERSION="$("$NODE_BIN" -p 'process.version' 2>/dev/null || echo 'unknown')"
echo "  Node : $NODE_BIN ($NODE_VERSION)"
echo "  端口 : $PORT"
echo "  目录 : $(pwd)"
echo ""
echo "  请保持此窗口开启；关闭窗口即停止服务。"
echo "  停止服务：按 Control + C"
echo "  局域网同事：使用下方 server.js 输出的局域网地址"
echo "=========================================="
echo ""

# 等服务真正启动后再打开浏览器；测试时可设 MOYU_NO_BROWSER=1
(
  for _ in $(seq 1 50); do
    if command -v curl >/dev/null 2>&1; then
      if curl -fsS "http://127.0.0.1:${PORT}/" >/dev/null 2>&1; then
        break
      fi
    else
      sleep 0.3
    fi
    sleep 0.2
  done
  if [ "${MOYU_NO_BROWSER:-0}" != "1" ] && command -v open >/dev/null 2>&1; then
    open "http://localhost:${PORT}/" >/dev/null 2>&1 || true
  fi
) &
BROWSER_PID=$!

"$NODE_BIN" server.js
STATUS=$?

kill "$BROWSER_PID" >/dev/null 2>&1 || true

echo ""
if [ "$STATUS" -eq 0 ]; then
  echo "[INFO] 服务已正常停止。"
else
  echo "[ERROR] 服务异常退出，退出码：$STATUS"
  echo "        如果提示端口被占用，可先关闭旧的服务器窗口，"
  echo "        或在终端运行：PORT=8788 ./启动联机服务-macOS.command"
fi
echo ""
read -r -p "按回车键关闭窗口..."
