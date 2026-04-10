// src/db/migrate.js - 数据库迁移脚本

const { sequelize } = require('../config/database');
const logger = require('../utils/logger');

async function runMigration() {
  const transaction = await sequelize.transaction();
  
  try {
    console.log('开始数据库迁移...');
    
    // 创建用户表
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT PRIMARY KEY AUTO_INCREMENT,
        openid VARCHAR(128) UNIQUE NOT NULL COMMENT '微信openid',
        unionid VARCHAR(128) COMMENT '微信unionid',
        nickname VARCHAR(100) COMMENT '用户昵称',
        avatar_url VARCHAR(500) COMMENT '头像URL',
        last_login_at DATETIME COMMENT '最后登录时间',
        login_count INT DEFAULT 0 COMMENT '登录次数',
        is_active BOOLEAN DEFAULT TRUE COMMENT '是否活跃',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
        INDEX idx_openid (openid),
        INDEX idx_unionid (unionid),
        INDEX idx_created_at (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户表';
    `, { transaction });
    
    console.log('✅ 创建 users 表成功');
    
    // 创建分类表
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS categories (
        id INT PRIMARY KEY AUTO_INCREMENT,
        name VARCHAR(50) NOT NULL COMMENT '分类名称',
        description TEXT COMMENT '分类描述',
        icon VARCHAR(200) COMMENT '分类图标URL',
        sort_order INT DEFAULT 0 COMMENT '排序',
        is_active BOOLEAN DEFAULT TRUE COMMENT '是否启用',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
        INDEX idx_sort_order (sort_order),
        INDEX idx_is_active (is_active),
        INDEX idx_created_at (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='分类表';
    `, { transaction });
    
    console.log('✅ 创建 categories 表成功');
    
    // 创建群组表
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS groups (
        id INT PRIMARY KEY AUTO_INCREMENT,
        category_id INT NOT NULL COMMENT '分类ID',
        name VARCHAR(100) NOT NULL COMMENT '群组名称',
        description TEXT COMMENT '群组描述',
        qr_code_url VARCHAR(500) COMMENT '二维码URL（加密）',
        qr_code_key VARCHAR(100) COMMENT '二维码访问密钥',
        qr_expire_at DATETIME COMMENT '二维码过期时间',
        member_count INT DEFAULT 0 COMMENT '成员数量',
        region VARCHAR(50) DEFAULT '全国' COMMENT '地区',
        tags VARCHAR(200) COMMENT '标签（逗号分隔）',
        is_active BOOLEAN DEFAULT TRUE COMMENT '是否有效',
        is_hot BOOLEAN DEFAULT FALSE COMMENT '是否热门',
        is_recommended BOOLEAN DEFAULT FALSE COMMENT '是否推荐',
        sort_order INT DEFAULT 0 COMMENT '排序',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
        INDEX idx_category_id (category_id),
        INDEX idx_is_active (is_active),
        INDEX idx_is_hot (is_hot),
        INDEX idx_is_recommended (is_recommended),
        INDEX idx_region (region),
        INDEX idx_sort_order (sort_order),
        INDEX idx_created_at (created_at),
        FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='群组表';
    `, { transaction });
    
    console.log('✅ 创建 groups 表成功');
    
    // 创建广告表
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS ads (
        id INT PRIMARY KEY AUTO_INCREMENT,
        ad_unit_id VARCHAR(100) NOT NULL COMMENT '微信广告位ID',
        title VARCHAR(100) NOT NULL COMMENT '广告标题',
        description TEXT COMMENT '广告描述',
        ad_type VARCHAR(50) DEFAULT 'rewarded' COMMENT '广告类型（激励视频）',
        advertiser VARCHAR(100) COMMENT '广告商',
        weight INT DEFAULT 1 COMMENT '权重（用于排序）',
        show_count INT DEFAULT 0 COMMENT '展示次数',
        click_count INT DEFAULT 0 COMMENT '点击次数',
        start_date DATETIME COMMENT '开始日期',
        end_date DATETIME COMMENT '结束日期',
        is_active BOOLEAN DEFAULT TRUE COMMENT '是否启用',
        sort_order INT DEFAULT 0 COMMENT '排序',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
        INDEX idx_ad_unit_id (ad_unit_id),
        INDEX idx_ad_type (ad_type),
        INDEX idx_is_active (is_active),
        INDEX idx_sort_order (sort_order),
        INDEX idx_start_date_end_date (start_date, end_date),
        INDEX idx_created_at (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='广告表';
    `, { transaction });
    
    console.log('✅ 创建 ads 表成功');
    
    // 创建解锁记录表
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS unlock_records (
        id INT PRIMARY KEY AUTO_INCREMENT,
        user_id INT NOT NULL COMMENT '用户ID',
        group_id INT NOT NULL COMMENT '群组ID',
        ad_id INT NOT NULL COMMENT '广告ID',
        watched_duration INT COMMENT '实际观看时长（秒）',
        is_completed BOOLEAN DEFAULT FALSE COMMENT '是否完成观看',
        unlocked_at DATETIME COMMENT '解锁时间',
        token VARCHAR(100) COMMENT '访问令牌',
        token_expire_at DATETIME COMMENT '令牌过期时间',
        status ENUM('pending', 'completed', 'failed', 'expired') DEFAULT 'pending' COMMENT '状态',
        failure_reason VARCHAR(200) COMMENT '失败原因',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
        INDEX idx_user_id_group_id (user_id, group_id),
        UNIQUE KEY uk_user_group (user_id, group_id),
        INDEX idx_user_id (user_id),
        INDEX idx_group_id (group_id),
        INDEX idx_ad_id (ad_id),
        INDEX idx_is_completed (is_completed),
        INDEX idx_status (status),
        INDEX idx_unlocked_at (unlocked_at),
        INDEX idx_created_at (created_at),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
        FOREIGN KEY (ad_id) REFERENCES ads(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='解锁记录表';
    `, { transaction });
    
    console.log('✅ 创建 unlock_records 表成功');
    
    // 提交事务
    await transaction.commit();
    console.log('🎉 数据库迁移完成！');
    
  } catch (error) {
    // 回滚事务
    await transaction.rollback();
    console.error('❌ 数据库迁移失败:', error);
    process.exit(1);
  }
}

// 如果直接运行此文件
if (require.main === module) {
  runMigration().then(() => {
    process.exit(0);
  }).catch(error => {
    console.error('迁移脚本执行失败:', error);
    process.exit(1);
  });
}

module.exports = runMigration;