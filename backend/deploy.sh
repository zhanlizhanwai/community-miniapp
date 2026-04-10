#!/bin/bash

# ===============================================
# 社群汇小程序后端服务 - 一键部署脚本
# ===============================================

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 日志函数
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# 检查命令是否存在
check_command() {
    if ! command -v $1 &> /dev/null; then
        log_error "$1 未安装，请先安装 $1"
        exit 1
    fi
}

# 检查系统
check_system() {
    log_info "检查系统环境..."
    
    if [[ "$OSTYPE" == "linux-gnu"* ]]; then
        log_success "系统: Linux"
    elif [[ "$OSTYPE" == "darwin"* ]]; then
        log_success "系统: macOS"
    else
        log_warning "未知系统: $OSTYPE"
    fi
}

# 安装Node.js依赖
install_dependencies() {
    log_info "安装Node.js依赖..."
    
    cd /workspace/backend
    
    if [ -f "package.json" ]; then
        npm install
        log_success "依赖安装完成"
    else
        log_error "package.json 文件不存在"
        exit 1
    fi
}

# 配置环境变量
configure_env() {
    log_info "配置环境变量..."
    
    cd /workspace/backend
    
    if [ ! -f ".env" ]; then
        if [ -f ".env.example" ]; then
            cp .env.example .env
            log_success "已创建 .env 文件，请修改其中的配置"
            log_warning "请编辑 .env 文件，填写真实的配置信息："
            log_warning "  - WX_APP_ID: 微信小程序AppID"
            log_warning "  - WX_APP_SECRET: 微信小程序AppSecret"
            log_warning "  - DB_PASSWORD: 数据库密码"
            log_warning "  - JWT_SECRET: JWT密钥（随机字符串）"
        else
            log_error ".env.example 文件不存在"
            exit 1
        fi
    else
        log_success ".env 文件已存在"
    fi
}

# 创建必要目录
create_directories() {
    log_info "创建必要目录..."
    
    mkdir -p /workspace/backend/uploads
    mkdir -p /workspace/backend/logs
    mkdir -p /workspace/backend/qr-codes
    
    log_success "目录创建完成"
}

# 数据库设置
setup_database() {
    log_info "设置数据库..."
    
    log_warning "请确保已安装MySQL数据库"
    log_warning "请手动执行以下步骤："
    echo ""
    echo "1. 登录MySQL："
    echo "   mysql -u root -p"
    echo ""
    echo "2. 创建数据库："
    echo "   CREATE DATABASE community_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
    echo ""
    echo "3. 创建用户（可选）："
    echo "   CREATE USER 'community'@'localhost' IDENTIFIED BY 'your_password';"
    echo "   GRANT ALL PRIVILEGES ON community_db.* TO 'community'@'localhost';"
    echo "   FLUSH PRIVILEGES;"
    echo ""
    
    read -p "数据库是否已准备好？(y/n): " db_ready
    
    if [[ $db_ready == "y" || $db_ready == "Y" ]]; then
        log_success "数据库已准备好"
    else
        log_error "请先准备好数据库，然后重新运行部署脚本"
        exit 1
    fi
}

# 运行数据库迁移
run_migration() {
    log_info "运行数据库迁移..."
    
    cd /workspace/backend
    
    if [ -f "src/db/migrate.js" ]; then
        node src/db/migrate.js
        
        if [ $? -eq 0 ]; then
            log_success "数据库迁移完成"
        else
            log_error "数据库迁移失败"
            exit 1
        fi
    else
        log_error "迁移文件不存在"
        exit 1
    fi
}

# 导入种子数据
import_seed_data() {
    log_info "导入种子数据..."
    
    cd /workspace/backend
    
    read -p "是否导入测试数据？(y/n): " import_seed
    
    if [[ $import_seed == "y" || $import_seed == "Y" ]]; then
        if [ -f "src/db/seed.js" ]; then
            node src/db/seed.js
            
            if [ $? -eq 0 ]; then
                log_success "种子数据导入完成"
            else
                log_warning "种子数据导入失败，但可以继续"
            fi
        else
            log_warning "种子文件不存在，跳过"
        fi
    else
        log_info "跳过导入种子数据"
    fi
}

