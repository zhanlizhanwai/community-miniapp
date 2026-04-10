// src/middleware/errorHandler.js - 错误处理中间件

const logger = require('../utils/logger');

/**
 * 错误处理中间件
 */
function errorHandler(err, req, res, next) {
  // 记录错误
  logError(err, req);
  
  // 设置默认错误信息
  let statusCode = err.statusCode || 500;
  let message = err.message || '服务器内部错误';
  let code = err.code || 500;
  let errors = err.errors;
  
  // 根据错误类型调整响应
  if (err.name === 'ValidationError') {
    // 验证错误
    statusCode = 400;
    code = 400;
    message = '参数验证失败';
    errors = formatValidationErrors(err);
  } else if (err.name === 'SequelizeValidationError') {
    // Sequelize验证错误
    statusCode = 400;
    code = 400;
    message = '数据验证失败';
    errors = formatSequelizeErrors(err);
  } else if (err.name === 'SequelizeUniqueConstraintError') {
    // 唯一约束错误
    statusCode = 409;
    code = 409;
    message = '数据已存在';
    errors = formatSequelizeErrors(err);
  } else if (err.name === 'SequelizeForeignKeyConstraintError') {
    // 外键约束错误
    statusCode = 400;
    code = 400;
    message = '关联数据不存在';
  } else if (err.name === 'JsonWebTokenError') {
    // JWT错误
    statusCode = 401;
    code = 401;
    message = '令牌无效';
  } else if (err.name === 'TokenExpiredError') {
    // 令牌过期
    statusCode = 401;
    code = 401;
    message = '令牌已过期';
  } else if (err.name === 'UnauthorizedError') {
    // 未授权错误
    statusCode = 401;
    code = 401;
    message = '未授权访问';
  } else if (err.name === 'ForbiddenError') {
    // 禁止访问错误
    statusCode = 403;
    code = 403;
    message = '禁止访问';
  } else if (err.name === 'NotFoundError') {
    // 资源不存在错误
    statusCode = 404;
    code = 404;
    message = '资源不存在';
  }
  
  // 生产环境隐藏敏感信息
  if (process.env.NODE_ENV === 'production' && statusCode === 500) {
    message = '服务器内部错误';
    errors = undefined;
  }
  
  // 发送错误响应
  const response = {
    code,
    message,
    timestamp: new Date().toISOString(),
    path: req.path
  };
  
  // 添加错误详情（仅开发环境）
  if (process.env.NODE_ENV === 'development') {
    response.stack = err.stack;
    response.errors = errors;
  } else if (errors) {
    response.errors = errors;
  }
  
  res.status(statusCode).json(response);
}

/**
 * 记录错误日志
 */
function logError(err, req) {
  const logData = {
    method: req.method,
    url: req.url,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    userId: req.user?.id,
    errorName: err.name,
    statusCode: err.statusCode || 500
  };
  
  if (err.statusCode >= 500) {
    // 服务器错误
    logger.error(`服务器错误: ${err.message}`, {
      ...logData,
      stack: err.stack
    });
  } else if (err.statusCode >= 400) {
    // 客户端错误
    logger.warn(`客户端错误: ${err.message}`, logData);
  } else {
    // 其他错误
    logger.error(`未知错误: ${err.message}`, {
      ...logData,
      stack: err.stack
    });
  }
}

/**
 * 格式化验证错误
 */
function formatValidationErrors(err) {
  const errors = {};
  if (err.errors) {
    for (const field in err.errors) {
      errors[field] = err.errors[field].message;
    }
  }
  return errors;
}

/**
 * 格式化Sequelize错误
 */
function formatSequelizeErrors(err) {
  const errors = {};
  if (err.errors) {
    err.errors.forEach(error => {
      errors[error.path] = error.message;
    });
  }
  return errors;
}

/**
 * 创建自定义错误类
 */
class AppError extends Error {
  constructor(message, statusCode = 500, code = null, errors = null) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code || statusCode;
    this.errors = errors;
    Error.captureStackTrace(this, this.constructor);
  }
}

class ValidationError extends AppError {
  constructor(message = '参数验证失败', errors = null) {
    super(message, 400, 400, errors);
    this.name = 'ValidationError';
  }
}

class UnauthorizedError extends AppError {
  constructor(message = '未授权访问') {
    super(message, 401, 401);
    this.name = 'UnauthorizedError';
  }
}

class ForbiddenError extends AppError {
  constructor(message = '禁止访问') {
    super(message, 403, 403);
    this.name = 'ForbiddenError';
  }
}

class NotFoundError extends AppError {
  constructor(message = '资源不存在') {
    super(message, 404, 404);
    this.name = 'NotFoundError';
  }
}

class ConflictError extends AppError {
  constructor(message = '资源冲突') {
    super(message, 409, 409);
    this.name = 'ConflictError';
  }
}

// 导出
module.exports = {
  errorHandler,
  AppError,
  ValidationError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError
};