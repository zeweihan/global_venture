# GlobalVenture 部署指南
# 阿里云轻量服务器 + 宝塔面板

---

## 架构概览

```
用户浏览器
    ↓
Nginx (宝塔面板管理)
    ├── 静态文件 → /www/wwwroot/globalventure/client/dist/
    └── /api/*   → 反向代理 → Node.js :3001 (PM2 管理)
                                  ↓
                              SQLite 数据库
                              Puppeteer → PDF
```

---

## 第一步：准备阿里云服务器

### 1.1 购买轻量服务器

- 推荐配置：2核4G 以上（Puppeteer/Chromium 需要至少 1G 内存）
- 系统：Ubuntu 22.04 或 CentOS 7/8
- 带宽：3Mbps 以上

### 1.2 安装宝塔面板

SSH 登录服务器后，执行：

```bash
# Ubuntu/Debian
wget -O install.sh https://download.bt.cn/install/install-ubuntu_6.0.sh && sudo bash install.sh ed8484bec

# CentOS
yum install -y wget && wget -O install.sh https://download.bt.cn/install/install_6.0.sh && sh install.sh ed8484bec
```

安装完成后记下面板地址、用户名、密码。

### 1.3 宝塔面板初始化

登录宝塔面板，安装以下软件：

- **Nginx**（必选，推荐 1.24+）
- **PM2管理器**（可选，也可以命令行装）

> 不需要安装 MySQL/PHP/Apache。

### 1.4 开放端口

在阿里云控制台 → 安全组，开放以下端口：

| 端口 | 用途 |
|------|------|
| 80   | HTTP |
| 443  | HTTPS（如需 SSL） |
| 宝塔端口 | 面板访问（安装时提示的端口） |

---

## 第二步：配置 GitHub Deploy Key

Deploy Key 是一种只读 SSH 密钥，允许服务器从 GitHub 拉取代码，但无法推送。比个人 Access Token 更安全。

### 2.1 在服务器上生成密钥

```bash
# SSH 登录服务器
ssh root@你的服务器IP

# 生成 ED25519 密钥（无密码）
ssh-keygen -t ed25519 -f ~/.ssh/deploy_key -N "" -C "deploy@globalventure"

# 查看公钥（复制输出内容）
cat ~/.ssh/deploy_key.pub
```

输出类似：
```
ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIHxxxxxxx deploy@globalventure
```

### 2.2 在 GitHub 添加 Deploy Key

1. 打开你的 GitHub 仓库页面
2. 点击 **Settings**（仓库设置，不是账号设置）
3. 左侧菜单找到 **Deploy keys**
4. 点击 **Add deploy key**
5. 填写：
   - **Title**: `Aliyun Server`
   - **Key**: 粘贴上一步复制的公钥
   - **Allow write access**: 不勾选（只需要读取权限）
6. 点击 **Add key**

### 2.3 配置 SSH 使用 Deploy Key

```bash
# 创建/编辑 SSH 配置
cat >> ~/.ssh/config << 'EOF'

Host github.com
  HostName github.com
  User git
  IdentityFile ~/.ssh/deploy_key
  IdentitiesOnly yes
  StrictHostKeyChecking no
EOF

chmod 600 ~/.ssh/config
```

### 2.4 测试连接

```bash
ssh -T git@github.com
```

看到 `Hi YOUR_ORG/globalventure! You've successfully authenticated` 即为成功。

---

## 第三步：首次部署

### 3.1 安装系统依赖

将 `deploy.sh` 上传到服务器（或先手动 clone 仓库），然后执行：

```bash
# 上传 deploy.sh 到服务器（方法一：scp）
scp deploy.sh root@你的服务器IP:/root/

# 登录服务器
ssh root@你的服务器IP

# 执行首次安装
bash /root/deploy.sh --first-run
```

这会自动安装：
- Node.js 20（通过 nvm）
- PM2 进程管理器
- Chromium 系统依赖（用于 PDF 生成）
- 生成 Deploy Key（如果之前没生成过）

### 3.2 安装楷体字体（PDF 报告必需）

PDF 报告使用楷体(KaiTi)排版，Linux 默认不带此字体。

```bash
# 在你的 Windows/Mac 电脑上找到 simkai.ttf
# Windows 路径: C:\Windows\Fonts\simkai.ttf
# 也可以从网上下载开源楷体

# 上传到服务器
scp simkai.ttf root@你的服务器IP:/usr/share/fonts/chinese/

# 在服务器上刷新字体缓存
ssh root@你的服务器IP
sudo mkdir -p /usr/share/fonts/chinese
sudo fc-cache -fv

# 验证
fc-list :lang=zh | grep -i kai
```

### 3.3 修改 deploy.sh 配置

编辑 deploy.sh 顶部的配置区：

```bash
vi /root/deploy.sh
```

需要修改的变量：

```bash
REPO_URL="git@github.com:你的用户名/globalventure.git"  # GitHub 仓库地址
BRANCH="main"                                            # 分支名
DOMAIN="your-domain.com"                                 # 你的域名
API_PORT=3001                                            # 后端端口
```

