// src/config/database.js - 数据库配置

const { Sequelize } = require('sequelize');
const config = require('./config');

// 创建Sequelize实例
const sequelize = new Sequelize(
  config.database.name,
  config.database.user,
  config.database.password,
  {
    host: config.database.host,
    port: config.database.port,
    dialect: config.database.dialect,
    pool: config.database.pool,
    logging: config.database.logging,
    define: {
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      underscored: true, // 使用下划线字段命名
      freezeTableName: true // 禁止复数表名
    },
    timezone: '+08:00' // 东八区
  }
);

// 测试数据库连接
async function testConnection() {
  try {
    await sequelize.authenticate();
    console.log('数据库连接成功');
    return true;
  } catch (error) {
    console.error('数据库连接失败:', error);
    return false;
  }
}

// 同步数据库（开发环境）
async function syncDatabase(options = {}) {
  const syncOptions = {
    force: false, // 危险：会删除所有数据
    alter: true,  // 安全：修改表结构
    ...options
  };
  
  try {
    // 根据环境决定同步策略
    if (process.env.NODE_ENV === 'development') {
      await sequelize.sync(syncOptions);
      console.log('数据库同步完成');
    } else {
      // 生产环境使用迁移脚本
      console.log('生产环境请使用迁移脚本');
    }
    return true;
  } catch (error) {
    console.error('数据库同步失败:', error);
    return false;
  }
}

// 关闭数据库连接
async function closeConnection() {
  try {
    await sequelize.close();
    console.log('数据库连接已关闭');
  } catch (error) {
    console.error('关闭数据库连接失败:', error);
  }
}

module.exports = {
  sequelize,
  testConnection,
  syncDatabase,
  closeConnection
};