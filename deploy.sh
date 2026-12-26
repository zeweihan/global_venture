#!/bin/bash
# ============================================================
#  GlobalVenture 部署脚本
#  适用环境：已配置 globalventure systemd 服务的服务器，以 root 运行
#  用法：bash deploy.sh
# ============================================================

set -e -o pipefail
umask 022

# ---------- 配置区（按实际情况修改） ----------
APP_NAME="globalventure"
APP_DIR="/www/wwwroot/${APP_NAME}"
BRANCH="main"
DOMAIN="gventure.kingide.com"
API_PORT=3001             # 后端 API 端口（Nginx 反代到此端口）
# ------------------------------------------------

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

log()  { echo -e "${GREEN}[✓]${NC} $1"; }
warn() { echo -e "${YELLOW}[!]${NC} $1"; }
err()  { echo -e "${RED}[✗]${NC} $1"; exit 1; }

# ---------- 常规部署/更新 ----------
deploy() {
  log "========== 开始部署 ${APP_NAME} =========="

  [ "$(id -u)" = 0 ] || err "请以 root 运行部署脚本"
  [ -d "${APP_DIR}/.git" ] || err "仓库不存在: ${APP_DIR}；请先完成服务器配置"
  cd "${APP_DIR}"

  # 1) 本地改动先交由人工处理，不覆盖服务器上的 llm.js 或部署拦截
  local changes
  changes=$(git status --porcelain --untracked-files=all)
  if [ -n "$changes" ]; then
    warn "存在未提交改动，已停止部署，请先人工处理以下文件："
    printf '%s\n' "$changes"
    exit 1
  fi

  # 与 systemd 的 /usr/bin/node 保持一致，不加载 root 的 nvm
  [ -x /usr/bin/node ] || err "缺少服务使用的 /usr/bin/node"
  export PATH="/usr/bin:/bin:$PATH"
  [ -f .env ] || err ".env 不存在；请先配置，部署脚本不会创建或修改其内容"
  [ -x /opt/globalventure-pdf/chrome ] || err "缺少 /opt/globalventure-pdf/chrome，请先恢复 PDF 运行环境"
  systemctl cat "${APP_NAME}" >/dev/null

  log "拉取最新代码..."
  git fetch origin "${BRANCH}"
  git merge --ff-only "origin/${BRANCH}"

  # 2) 安装后端依赖；浏览器和字体由 /opt/globalventure-pdf 提供
  export PUPPETEER_SKIP_DOWNLOAD=true
  log "安装后端依赖..."
  npm ci --production=false 2>/dev/null || npm install

  # 3) 构建前端
  log "构建前端..."
  cd client
  npm ci 2>/dev/null || npm install
  npx vite build
  cd ..
  log "前端构建完成: client/dist/"

  # 4) 代码归 root 且服务账号只读；数据可写；.env 只调整属主和权限
  mkdir -p server/data/reports data/reports
  find . -path ./data -prune -o -path ./.env -prune -o -exec chown -h root:root {} +
  find . -path ./data -prune -o -path ./.env -prune -o \
    \( -type d -o -type f \) -exec chmod a+rX,go-w {} +
  chown -hR "${APP_NAME}:${APP_NAME}" data
  chmod 700 data
  chown "root:${APP_NAME}" .env
  chmod 640 .env

  # 5) 使用现有 systemd 服务和 PDF 配置重启后端
  log "重启后端服务..."
  systemctl restart "${APP_NAME}"

  # 6) 核对服务、后端健康检查和本机 Nginx 首页
  sleep 2
  systemctl is-active --quiet "${APP_NAME}" || err "systemd 服务未处于 active 状态"
  if curl -fsS --max-time 10 "http://127.0.0.1:${API_PORT}/api/health" | grep -q '"ok"'; then
    log "后端健康检查通过"
  else
    err "后端健康检查失败"
  fi
  local home_status
  home_status=$(curl -sS --max-time 10 --resolve "${DOMAIN}:443:127.0.0.1" \
    -o /dev/null -w '%{http_code}' "https://${DOMAIN}/") || err "首页请求失败"
  [ "$home_status" = 200 ] || err "首页检查失败"
  log "首页检查通过"

  log "========== 部署完成 =========="
  echo ""
  echo "  前端静态文件: ${APP_DIR}/client/dist/"
  echo "  后端 API:     http://127.0.0.1:${API_PORT}"
  echo "  服务状态:     systemctl status ${APP_NAME}"
  echo "  服务日志:     journalctl -u ${APP_NAME}"
  echo ""
}

# ---------- 入口 ----------
if [ "${1:-}" = "--first-run" ]; then
  err "此脚本只更新已配置的 systemd 服务，不再执行首次安装"
else
  deploy
fi
