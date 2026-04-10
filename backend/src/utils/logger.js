// src/utils/logger.js - 日志工具

const winston = require('winston');
const DailyRotateFile = require('winston-daily-rotate-file');
const path = require('path');
const config = require('../config/config');

// 日志级别
const levels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  debug: 4,
};

// 日志级别颜色
const colors = {
  error: 'red',
  warn: 'yellow',
  info: 'green',
  http: 'magenta',
  debug: 'white',
};

// 添加颜色
winston.addColors(colors);

// 日志格式
const format = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.splat(),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    let log = `${timestamp} [${level}]: ${message}`;
    
    // 添加元数据
    if (Object.keys(meta).length > 0) {
      // 移除不需要的字段
      const { timestamp: _, level: __, message: ___, ...rest } = meta;
      if (Object.keys(rest).length > 0) {
        log += ` ${JSON.stringify(rest)}`;
      }
    }
    
    return log;
  })
);

// 控制台输出格式
const consoleFormat = winston.format.combine(
  winston.format.colorize({ all: true }),
  format
);

// 创建日志目录
const logDir = config.log.dir;
try {
  require('fs').mkdirSync(logDir, { recursive: true });
} catch (error) {
  console.warn('创建日志目录失败:', error);
}

// 创建logger实例
const logger = winston.createLogger({
  level: config.log.level,
  levels,
  format,
  transports: [
    // 控制台输出（开发环境）
    new winston.transports.Console({
      format: consoleFormat,
      level: 'debug'
    }),
    
    // 错误日志文件
    new DailyRotateFile({
      filename: path.join(logDir, 'error-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      level: 'error',
      maxSize: '20m',
      maxFiles: '30d',
      format: format
    }),
    
    // 所有日志文件
    new DailyRotateFile({
      filename: path.join(logDir, 'combined-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxSize: '20m',
      maxFiles: '30d',
      format: format
    }),
    
    // HTTP请求日志（单独文件）
    new DailyRotateFile({
      filename: path.join(logDir, 'http-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      level: 'http',
      maxSize: '20m',
      maxFiles: '30d',
      format: format
    })
  ],
  
  // 异常处理
  exceptionHandlers: [
    new DailyRotateFile({
      filename: path.join(logDir, 'exceptions-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxSize: '20m',
      maxFiles: '30d'
    })
  ],
  
  // 退出时处理未捕获的异常
  exitOnError: false
});

// 添加HTTP日志中间件
logger.httpMiddleware = function(req, res, next) {
  const start = Date.now();
  
  // 记录请求
  logger.http('Request', {
    method: req.method,
    url: req.url,
    ip: req.ip,
    userAgent: req.get('User-Agent')
  });
  
  // 拦截响应
  const originalSend = res.send;
  res.send = function(body) {
    const duration = Date.now() - start;
    
    // 记录响应
    logger.http('Response', {
      method: req.method,
      url: req.url,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      contentLength: res.get('Content-Length') || (body && body.length) || 0
    });
    
    return originalSend.call(this, body);
  };
  
  next();
};

// 简化日志方法
logger.success = function(message, meta = {}) {
  logger.info(`✅ ${message}`, meta);
};

logger.fail = function(message, meta = {}) {
  logger.error(`❌ ${message}`, meta);
};

logger.warning = function(message, meta = {}) {
  logger.warn(`⚠️ ${message}`, meta);
};

logger.debug = function(message, meta = {}) {
  if (process.env.NODE_ENV === 'development') {
    logger.debug(`🔍 ${message}`, meta);
  }
};

// 数据库查询日志
logger.query = function(sql, duration, meta = {}) {
  if (process.env.NODE_ENV === 'development') {
    logger.debug(`📊 SQL查询: ${sql} (${duration}ms)`, meta);
  }
};

// 业务日志
logger.business = function(module, action, data = {}) {
  logger.info(`🏢 ${module}.${action}`, data);
};

// 广告相关日志
logger.ad = function(action, data = {}) {
  logger.business('Ad', action, data);
};

// 用户相关日志
logger.user = function(action, data = {}) {
  logger.business('User', action, data);
};

// 群组相关日志
logger.group = function(action, data = {}) {
  logger.business('Group', action, data);
};

module.exports = logger;