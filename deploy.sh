#!/bin/bash
# ============================================================
#  GlobalVenture 一键部署脚本
#  适用环境：阿里云轻量服务器 + 宝塔面板 + CentOS/Ubuntu
#  用法：bash deploy.sh [--first-run]
#        --first-run  首次部署（安装依赖、配置环境）
# ============================================================

set -e

# ---------- 配置区（按实际情况修改） ----------
APP_NAME="globalventure"
APP_DIR="/www/wwwroot/${APP_NAME}"
REPO_URL="git@github.com:YOUR_ORG/globalventure.git"  # ← 改成你的仓库地址
BRANCH="main"
NODE_VERSION="20"
PM2_APP_NAME="globalventure-api"
DOMAIN="your-domain.com"  # ← 改成你的域名
API_PORT=3001             # 后端 API 端口（Nginx 反代到此端口）
# ------------------------------------------------

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

log()  { echo -e "${GREEN}[✓]${NC} $1"; }
warn() { echo -e "${YELLOW}[!]${NC} $1"; }
err()  { echo -e "${RED}[✗]${NC} $1"; exit 1; }

# ---------- 首次部署：安装系统依赖 ----------
first_run() {
  log "========== 首次部署：安装系统依赖 =========="

  # 检测系统
  if command -v apt-get &>/dev/null; then
    PKG="apt-get"
    log "检测到 Debian/Ubuntu 系统"
  elif command -v yum &>/dev/null; then
    PKG="yum"
    log "检测到 CentOS/RHEL 系统"
  else
    err "未检测到支持的包管理器"
  fi

  # 1) 安装 Node.js（通过 nvm）
  if ! command -v node &>/dev/null; then
    log "安装 Node.js v${NODE_VERSION}..."
    curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
    export NVM_DIR="$HOME/.nvm"
    [ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
    nvm install ${NODE_VERSION}
    nvm alias default ${NODE_VERSION}
    nvm use default
  fi
  log "Node.js 版本: $(node -v)"
  log "npm 版本: $(npm -v)"

  # 2) 安装 PM2
  if ! command -v pm2 &>/dev/null; then
    log "安装 PM2..."
    npm install -g pm2
    pm2 startup
  fi
  log "PM2 版本: $(pm2 -v)"

  # 3) 安装 Puppeteer 系统依赖（用于 PDF 生成）
  log "安装 Chromium 系统依赖..."
  if [ "$PKG" = "apt-get" ]; then
    sudo apt-get update -y
    sudo apt-get install -y \
      ca-certificates fonts-liberation libasound2 libatk-bridge2.0-0 \
      libatk1.0-0 libcups2 libdbus-1-3 libdrm2 libgbm1 libgtk-3-0 \
      libnspr4 libnss3 libx11-xcb1 libxcomposite1 libxdamage1 \
      libxrandr2 xdg-utils wget libxshmfence1 libglu1-mesa \
      fonts-wqy-zenhei fonts-wqy-microhei
  else
    sudo yum install -y \
      alsa-lib atk at-spi2-atk cups-libs libdrm libgbm libgtk-3 \
      libXcomposite libXdamage libXrandr libxshmfence mesa-libgbm \
      nspr nss pango xdg-utils wget \
      wqy-zenhei-fonts wqy-microhei-fonts
  fi

  # 4) 安装楷体字体（PDF 报告需要）
  log "安装楷体字体..."
  sudo mkdir -p /usr/share/fonts/chinese
  if [ ! -f /usr/share/fonts/chinese/simkai.ttf ]; then
    warn "请手动上传 simkai.ttf (楷体) 到 /usr/share/fonts/chinese/"
    warn "可从 Windows 系统 C:\\Windows\\Fonts\\simkai.ttf 复制"
    warn "上传后执行: sudo fc-cache -fv"
  else
    sudo fc-cache -fv
  fi

  # 5) 生成 Deploy Key（如果不存在）
  if [ ! -f ~/.ssh/deploy_key ]; then
    log "生成 GitHub Deploy Key..."
    ssh-keygen -t ed25519 -f ~/.ssh/deploy_key -N "" -C "deploy@${DOMAIN}"
    echo ""
    echo "=========================================="
    echo "  请将以下公钥添加到 GitHub 仓库的 Deploy Keys："
    echo "  仓库 → Settings → Deploy keys → Add deploy key"
    echo "=========================================="
    echo ""
    cat ~/.ssh/deploy_key.pub
    echo ""
    echo "=========================================="
    warn "添加完成后，重新运行此脚本（不带 --first-run）"
  fi

  # 配置 SSH 使用 Deploy Key
  if ! grep -q "deploy_key" ~/.ssh/config 2>/dev/null; then
    cat >> ~/.ssh/config << 'SSHEOF'

Host github.com
  HostName github.com
  User git
  IdentityFile ~/.ssh/deploy_key
  IdentitiesOnly yes
  StrictHostKeyChecking no
SSHEOF
    chmod 600 ~/.ssh/config
    log "SSH 配置已写入 ~/.ssh/config"
  fi

  log "========== 首次部署完成 =========="
  log "下一步：将公钥添加到 GitHub，然后运行 bash deploy.sh"
}

# ---------- 常规部署/更新 ----------
deploy() {
  log "========== 开始部署 ${APP_NAME} =========="

  # 加载 nvm
  export NVM_DIR="$HOME/.nvm"
  [ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"

  # 1) 拉取代码
  if [ ! -d "${APP_DIR}/.git" ]; then
    log "首次克隆仓库..."
    mkdir -p "$(dirname ${APP_DIR})"
    git clone -b ${BRANCH} ${REPO_URL} ${APP_DIR}
  else
    log "拉取最新代码..."
    cd ${APP_DIR}
    git fetch origin ${BRANCH}
    git reset --hard origin/${BRANCH}
  fi
  cd ${APP_DIR}

  # 2) 配置 .env（首次时从 .env.example 复制）
  if [ ! -f .env ]; then
    if [ -f .env.example ]; then
      cp .env.example .env
      warn ".env 文件已从 .env.example 创建，请编辑配置:"
      warn "  vi ${APP_DIR}/.env"
      warn "  必须配置: JWT_SECRET, 至少一个 LLM API Key, 管理员账号"
    else
      err ".env.example 不存在"
    fi
  fi

  # 确保 .env 中 PORT 与脚本配置一致
  if grep -q "^PORT=" .env; then
    sed -i "s/^PORT=.*/PORT=${API_PORT}/" .env
  else
    echo "PORT=${API_PORT}" >> .env
  fi

  # 3) 安装后端依赖
  log "安装后端依赖..."
  npm ci --production=false 2>/dev/null || npm install

  # 4) 构建前端
  log "构建前端..."
  cd client
  npm ci 2>/dev/null || npm install
  npx vite build
  cd ..
  log "前端构建完成: client/dist/"

  # 5) 用 PM2 启动/重启后端
  log "启动后端服务..."
  if pm2 describe ${PM2_APP_NAME} &>/dev/null; then
    pm2 restart ${PM2_APP_NAME}
    log "PM2 进程已重启"
  else
    pm2 start server/index.js \
      --name ${PM2_APP_NAME} \
      --node-args="--env-file=.env" \
      --cwd ${APP_DIR} \
      --max-memory-restart 512M \
      --time
    log "PM2 进程已创建"
  fi
  pm2 save

  # 6) 验证
  sleep 2
  if curl -s "http://127.0.0.1:${API_PORT}/api/health" | grep -q '"ok"'; then
    log "后端健康检查通过"
  else
    warn "后端可能还在启动中，请稍后检查: curl http://127.0.0.1:${API_PORT}/api/health"
  fi

  log "========== 部署完成 =========="
  echo ""
  echo "  前端静态文件: ${APP_DIR}/client/dist/"
  echo "  后端 API:     http://127.0.0.1:${API_PORT}"
  echo "  PM2 状态:     pm2 status"
  echo "  PM2 日志:     pm2 logs ${PM2_APP_NAME}"
  echo ""
  echo "  请确保宝塔面板 Nginx 已配置反向代理（参见 nginx.conf）"
  echo ""
}

# ---------- 入口 ----------
if [ "$1" = "--first-run" ]; then
  first_run
else
  deploy
fi