# 安装PM2（可选）
install_pm2() {
    log_info "检查PM2..."
    
    if ! command -v pm2 &> /dev/null; then
        read -p "是否安装PM2进程管理器？(y/n): " install_pm2_confirm
        
        if [[ $install_pm2_confirm == "y" || $install_pm2_confirm == "Y" ]]; then
            npm install -g pm2
            log_success "PM2安装完成"
        else
            log_info "跳过PM2安装"
        fi
    else
        log_success "PM2已安装"
    fi
}

# 启动服务
start_service() {
    log_info "启动服务..."
    
    cd /workspace/backend
    
    if command -v pm2 &> /dev/null; then
        pm2 start src/app.js --name "community-backend"
        pm2 save
        log_success "服务已启动（使用PM2管理）"
        echo ""
        log_info "常用命令："
        echo "  pm2 list          # 查看所有服务"
        echo "  pm2 logs          # 查看日志"
        echo "  pm2 restart all   # 重启所有服务"
        echo "  pm2 stop all      # 停止所有服务"
    else
        log_info "使用node启动服务..."
        nohup node src/app.js > logs/app.log 2>&1 &
        log_success "服务已启动（PID: $!）"
        echo ""
        log_info "查看日志："
        echo "  tail -f logs/app.log"
    fi
}

# 设置Nginx（可选）
setup_nginx() {
    log_info "设置Nginx..."
    
    if command -v nginx &> /dev/null; then
        read -p "是否配置Nginx反向代理？(y/n): " setup_nginx_confirm
        
        if [[ $setup_nginx_confirm == "y" || $setup_nginx_confirm == "Y" ]]; then
            echo ""
            log_info "请手动配置Nginx："
            echo ""
            echo "1. 创建配置文件："
            echo "   sudo nano /etc/nginx/sites-available/community"
            echo ""
            echo "2. 添加以下配置："
            cat << 'EOF'
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
EOF
            echo ""
            echo "3. 启用配置："
            echo "   sudo ln -s /etc/nginx/sites-available/community /etc/nginx/sites-enabled/"
            echo "   sudo nginx -t"
            echo "   sudo systemctl restart nginx"
            echo ""
        fi
    else
        log_info "Nginx未安装，跳过"
    fi
}

# 显示完成信息
show_completion_info() {
    echo ""
    echo "=============================================="
    log_success "🎉 部署完成！"
    echo "=============================================="
    echo ""
    log_info "服务地址："
    echo "  本地：http://localhost:3000"
    echo "  健康：http://localhost:3000/health"
    echo "  API：http://localhost:3000/api"
    echo ""
    log_info "测试接口："
    echo "  curl http://localhost:3000/health"
    echo "  curl http://localhost:3000/api/auth/test"
    echo "  curl http://localhost:3000/api/categories/test"
    echo "  curl http://localhost:3000/api/groups/test"
    echo ""
    log_info "管理后台："
    echo "  用户名：admin"
    echo "  密码：admin123"
    echo "  登录：POST http://localhost:3000/api/admin/login"
    echo ""
    log_warning "重要提示："
    echo "  1. 请修改 .env 文件中的敏感信息"
    echo "  2. 请修改管理员密码"
    echo "  3. 生产环境请使用HTTPS"
    echo "  4. 请定期备份数据库"
    echo ""
}

# 主函数
main() {
    echo ""
    echo "=============================================="
    echo "  社群汇小程序后端服务 - 一键部署脚本"
    echo "=============================================="
    echo ""
    
    # 检查命令
    check_command "node"
    check_command "npm"
    
    # 检查系统
    check_system
    
    # 安装依赖
    install_dependencies
    
    # 配置环境变量
    configure_env
    
    # 创建目录
    create_directories
    
    # 数据库设置
    setup_database
    
    # 运行迁移
    run_migration
    
    # 导入种子数据
    import_seed_data
    
    # 安装PM2
    install_pm2
    
    # 启动服务
    start_service
    
    # 设置Nginx
    setup_nginx
    
    # 显示完成信息
    show_completion_info
}

# 执行主函数
main