# GlobalVenture 部署指南
# 阿里云轻量服务器 + 宝塔面板

---

## 架构概览

```
用户浏览器
    ↓
Nginx (宝塔面板管理)
    ├── 静态文件 → /www/wwwroot/globalventure/client/dist/
    └── /api/*   → 反向代理 → Node.js :3001 (systemd 管理)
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
- 后端由系统自带的 **systemd** 管理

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

### 3.1 手工准备运行环境

`deploy.sh` 只更新已经配置好的服务器，不负责首次安装。新服务器需先手工完成以下准备：

- 安装系统 Node.js 和 npm，确保服务使用的 Node.js 位于 `/usr/bin/node`，不要使用 root 的 nvm。
- 创建专用系统账号及同名组 `globalventure`，禁止交互登录。
- 将仓库克隆到 `/www/wwwroot/globalventure`，代码归 `root:root`，服务账号仅可读取和执行；将 `deploy.sh` 复制到 `/root/deploy.sh`，供配置及执行。
- 创建 `data/reports` 和 `server/data/reports`；`data` 及其内容归 `globalventure:globalventure`，`data` 目录权限为 `700`。`server/data/reports` 归 root，服务账号只需读取和进入。
- 按 3.2 准备 PDF 运行环境，按 3.4 创建 systemd 服务，按 3.5 手工配置 `.env`。

### 3.2 准备 PDF 浏览器和字体

手工在 `/opt/globalventure-pdf` 中准备与项目 Puppeteer 版本兼容的 Chromium、所需共享库和中文字体，并提供可执行的浏览器启动入口 `/opt/globalventure-pdf/chrome`。目录和文件归 root，`globalventure` 账号可以读取和执行，不能写入；启动入口需正确加载该目录中的库和字体。

systemd 服务通过 `PUPPETEER_EXECUTABLE_PATH` 使用此入口（见 3.4）。部署脚本会跳过 Puppeteer 的浏览器下载，不会安装或修复这个目录；首次准备后应以服务账号实际验证中文 PDF 生成。

### 3.3 修改 deploy.sh 配置

编辑 deploy.sh 顶部的配置区：

```bash
vi /root/deploy.sh
```

按实际情况核对以下变量，`API_PORT` 必须与 `.env` 中的 `PORT` 一致，`DOMAIN` 必须与 Nginx 的 HTTPS 域名一致：

```bash
BRANCH="main"                # 分支名
DOMAIN="your-domain.com"     # 你的域名
API_PORT=3001                # 后端端口
```

### 3.4 创建 systemd 服务并执行部署

手工创建 `/etc/systemd/system/globalventure.service`，最短配置示例如下：

```ini
[Unit]
Description=GlobalVenture API
After=network.target

[Service]
User=globalventure
Group=globalventure
WorkingDirectory=/www/wwwroot/globalventure
ExecStart=/usr/bin/node /www/wwwroot/globalventure/server/index.js
Environment=PUPPETEER_EXECUTABLE_PATH=/opt/globalventure-pdf/chrome
Restart=always
UMask=0077
NoNewPrivileges=yes
ProtectSystem=strict
ReadWritePaths=/www/wwwroot/globalventure/data
MemoryMax=2G

[Install]
WantedBy=multi-user.target
```

先完成 3.5 的 `.env` 配置和第四步的 Nginx、HTTPS 配置，再以 root 执行（部署脚本会检查 HTTPS 首页）：

```bash
systemctl daemon-reload
systemctl enable globalventure
bash /root/deploy.sh
```

脚本会自动：
1. 检查未提交改动；有改动就列出文件并停止，由人工先处理
2. 拉取代码并仅作快进更新
3. 安装后端依赖、构建前端
4. 设置代码、数据和 `.env` 的属主及权限，不改 `.env` 内容
5. 重启 `globalventure` 服务，检查服务状态、后端健康接口和首页

### 3.5 配置 .env

首次部署前手工创建并填写 `.env`；后续部署不会创建或修改其内容。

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

配置完成后设置属主和权限：

```bash
chown root:globalventure /www/wwwroot/globalventure/.env
chmod 640 /www/wwwroot/globalventure/.env
```

首次部署继续执行 3.4；已部署的服务修改配置后，用以下命令重启：

```bash
systemctl restart globalventure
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

脚本会检查本地改动、拉取最新代码、重新构建前端、重启 systemd 服务，并核对服务状态、后端健康接口和首页。只更新后端时也使用同一部署流程。

如果存在未提交改动（包括暂存、未暂存及未忽略的未跟踪文件），脚本会列出文件并停止。先人工检查、保全并处理这些改动，确认工作区干净后再运行；不要用 `git reset --hard` 或 `git clean` 清除现场。

脚本没有失败自动退回功能，失败后需人工检查和处理。

---

## 常用运维命令

```bash
# 查看后端状态
systemctl status globalventure

# 查看后端日志（实时）
journalctl -u globalventure -f

# 查看后端日志（最近 100 行）
journalctl -u globalventure -n 100 --no-pager

# 重启后端
systemctl restart globalventure

# 停止后端
systemctl stop globalventure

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
| 502 Bad Gateway | 后端未启动 | `systemctl status globalventure` 检查，`journalctl -u globalventure` 看报错 |
| 前端白屏 | 根目录配置错误 | 确认 Nginx root 指向 `client/dist` |
| API 404 | Nginx 未配置反代 | 检查 `location /api/` 配置 |
| PDF 生成失败 | 浏览器入口、依赖或服务配置有误 | 检查 `/opt/globalventure-pdf/chrome`、所需库及服务的 `PUPPETEER_EXECUTABLE_PATH`，用 `journalctl -u globalventure` 查看报错 |
| PDF 中文乱码 | 中文字体缺失或未被加载 | 检查 `/opt/globalventure-pdf` 中的字体及加载配置，详见 3.2 |
| 注册/登录失败 | JWT_SECRET 未配置 | 编辑 .env，设置 JWT_SECRET |
| LLM 报错 | API Key 未配置 | 编辑 .env，填写至少一个 API Key |
| 拉取代码失败 | Deploy Key 未配置 | 重新走第二步 |
| 端口冲突 | 3001 被占用 | `lsof -i :3001`，改用其他端口 |

---

## 安全建议

1. **修改默认密码**：部署后立即修改默认管理员密码
2. **限制宝塔端口**：安全组中仅允许你的 IP 访问宝塔端口
3. **启用 HTTPS**：使用 Let's Encrypt 免费 SSL
4. **定期备份**：设置宝塔计划任务，每天备份数据库
5. **JWT_SECRET**：使用随机生成的长字符串，不要使用简单密码
6. **API Key 保护**：`.env` 归 `root:globalventure`，权限设为 `640`，不要提交到 Git
7. **代码与数据权限**：代码归 root，服务账号不可写；`data` 及其内容归 `globalventure:globalventure`，`data` 目录权限为 `700`

```bash
chown root:globalventure /www/wwwroot/globalventure/.env
chmod 640 /www/wwwroot/globalventure/.env
chown -hR globalventure:globalventure /www/wwwroot/globalventure/data
chmod 700 /www/wwwroot/globalventure/data
```
