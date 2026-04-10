# 社群汇小程序 - 完整部署指南

## 📋 目录

1. [前期准备](#前期准备)
2. [服务器配置](#服务器配置)
3. [数据库配置](#数据库配置)
4. [后端部署](#后端部署)
5. [小程序配置](#小程序配置)
6. [微信广告接入](#微信广告接入)
7. [上线流程](#上线流程)
8. [运维指南](#运维指南)

---

## 前期准备

### 1. 购买阿里云服务器

推荐配置（最低）：
- CPU: 2核
- 内存: 4GB
- 硬盘: 40GB
- 带宽: 3Mbps
- 系统: Ubuntu 22.04 或 CentOS 7+

### 2. 购买域名

- 在阿里云、腾讯云等平台购买域名
- 完成实名认证和ICP备案（约7-15天）

### 3. 注册微信小程序

- 访问 https://mp.weixin.qq.com
- 注册小程序账号
- 完成小程序认证（企业认证300元/年）

### 4. 准备材料

- [ ] 已备案的域名
- [ ] SSL证书（免费或付费）
- [ ] 微信小程序AppID和AppSecret
- [ ] 服务器IP地址和登录密码

---

## 服务器配置

### 1. 连接服务器

```bash
# 使用SSH连接服务器
ssh root@your-server-ip
```

### 2. 安装Node.js

```bash
# Ubuntu/Debian
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# CentOS/RHEL
curl -fsSL https://rpm.nodesource.com/setup_18.x | sudo bash -
sudo yum install -y nodejs

# 验证安装
node -v
npm -v
```

### 3. 安装MySQL

```bash
# Ubuntu/Debian
sudo apt update
sudo apt install mysql-server -y

# CentOS/RHEL
sudo yum install mysql-server -y

# 启动MySQL
sudo systemctl start mysql
sudo systemctl enable mysql

# 安全配置
sudo mysql_secure_installation

# 登录MySQL
sudo mysql -u root -p
```

### 4. 安装Nginx

```bash
# Ubuntu/Debian
sudo apt install nginx -y

# CentOS/RHEL
sudo yum install nginx -y

# 启动Nginx
sudo systemctl start nginx
sudo systemctl enable nginx

# 验证
curl http://localhost
```

### 5. 安装PM2

```bash
sudo npm install -g pm2
```

---

## 数据库配置

### 1. 创建数据库

```bash
# 登录MySQL
mysql -u root -p
```

```sql
-- 创建数据库
CREATE DATABASE community_db 
CHARACTER SET utf8mb4 
COLLATE utf8mb4_unicode_ci;

-- 创建用户
CREATE USER 'community'@'localhost' IDENTIFIED BY 'YourStrongPassword123!';

-- 授权
GRANT ALL PRIVILEGES ON community_db.* TO 'community'@'localhost';
FLUSH PRIVILEGES;

-- 退出
EXIT;
```

### 2. 配置远程访问（可选）

```bash
# 编辑MySQL配置
sudo nano /etc/mysql/mysql.conf.d/mysqld.cnf

# 注释掉或修改bind-address
# bind-address = 127.0.0.1
# 改为：
# bind-address = 0.0.0.0

# 重启MySQL
sudo systemctl restart mysql
```

---

## 后端部署

### 1. 上传代码到服务器

**方法1：使用Git**

```bash
# 在服务器上
cd /var/www
git clone https://github.com/your-repo/community-miniapp-backend.git
cd community-miniapp-backend
```

**方法2：使用SCP上传**

```bash
# 在本地电脑上
scp -r /workspace/backend root@your-server-ip:/var/www/community-backend
```

### 2. 安装依赖

```bash
cd /var/www/community-backend
npm install --production
```

### 3. 配置环境变量

```bash
# 复制环境变量模板
cp .env.example .env

# 编辑配置
nano .env
```

修改以下配置：

```env
# 应用配置
NODE_ENV=production
PORT=3000

# 数据库配置
DB_HOST=localhost
DB_PORT=3306
DB_NAME=community_db
DB_USER=community
DB_PASSWORD=YourStrongPassword123!

# JWT配置（生成一个随机字符串）
JWT_SECRET=your_random_jwt_secret_key_change_this_abc123xyz

# 微信小程序配置
WX_APP_ID=wx1234567890abcdef
WX_APP_SECRET=your_wechat_app_secret_here

# 管理员配置（请修改默认密码）
ADMIN_USERNAME=admin
ADMIN_PASSWORD=ChangeThisPassword123!
ADMIN_EMAIL=admin@yourdomain.com
```

### 4. 运行数据库迁移

```bash
# 创建数据表
node src/db/migrate.js

# 导入测试数据（可选）
node src/db/seed.js
```

### 5. 启动服务

```bash
# 使用PM2启动
pm2 start src/app.js --name "community-backend"

# 保存PM2配置
pm2 save

# 设置开机自启
pm2 startup
```

### 6. 配置Nginx反向代理

```bash
# 创建Nginx配置
sudo nano /etc/nginx/sites-available/community
```

添加以下内容：

```nginx
server {
    listen 80;
    server_name your-domain.com www.your-domain.com;

    # 重定向到HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name your-domain.com www.your-domain.com;

    # SSL证书配置
    ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;
    
    # SSL安全配置
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;

    # 日志
    access_log /var/log/nginx/community.access.log;
    error_log /var/log/nginx/community.error.log;

    # 反向代理到Node.js应用
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        
        # 超时设置
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    # 静态文件（上传的图片等）
    location /uploads/ {
        alias /var/www/community-backend/uploads/;
        expires 30d;
        add_header Cache-Control "public, immutable";
    }
}
```

```bash
# 启用配置
sudo ln -s /etc/nginx/sites-available/community /etc/nginx/sites-enabled/

# 测试配置
sudo nginx -t

# 重启Nginx
sudo systemctl restart nginx
```

### 7. 配置HTTPS证书

**方法1：使用Let's Encrypt免费证书**

```bash
# 安装Certbot
sudo apt install certbot python3-certbot-nginx -y

# 申请证书
sudo certbot --nginx -d your-domain.com -d www.your-domain.com

# 自动续期
sudo certbot renew --dry-run
```

**方法2：使用阿里云/腾讯云付费证书**

1. 在云服务商购买SSL证书
2. 下载Nginx版本的证书
3. 上传到服务器：`/etc/nginx/ssl/`
4. 修改Nginx配置中的证书路径

---

## 小程序配置

### 1. 配置服务器域名

1. 登录微信公众平台：https://mp.weixin.qq.com
2. 进入"开发" -> "开发管理" -> "开发设置"
3. 配置服务器域名：
   - request合法域名：`https://your-domain.com`
   - uploadFile合法域名：`https://your-domain.com`
   - downloadFile合法域名：`https://your-domain.com`

### 2. 修改小程序配置

编辑 `/workspace/wechat-miniprogram/utils/config.js`：

```javascript
// 生产环境配置
const config = {
  apiBaseUrl: 'https://your-domain.com/api',
  // ... 其他配置
};

module.exports = config;
```

### 3. 上传小程序代码

1. 下载微信开发者工具：https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html
2. 打开项目：选择 `/workspace/wechat-miniprogram` 目录
3. 填写AppID（在 project.config.json 中）
4. 点击"上传" -> 填写版本号和说明

### 4. 提交审核

1. 登录微信公众平台
2. 进入"版本管理" -> "开发版本"
3. 点击"提交审核"
4. 填写审核信息：
   - 服务类目：社交 -> 社区/论坛
   - 功能页面：首页、分类页、群详情页
   - 测试账号：（如需要）

---

## 微信广告接入

### 1. 申请流量主

条件：小程序累计独立访客（UV）不低于1000

1. 登录微信公众平台
2. 进入"推广" -> "流量主"
3. 开通流量主

### 2. 创建广告位

1. 进入"流量主" -> "广告位管理"
2. 创建激励视频广告位
3. 获取广告位ID（adUnitId）

### 3. 更新小程序配置

在 `app.js` 中设置广告位ID：

```javascript
globalData: {
  adUnitId: 'adunit-xxxxxxxxxx' // 你的广告位ID
}
```

### 4. 广告合规要求

- 广告不能遮挡主要内容
- 用户必须能主动关闭广告
- 激励广告必须给予用户承诺的奖励
- 广告内容必须符合微信广告规范

---

## 上线流程

### 1. 上线前检查清单

- [ ] 服务器已部署并正常运行
- [ ] HTTPS证书已配置
- [ ] 数据库已迁移并备份
- [ ] 环境变量已正确配置
- [ ] 管理员密码已修改
- [ ] 小程序服务器域名已配置
- [ ] 隐私政策已添加
- [ ] 用户协议已添加

### 2. 测试接口

```bash
# 测试健康检查
curl https://your-domain.com/health

# 测试API接口
curl https://your-domain.com/api/categories
curl https://your-domain.com/api/groups
```

### 3. 提交审核

- 确保小程序功能完整
- 准备好功能截图
- 填写详细的功能说明
- 提供测试账号（如需要）

### 4. 发布上线

审核通过后：
1. 点击"全量发布"或"分阶段发布"
2. 监控错误日志
3. 关注用户反馈

---

## 运维指南

### 1. 日常运维命令

```bash
# 查看服务状态
pm2 status

# 查看实时日志
pm2 logs community-backend

# 重启服务
pm2 restart community-backend

# 停止服务
pm2 stop community-backend

# 查看Nginx日志
tail -f /var/log/nginx/community.access.log
tail -f /var/log/nginx/community.error.log
```

### 2. 数据库备份

```bash
# 创建备份脚本
nano /root/backup-db.sh
```

```bash
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/root/backups"
mkdir -p $BACKUP_DIR

mysqldump -u community -p'YourStrongPassword123!' community_db > $BACKUP_DIR/community_db_$DATE.sql

# 保留最近7天的备份
find $BACKUP_DIR -name "*.sql" -mtime +7 -delete

echo "Backup completed: $BACKUP_DIR/community_db_$DATE.sql"
```

```bash
# 设置定时任务
crontab -e

# 每天凌晨2点备份
0 2 * * * /root/backup-db.sh >> /root/backup.log 2>&1
```

### 3. 监控告警

**使用PM2监控：**

```bash
# 安装pm2-logrotate
pm2 install pm2-logrotate

# 查看监控
pm2 monit
```

**使用阿里云监控：**

1. 开通云监控服务
2. 安装监控插件
3. 配置告警规则

### 4. 性能优化

**数据库优化：**

```sql
-- 添加索引
CREATE INDEX idx_groups_category ON groups(category_id);
CREATE INDEX idx_unlock_user_group ON unlock_records(user_id, group_id);
```

**Nginx优化：**

```nginx
# 开启gzip压缩
gzip on;
gzip_types text/plain text/css application/json application/javascript text/xml application/xml;
gzip_min_length 1000;
```

**Node.js优化：**

- 使用PM2集群模式
- 开启缓存
- 优化数据库查询

---

## 常见问题

### 1. 小程序请求失败

**问题：** 提示"不在以下 request 合法域名列表中"

**解决：** 检查微信公众平台中的服务器域名配置

### 2. 微信登录失败

**问题：** 登录时报错"code been used"

**解决：** code只能使用一次，确保没有重复调用登录接口

### 3. 广告加载失败

**问题：** 激励视频广告加载失败

**解决：** 
- 检查是否已开通流量主
- 检查广告位ID是否正确
- 使用测试广告位ID调试

### 4. 二维码无法保存

**问题：** 点击保存二维码无反应

**解决：**
- 检查是否有保存图片权限
- 检查二维码URL是否有效

---

## 技术支持

- 微信小程序文档：https://developers.weixin.qq.com/miniprogram/dev/framework/
- Node.js文档：https://nodejs.org/docs/latest-v18.x/api/
- MySQL文档：https://dev.mysql.com/doc/
- Nginx文档：https://nginx.org/en/docs/

---

## 联系方式

如有问题，请提交Issue或联系开发团队。

---

**祝你的小程序顺利上线！🎉**