### 3.4 执行部署

```bash
bash /root/deploy.sh
```

脚本会自动：
1. 从 GitHub 克隆代码到 `/www/wwwroot/globalventure/`
2. 从 `.env.example` 创建 `.env`
3. 安装后端依赖
4. 构建前端
5. 用 PM2 启动后端

### 3.5 配置 .env

```bash
vi /www/wwwroot/globalventure/.env
```

必须配置的项：

```env
PORT=3001
JWT_SECRET=一个随机长字符串_至少32位

# 至少配置一个 LLM API Key
OPENROUTER_API_KEY=sk-or-xxxxx

# 默认管理员
DEFAULT_ADMIN_EMAIL=admin@yourcompany.com
DEFAULT_ADMIN_PASSWORD=一个安全的密码
DEFAULT_ADMIN_NAME=管理员姓名
```

生成随机 JWT_SECRET：

```bash
openssl rand -hex 32
```

配置完成后重启后端：

```bash
pm2 restart globalventure-api
```

---

## 第四步：配置宝塔面板 Nginx

### 4.1 添加站点

1. 登录宝塔面板
2. 左侧 → **网站** → **添加站点**
3. 填写：
   - **域名**: `your-domain.com`
   - **根目录**: `/www/wwwroot/globalventure/client/dist`
   - **PHP版本**: 纯静态
   - **数据库**: 不创建
4. 点击 **提交**

### 4.2 修改 Nginx 配置

1. 点击刚创建的站点名
2. 点击 **配置文件**（或 **设置** → **配置文件**）
3. 将内容替换为项目中 `nginx.conf` 的内容
4. 修改 `server_name` 为你的域名
5. 确认 `proxy_pass` 端口与 `.env` 中的 `PORT` 一致
6. 点击 **保存**

### 4.3 配置 SSL（推荐）

1. 点击站点 → **SSL**
2. 选择 **Let's Encrypt**
3. 勾选你的域名
4. 点击 **申请**
5. 申请成功后开启 **强制HTTPS**

然后取消 nginx.conf 中 SSL 相关行的注释，更新证书路径。

### 4.4 测试

```bash
# 测试后端
curl http://127.0.0.1:3001/api/health

# 测试 Nginx 代理
curl http://your-domain.com/api/health

# 测试前端
curl -I http://your-domain.com/
```

---

## 第五步：后续更新

每次代码更新后，只需在服务器执行：

```bash
bash /root/deploy.sh
```

脚本会自动拉取最新代码、重新构建前端、重启后端。

如果只更新了后端代码（不涉及前端），可以手动操作：

```bash
cd /www/wwwroot/globalventure
git pull origin main
npm install
pm2 restart globalventure-api
```

---

## 常用运维命令

```bash
# 查看后端状态
pm2 status

# 查看后端日志（实时）
pm2 logs globalventure-api

# 查看后端日志（最近 100 行）
pm2 logs globalventure-api --lines 100

# 重启后端
pm2 restart globalventure-api

# 停止后端
pm2 stop globalventure-api

# 查看 Nginx 状态
nginx -t          # 测试配置
nginx -s reload   # 重载配置

# 查看数据库
ls -la /www/wwwroot/globalventure/data/

# 备份数据库
cp /www/wwwroot/globalventure/data/database.sqlite /root/backup/db_$(date +%Y%m%d).sqlite

# 查看 PDF 报告文件
ls -la /www/wwwroot/globalventure/data/reports/

# 查看磁盘空间
df -h

# 查看内存使用
free -h
```

---

## 故障排查

| 症状 | 可能原因 | 解决方法 |
|------|---------|---------|
| 502 Bad Gateway | 后端未启动 | `pm2 status` 检查，`pm2 logs` 看报错 |
| 前端白屏 | 根目录配置错误 | 确认 Nginx root 指向 `client/dist` |
| API 404 | Nginx 未配置反代 | 检查 `location /api/` 配置 |
| PDF 生成失败 | Chromium 依赖缺失 | 重跑 `deploy.sh --first-run` |
| PDF 中文乱码 | 缺少楷体字体 | 安装 simkai.ttf，详见 3.2 |
| 注册/登录失败 | JWT_SECRET 未配置 | 编辑 .env，设置 JWT_SECRET |
| LLM 报错 | API Key 未配置 | 编辑 .env，填写至少一个 API Key |
| 无法 git pull | Deploy Key 未配置 | 重新走第二步 |
| 端口冲突 | 3001 被占用 | `lsof -i :3001`，改用其他端口 |

---

## 安全建议

1. **修改默认密码**：部署后立即修改默认管理员密码
2. **限制宝塔端口**：安全组中仅允许你的 IP 访问宝塔端口
3. **启用 HTTPS**：使用 Let's Encrypt 免费 SSL
4. **定期备份**：设置宝塔计划任务，每天备份数据库
5. **JWT_SECRET**：使用随机生成的长字符串，不要使用简单密码
6. **API Key 保护**：.env 文件权限设为 600，不要提交到 Git

```bash
chmod 600 /www/wwwroot/globalventure/.env
```
