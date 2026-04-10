// src/controllers/authController.js - 认证控制器

const models = require('../models');
const JWTService = require('../utils/jwt');
const WeChatService = require('../utils/wechat');
const logger = require('../utils/logger');
const { AppError, ValidationError, UnauthorizedError } = require('../middleware/errorHandler');

class AuthController {
  /**
   * 微信登录
   */
  static async wechatLogin(req, res, next) {
    try {
      const { code, encryptedData, iv } = req.body;
      
      // 参数验证
      if (!code) {
        throw new ValidationError('缺少code参数');
      }
      
      logger.debug('微信登录请求', { code, hasEncryptedData: !!encryptedData });
      
      // 1. 获取微信会话
      const session = await WeChatService.code2Session(code);
      const { openid, unionid, session_key } = session;
      
      if (!openid) {
        throw new AppError('获取openid失败', 500);
      }
      
      // 2. 查找或创建用户
      let user = await models.User.findOne({
        where: { openid }
      });
      
      let isNewUser = false;
      
      if (!user) {
        // 新用户注册
        user = await models.User.create({
          openid,
          unionid,
          nickname: '微信用户',
          avatar_url: '',
          last_login_at: new Date(),
          login_count: 1,
          is_active: true
        });
        isNewUser = true;
        logger.user('register', { userId: user.id, openid });
      } else {
        // 更新登录信息
        user.last_login_at = new Date();
        user.login_count += 1;
        await user.save();
        logger.user('login', { userId: user.id, openid });
      }
      
      // 3. 解密用户信息（如果有）
      let userInfo = null;
      if (encryptedData && iv && session_key) {
        try {
          userInfo = WeChatService.decryptUserInfo(session_key, encryptedData, iv);
          
          // 更新用户信息
          if (userInfo && userInfo.nickName) {
            user.nickname = userInfo.nickName;
            user.avatar_url = userInfo.avatarUrl || user.avatar_url;
            
            if (userInfo.unionId && !user.unionid) {
              user.unionid = userInfo.unionId;
            }
            
            await user.save();
          }
        } catch (error) {
          logger.warning('解密用户信息失败，继续登录流程', { error: error.message });
        }
      }
      
      // 4. 生成JWT令牌
      const token = JWTService.generateUserToken(user);
      
      // 5. 返回响应
      const response = {
        code: 0,
        message: isNewUser ? '注册成功' : '登录成功',
        data: {
          token,
          user: {
            id: user.id,
            openid: user.openid,
            nickname: user.nickname,
            avatar_url: user.avatar_url,
            is_new: isNewUser
          }
        }
      };
      
      logger.success(`用户${isNewUser ? '注册' : '登录'}成功`, { userId: user.id });
      res.status(200).json(response);
      
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * 获取用户信息
   */
  static async getUserInfo(req, res, next) {
    try {
      const userId = req.user.userId;
      
      const user = await models.User.findByPk(userId, {
        attributes: ['id', 'openid', 'nickname', 'avatar_url', 'login_count', 'last_login_at', 'created_at']
      });
      
      if (!user) {
        throw new NotFoundError('用户不存在');
      }
      
      // 获取用户的解锁记录统计
      const unlockStats = await models.UnlockRecord.count({
        where: { user_id: userId, is_completed: true }
      });
      
      const response = {
        code: 0,
        message: '获取成功',
        data: {
          user: {
            id: user.id,
            nickname: user.nickname,
            avatar_url: user.avatar_url,
            login_count: user.login_count,
            last_login_at: user.last_login_at,
            created_at: user.created_at
          },
          stats: {
            unlocked_groups: unlockStats
          }
        }
      };
      
      res.status(200).json(response);
      
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * 更新用户信息
   */
  static async updateUserInfo(req, res, next) {
    try {
      const userId = req.user.userId;
      const { nickname, avatar_url } = req.body;
      
      // 验证参数
      if (!nickname && !avatar_url) {
        throw new ValidationError('至少需要更新一个字段');
      }
      
      if (nickname && nickname.length > 50) {
        throw new ValidationError('昵称不能超过50个字符');
      }
      
      if (avatar_url && avatar_url.length > 500) {
        throw new ValidationError('头像URL过长');
      }
      
      const user = await models.User.findByPk(userId);
      
      if (!user) {
        throw new NotFoundError('用户不存在');
      }
      
      // 更新字段
      if (nickname) user.nickname = nickname;
      if (avatar_url) user.avatar_url = avatar_url;
      
      await user.save();
      
      logger.user('update', { userId, fields: { nickname: !!nickname, avatar_url: !!avatar_url } });
      
      const response = {
        code: 0,
        message: '更新成功',
        data: {
          user: {
            id: user.id,
            nickname: user.nickname,
            avatar_url: user.avatar_url
          }
        }
      };
      
      res.status(200).json(response);
      
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * 刷新令牌
   */
  static async refreshToken(req, res, next) {
    try {
      const authHeader = req.headers.authorization;
      
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw new UnauthorizedError('缺少令牌');
      }
      
      const oldToken = authHeader.slice(7);
      
      // 验证旧令牌
      let decoded;
      try {
        decoded = JWTService.verifyToken(oldToken);
      } catch (error) {
        // 如果令牌过期，尝试刷新
        if (error.name === 'TokenExpiredError') {
          decoded = JWTService.decodeToken(oldToken);
          if (!decoded) {
            throw new UnauthorizedError('令牌无效');
          }
        } else {
          throw error;
        }
      }
      
      // 检查用户是否存在
      const user = await models.User.findByPk(decoded.userId);
      if (!user) {
        throw new UnauthorizedError('用户不存在');
      }
      
      // 生成新令牌
      const newToken = JWTService.generateUserToken(user);
      
      const response = {
        code: 0,
        message: '令牌刷新成功',
        data: {
          token: newToken,
          expires_in: 7 * 24 * 60 * 60 // 7天（秒）
        }
      };
      
      logger.debug('令牌刷新成功', { userId: user.id });
      res.status(200).json(response);
      
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * 退出登录
   */
  static async logout(req, res, next) {
    try {
      const userId = req.user.userId;
      
      logger.user('logout', { userId });
      
      const response = {
        code: 0,
        message: '退出成功'
      };
      
      res.status(200).json(response);
      
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * 检查登录状态
   */
  static async checkAuth(req, res, next) {
    try {
      const userId = req.user.userId;
      
      const user = await models.User.findByPk(userId, {
        attributes: ['id', 'nickname', 'avatar_url']
      });
      
      if (!user) {
        throw new UnauthorizedError('用户不存在');
      }
      
      const response = {
        code: 0,
        message: '已登录',
        data: {
          is_authenticated: true,
          user: {
            id: user.id,
            nickname: user.nickname,
            avatar_url: user.avatar_url
          }
        }
      };
      
      res.status(200).json(response);
      
    } catch (error) {
      next(error);
    }
  }
}

module.exports = AuthController;