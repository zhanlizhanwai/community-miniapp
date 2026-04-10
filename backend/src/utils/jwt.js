// src/utils/jwt.js - JWT工具

const jwt = require('jsonwebtoken');
const config = require('../config/config');
const logger = require('./logger');

class JWTService {
  /**
   * 生成JWT令牌
   * @param {Object} payload - 负载数据
   * @param {Object} options - 选项
   * @returns {string} JWT令牌
   */
  static generateToken(payload, options = {}) {
    const defaultOptions = {
      expiresIn: config.jwt.expiresIn,
      algorithm: config.jwt.algorithm
    };
    
    const tokenOptions = { ...defaultOptions, ...options };
    
    try {
      const token = jwt.sign(payload, config.jwt.secret, tokenOptions);
      logger.debug('JWT令牌生成成功', { userId: payload.userId });
      return token;
    } catch (error) {
      logger.error('JWT令牌生成失败:', error);
      throw new Error('令牌生成失败');
    }
  }
  
  /**
   * 验证JWT令牌
   * @param {string} token - JWT令牌
   * @returns {Object} 解码后的数据
   */
  static verifyToken(token) {
    try {
      // 移除Bearer前缀
      if (token.startsWith('Bearer ')) {
        token = token.slice(7);
      }
      
      const decoded = jwt.verify(token, config.jwt.secret);
      logger.debug('JWT令牌验证成功', { userId: decoded.userId });
      return decoded;
    } catch (error) {
      logger.error('JWT令牌验证失败:', error);
      
      if (error.name === 'TokenExpiredError') {
        const expiredError = new Error('令牌已过期');
        expiredError.name = 'TokenExpiredError';
        expiredError.expiredAt = error.expiredAt;
        throw expiredError;
      } else if (error.name === 'JsonWebTokenError') {
        const jwtError = new Error('令牌无效');
        jwtError.name = 'JsonWebTokenError';
        throw jwtError;
      }
      
      throw new Error('令牌验证失败');
    }
  }
  
  /**
   * 解析JWT令牌（不验证）
   * @param {string} token - JWT令牌
   * @returns {Object} 解码后的数据
   */
  static decodeToken(token) {
    try {
      // 移除Bearer前缀
      if (token.startsWith('Bearer ')) {
        token = token.slice(7);
      }
      
      return jwt.decode(token);
    } catch (error) {
      logger.error('JWT令牌解析失败:', error);
      return null;
    }
  }
  
  /**
   * 生成用户令牌
   * @param {Object} user - 用户对象
   * @returns {string} JWT令牌
   */
  static generateUserToken(user) {
    const payload = {
      userId: user.id,
      openid: user.openid,
      nickname: user.nickname,
      role: 'user'
    };
    
    return this.generateToken(payload);
  }
  
  /**
   * 生成管理员令牌
   * @param {Object} admin - 管理员对象
   * @returns {string} JWT令牌
   */
  static generateAdminToken(admin) {
    const payload = {
      adminId: admin.id,
      username: admin.username,
      role: 'admin'
    };
    
    return this.generateToken(payload, { expiresIn: '24h' });
  }
  
  /**
   * 刷新令牌
   * @param {string} token - 旧令牌
   * @returns {string} 新令牌
   */
  static refreshToken(token) {
    try {
      const decoded = this.verifyToken(token);
      
      // 移除过期时间，重新生成
      delete decoded.iat;
      delete decoded.exp;
      
      return this.generateToken(decoded);
    } catch (error) {
      logger.error('令牌刷新失败:', error);
      throw error;
    }
  }
  
  /**
   * 获取令牌剩余时间（秒）
   * @param {string} token - JWT令牌
   * @returns {number} 剩余时间（秒）
   */
  static getTokenRemainingTime(token) {
    try {
      const decoded = this.decodeToken(token);
      
      if (!decoded || !decoded.exp) {
        return 0;
      }
      
      const currentTime = Math.floor(Date.now() / 1000);
      const remaining = decoded.exp - currentTime;
      
      return remaining > 0 ? remaining : 0;
    } catch (error) {
      logger.error('获取令牌剩余时间失败:', error);
      return 0;
    }
  }
  
  /**
   * 检查令牌是否即将过期（24小时内）
   * @param {string} token - JWT令牌
   * @returns {boolean} 是否即将过期
   */
  static isTokenAboutToExpire(token) {
    const remainingTime = this.getTokenRemainingTime(token);
    const oneDayInSeconds = 24 * 60 * 60;
    
    return remainingTime > 0 && remainingTime < oneDayInSeconds;
  }
}

module.exports = JWTService;