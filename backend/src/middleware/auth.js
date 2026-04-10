// src/middleware/auth.js - 认证中间件

const JWTService = require('../utils/jwt');
const { UnauthorizedError } = require('./errorHandler');
const logger = require('../utils/logger');

/**
 * 认证中间件 - 验证JWT令牌
 */
function authenticate(req, res, next) {
  try {
    // 从请求头获取令牌
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('请先登录');
    }
    
    const token = authHeader.slice(7);
    
    if (!token) {
      throw new UnauthorizedError('令牌不能为空');
    }
    
    // 验证令牌
    const decoded = JWTService.verifyToken(token);
    
    // 检查令牌是否即将过期
    if (JWTService.isTokenAboutToExpire(token)) {
      logger.debug('令牌即将过期', { userId: decoded.userId });
      res.set('X-Token-Needs-Refresh', 'true');
    }
    
    // 将用户信息添加到请求对象
    req.user = decoded;
    req.token = token;
    
    logger.debug('认证成功', { userId: decoded.userId, role: decoded.role });
    next();
    
  } catch (error) {
    logger.warn('认证失败', { error: error.message, path: req.path });
    next(error);
  }
}

/**
 * 可选认证中间件 - 有令牌则验证，无令牌则跳过
 */
function optionalAuthenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7);
      
      if (token) {
        const decoded = JWTService.verifyToken(token);
        req.user = decoded;
        req.token = token;
        
        if (JWTService.isTokenAboutToExpire(token)) {
          res.set('X-Token-Needs-Refresh', 'true');
        }
        
        logger.debug('可选认证成功', { userId: decoded.userId });
      }
    }
    
    next();
  } catch (error) {
    // 令牌无效，但不阻止请求继续
    logger.debug('可选认证失败，继续处理请求', { error: error.message });
    next();
  }
}

/**
 * 管理员认证中间件
 */
function authenticateAdmin(req, res, next) {
  try {
    // 首先验证普通认证
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('请先登录');
    }
    
    const token = authHeader.slice(7);
    const decoded = JWTService.verifyToken(token);
    
    // 检查是否为管理员
    if (decoded.role !== 'admin') {
      throw new UnauthorizedError('需要管理员权限');
    }
    
    req.user = decoded;
    req.token = token;
    
    logger.debug('管理员认证成功', { adminId: decoded.adminId });
    next();
    
  } catch (error) {
    logger.warn('管理员认证失败', { error: error.message });
    next(error);
  }
}

/**
 * 刷新令牌中间件
 */
function refreshTokenIfNeeded(req, res, next) {
  // 检查是否需要刷新令牌
  const needsRefresh = res.get('X-Token-Needs-Refresh') === 'true';
  
  if (needsRefresh && req.user && req.token) {
    try {
      const newToken = JWTService.refreshToken(req.token);
      
      // 设置新的令牌到响应头
      res.set('X-New-Token', newToken);
      logger.debug('令牌已刷新', { userId: req.user.userId });
    } catch (error) {
      logger.error('令牌刷新失败', { error: error.message });
    }
  }
  
  next();
}

module.exports = {
  authenticate,
  optionalAuthenticate,
  authenticateAdmin,
  refreshTokenIfNeeded
};