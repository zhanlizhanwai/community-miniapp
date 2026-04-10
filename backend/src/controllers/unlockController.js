// src/controllers/unlockController.js - 解锁控制器

const models = require('../models');
const logger = require('../utils/logger');
const { AppError, ValidationError, NotFoundError, UnauthorizedError } = require('../middleware/errorHandler');
const crypto = require('crypto');

class UnlockController {
  /**
   * 获取用户的解锁记录
   */
  static async getUserUnlockRecords(req, res, next) {
    try {
      const userId = req.user.userId;
      const { page = 1, pageSize = 20, status } = req.query;
      
      const offset = (parseInt(page) - 1) * parseInt(pageSize);
      const limit = parseInt(pageSize);
      
      // 构建查询条件
      const where = { user_id: userId };
      
      if (status) {
        where.status = status;
      }
      
      // 查询解锁记录
      const { count, rows: records } = await models.UnlockRecord.findAndCountAll({
        where,
        attributes: ['id', 'group_id', 'ad_id', 'watched_duration', 'is_completed', 'unlocked_at', 'status', 'created_at'],
        order: [['created_at', 'DESC']],
        offset,
        limit,
        include: [
          {
            model: models.Group,
            as: 'group',
            attributes: ['id', 'name', 'description', 'member_count', 'region']
          },
          {
            model: models.Ad,
            as: 'ad',
            attributes: ['id', 'title', 'ad_type']
          }
        ]
      });
      
      // 格式化响应数据
      const formattedRecords = records.map(record => {
        const recordJson = record.toJSON();
        return {
          id: recordJson.id,
          group: recordJson.group,
          ad: recordJson.ad,
          watched_duration: recordJson.watched_duration,
          is_completed: recordJson.is_completed,
          unlocked_at: recordJson.unlocked_at,
          status: recordJson.status,
          created_at: recordJson.created_at
        };
      });
      
      const response = {
        code: 0,
        message: '获取成功',
        data: {
          records: formattedRecords,
          pagination: {
            page: parseInt(page),
            pageSize: parseInt(pageSize),
            total: count,
            totalPages: Math.ceil(count / limit)
          }
        }
      };
      
      logger.debug('获取用户解锁记录成功', { userId, count });
      res.status(200).json(response);
      
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * 获取解锁的二维码
   */
  static async getUnlockedQrCode(req, res, next) {
    try {
      const { group_id } = req.params;
      const { token } = req.query;
      const userId = req.user.userId;
      
      if (!group_id) {
        throw new ValidationError('群组ID不能为空');
      }
      
      if (!token) {
        throw new ValidationError('访问令牌不能为空');
      }
      
      // 验证解锁记录
      const unlockRecord = await models.UnlockRecord.findOne({
        where: {
          user_id: userId,
          group_id: group_id,
          token: token,
          is_completed: true,
          status: 'completed'
        },
        include: [
          {
            model: models.Group,
            as: 'group',
            attributes: ['id', 'name', 'qr_code_url', 'qr_code_key', 'qr_expire_at']
          }
        ]
      });
      
      if (!unlockRecord) {
        throw new NotFoundError('解锁记录不存在或令牌无效');
      }
      
      // 检查令牌是否过期
      const now = new Date();
      if (unlockRecord.token_expire_at && unlockRecord.token_expire_at < now) {
        unlockRecord.status = 'expired';
        await unlockRecord.save();
        throw new AppError('访问令牌已过期', 401);
      }
      
      // 检查二维码是否过期
      const group = unlockRecord.group;
      if (group.qr_expire_at && group.qr_expire_at < now) {
        throw new AppError('群二维码已过期', 410);
      }
      
      if (!group.qr_code_url) {
        throw new NotFoundError('群二维码不存在');
      }
      
      // 验证二维码密钥（如果有）
      let qrCodeUrl = group.qr_code_url;
      if (group.qr_code_key) {
        // 这里可以添加二维码URL的解密逻辑
        // 示例：简单拼接密钥
        qrCodeUrl = `${group.qr_code_url}?key=${group.qr_code_key}`;
      }
      
      // 记录访问（可选）
      unlockRecord.token = null; // 使用后清空令牌，防止重复使用
      unlockRecord.token_expire_at = null;
      await unlockRecord.save();
      
      logger.debug('获取解锁二维码成功', { userId, groupId: group_id });
      
      const response = {
        code: 0,
        message: '获取成功',
        data: {
          qr_code_url: qrCodeUrl,
          group_name: group.name,
          unlocked_at: unlockRecord.unlocked_at,
          expires_at: group.qr_expire_at || unlockRecord.token_expire_at
        }
      };
      
      res.status(200).json(response);
      
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * 验证解锁状态
   */
  static async verifyUnlockStatus(req, res, next) {
    try {
      const { group_id } = req.params;
      const userId = req.user.userId;
      
      if (!group_id) {
        throw new ValidationError('群组ID不能为空');
      }
      
      // 查找解锁记录
      const unlockRecord = await models.UnlockRecord.findOne({
        where: {
          user_id: userId,
          group_id: group_id,
          is_completed: true,
          status: 'completed'
        },
        attributes: ['id', 'unlocked_at', 'token', 'token_expire_at'],
        include: [
          {
            model: models.Group,
            as: 'group',
            attributes: ['id', 'name', 'qr_expire_at']
          }
        ]
      });
      
      const now = new Date();
      let is_unlocked = false;
      let unlock_data = null;
      
      if (unlockRecord) {
        // 检查二维码是否过期
        const qrExpired = unlockRecord.group.qr_expire_at && unlockRecord.group.qr_expire_at < now;
        
        // 检查令牌是否过期
        const tokenExpired = unlockRecord.token_expire_at && unlockRecord.token_expire_at < now;
        
        if (!qrExpired && !tokenExpired) {
          is_unlocked = true;
          unlock_data = {
            unlocked_at: unlockRecord.unlocked_at,
            token: unlockRecord.token,
            token_expire_at: unlockRecord.token_expire_at,
            qr_expire_at: unlockRecord.group.qr_expire_at
          };
        } else if (qrExpired) {
          // 二维码过期，标记记录为过期
          unlockRecord.status = 'expired';
          await unlockRecord.save();
        }
      }
      
      const response = {
        code: 0,
        message: '验证成功',
        data: {
          is_unlocked,
          unlock_status: is_unlocked ? 'unlocked' : 'locked',
          unlock_data
        }
      };
      
      res.status(200).json(response);
      
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * 生成新的访问令牌
   */
  static async generateNewToken(req, res, next) {
    try {
      const { group_id } = req.params;
      const userId = req.user.userId;
      
      if (!group_id) {
        throw new ValidationError('群组ID不能为空');
      }
      
      // 查找有效的解锁记录
      const unlockRecord = await models.UnlockRecord.findOne({
        where: {
          user_id: userId,
          group_id: group_id,
          is_completed: true,
          status: 'completed'
        },
        include: [
          {
            model: models.Group,
            as: 'group',
            attributes: ['id', 'name', 'qr_expire_at']
          }
        ]
      });
      
      if (!unlockRecord) {
        throw new NotFoundError('未找到有效的解锁记录');
      }
      
      // 检查二维码是否过期
      const now = new Date();
      if (unlockRecord.group.qr_expire_at && unlockRecord.group.qr_expire_at < now) {
        throw new AppError('群二维码已过期', 410);
      }
      
      // 生成新的访问令牌
      const newToken = crypto.randomBytes(32).toString('hex');
      const tokenExpireAt = new Date(Date.now() + 15 * 60 * 1000); // 15分钟
      
      unlockRecord.token = newToken;
      unlockRecord.token_expire_at = tokenExpireAt;
      await unlockRecord.save();
      
      logger.debug('生成新访问令牌成功', { userId, groupId: group_id });
      
      const response = {
        code: 0,
        message: '生成成功',
        data: {
          token: newToken,
          token_expire_at: tokenExpire_at,
          qr_expire_at: unlockRecord.group.qr_expire_at
        }
      };
      
      res.status(200).json(response);
      
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * 获取解锁统计数据
   */
  static async getUnlockStats(req, res, next) {
    try {
      const userId = req.user.userId;
      
      // 今日解锁数量
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const todayUnlocks = await models.UnlockRecord.count({
        where: {
          user_id: userId,
          is_completed: true,
          status: 'completed',
          created_at: {
            [models.Sequelize.Op.gte]: today
          }
        }
      });
      
      // 总解锁数量
      const totalUnlocks = await models.UnlockRecord.count({
        where: {
          user_id: userId,
          is_completed: true,
          status: 'completed'
        }
      });
      
      // 按分类统计
      const statsByCategory = await models.UnlockRecord.findAll({
        attributes: [
          [models.Sequelize.literal('categories.name'), 'category_name'],
          [models.Sequelize.fn('COUNT', models.Sequelize.col('UnlockRecord.id')), 'unlock_count']
        ],
        where: {
          user_id: userId,
          is_completed: true,
          status: 'completed'
        },
        include: [
          {
            model: models.Group,
            as: 'group',
            attributes: [],
            include: [
              {
                model: models.Category,
                as: 'category',
                attributes: []
              }
            ]
          }
        ],
        group: ['category.name'],
        raw: true
      });
      
      const response = {
        code: 0,
        message: '获取成功',
        data: {
          today_unlocks: todayUnlocks,
          total_unlocks: totalUnlocks,
          by_category: statsByCategory.map(stat => ({
            category_name: stat.category_name || '未分类',
            unlock_count: parseInt(stat.unlock_count) || 0
          }))
        }
      };
      
      res.status(200).json(response);
      
    } catch (error) {
      next(error);
    }
  }
}

module.exports = UnlockController;