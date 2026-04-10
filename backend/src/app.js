// src/app.js - 主应用文件

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const slowDown = require('express-slow-down');

const config = require('./config/config');
const logger = require('./utils/logger');
const database = require('./config/database');
const routes = require('./routes');
const errorHandler = require('./middleware/errorHandler');

const app = express();
const PORT = process.env.PORT || 3000;

// 安全中间件
app.use(helmet());
app.use(compression());

// CORS配置
app.use(cors({
  origin: config.cors.origins,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));

// 请求体解析
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 静态文件
app.use('/uploads', express.static('uploads'));
app.use('/qr-codes', express.static('qr-codes'));

// 速率限制
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15分钟
  max: 100, // 每个IP最多100个请求
  message: '请求过于频繁，请稍后再试',
  standardHeaders: true,
  legacyHeaders: false
});

const speedLimiter = slowDown({
  windowMs: 15 * 60 * 1000, // 15分钟
  delayAfter: 50, // 前50个请求无延迟
  delayMs: 100 // 之后每个请求延迟100ms
});

// 应用速率限制
app.use('/api/', limiter);
app.use('/api/', speedLimiter);

// 请求日志
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.url}`, {
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    referer: req.get('Referer')
  });
  next();
});

// 健康检查
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: process.env.APP_VERSION || '1.0.0'
  });
});

// API路由
app.use('/api', routes);

// 404处理
app.use((req, res, next) => {
  res.status(404).json({
    code: 404,
    message: '资源不存在',
    path: req.url
  });
});

// 错误处理中间件
app.use(errorHandler);

// 数据库连接测试
async function testDatabaseConnection() {
  try {
    await database.sequelize.authenticate();
    logger.info('数据库连接成功');
    
    // 同步数据库（开发环境）
    if (process.env.NODE_ENV === 'development') {
      await database.sequelize.sync({ alter: true });
      logger.info('数据库同步完成');
    }
  } catch (error) {
    logger.error('数据库连接失败:', error);
    process.exit(1);
  }
}

// 启动服务器
async function startServer() {
  try {
    // 测试数据库连接
    await testDatabaseConnection();
    
    app.listen(PORT, () => {
      logger.info(`服务器启动成功`);
      logger.info(`环境: ${process.env.NODE_ENV || 'development'}`);
      logger.info(`地址: http://localhost:${PORT}`);
      logger.info(`API前缀: /api`);
      logger.info(`健康检查: http://localhost:${PORT}/health`);
    });
  } catch (error) {
    logger.error('服务器启动失败:', error);
    process.exit(1);
  }
}

// 优雅关闭
process.on('SIGTERM', () => {
  logger.info('收到SIGTERM信号，正在关闭服务器...');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('收到SIGINT信号，正在关闭服务器...');
  process.exit(0);
});

// 未捕获的异常
process.on('uncaughtException', (error) => {
  logger.error('未捕获的异常:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('未处理的Promise拒绝:', reason);
});

// 启动服务器
startServer();

module.exports = app;