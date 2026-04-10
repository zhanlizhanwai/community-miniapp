// src/controllers/adController.js - 广告控制器

const models = require('../models');
const logger = require('../utils/logger');
const { AppError, ValidationError, NotFoundError } = require('../middleware/errorHandler');

class AdController {
  /**
   * 获取所有广告
   */
  static async getAllAds(req, res, next) {
    try {
      const { 
        page = 1, 
        pageSize = 20,
        ad_type,
        is_active = true
      } = req.query;
      
      const offset = (parseInt(page) - 1) * parseInt(pageSize);
      const limit = parseInt(pageSize);
      
      // 构建查询条件
      const where = {};
      
      if (is_active !== undefined) {
        where.is_active = is_active === 'true' || is_active === true;
      }
      
      if (ad_type) {
        where.ad_type = ad_type;
      }
      
      // 检查广告是否在有效期内
      const now = new Date();
      where[models.Sequelize.Op.and] = [
        {
          [models.Sequelize.Op.or]: [
            { start_date: null },
            { start_date: { [models.Sequelize.Op.lte]: now } }
          ]
        },
        {
          [models.Sequelize.Op.or]: [
            { end_date: null },
            { end_date: { [models.Sequelize.Op.gte]: now } }
          ]
        }
      ];
      
      // 查询广告
      const { count, rows: ads } = await models.Ad.findAndCountAll({
        where,
        attributes: ['id', 'ad_unit_id', 'title', 'description', 'ad_type', 'advertiser', 'weight', 'show_count', 'click_count', 'start_date', 'end_date', 'is_active', 'sort_order', 'created_at'],
        order: [['sort_order', 'ASC'], ['weight', 'DESC'], ['created_at', 'DESC']],
        offset,
        limit
      });
      
      const response = {
        code: 0,
        message: '获取成功',
        data: {
          ads: ads.map(ad => ad.toJSON()),
          pagination: {
            page: parseInt(page),
            pageSize: parseInt(pageSize),
            total: count,
            totalPages: Math.ceil(count / limit)
          }
        }
      };
      
      logger.debug('获取广告列表成功', { count });
      res.status(200).json(response);
      
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * 获取可用的激励广告
   */
  static async getAvailableRewardAds(req, res, next) {
    try {
      const { limit = 5 } = req.query;
      
      const now = new Date();
      
      // 查询可用的激励广告
      const ads = await models.Ad.findAll({
        where: {
          is_active: true,
          ad_type: 'rewarded',
          [models.Sequelize.Op.and]: [
            {
              [models.Sequelize.Op.or]: [
                { start_date: null },
                { start_date: { [models.Sequelize.Op.lte]: now } }
              ]
            },
            {
              [models.Sequelize.Op.or]: [
                { end_date: null },
                { end_date: { [models.Sequelize.Op.gte]: now } }
              ]
            }
          ]
        },
        attributes: ['id', 'ad_unit_id', 'title', 'description', 'ad_type', 'advertiser', 'weight', 'show_count', 'click_count'],
        order: [
          ['weight', 'DESC'],
          ['sort_order', 'ASC'],
          [models.Sequelize.literal('RAND()')] // 随机排序增加多样性
        ],
        limit: parseInt(limit)
      });
      
      // 更新展示次数（异步）
      if (ads.length > 0) {
        const adIds = ads.map(ad => ad.id);
        models.Ad.increment('show_count', {
          by: 1,
          where: { id: adIds },
          silent: true // 不触发钩子
        }).catch(error => {
          logger.error('更新广告展示次数失败:', error);
        });
      }
      
      const response = {
        code: 0,
        message: '获取成功',
        data: {
          ads: ads.map(ad => ad.toJSON())
        }
      };
      
      logger.ad('get_available', { count: ads.length });
      res.status(200).json(response);
      
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * 获取广告详情
   */
  static async getAdById(req, res, next) {
    try {
      const { id } = req.params;
      
      if (!id) {
        throw new ValidationError('广告ID不能为空');
      }
      
      const ad = await models.Ad.findByPk(id, {
        attributes: ['id', 'ad_unit_id', 'title', 'description', 'ad_type', 'advertiser', 'weight', 'show_count', 'click_count', 'start_date', 'end_date', 'is_active', 'sort_order', 'created_at', 'updated_at']
      });
      
      if (!ad) {
        throw new NotFoundError('广告不存在');
      }
      
      const response = {
        code: 0,
        message: '获取成功',
        data: {
          ad: ad.toJSON()
        }
      };
      
      res.status(200).json(response);
      
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * 记录广告点击
   */
  static async recordAdClick(req, res, next) {
    try {
      const { id } = req.params;
      
      if (!id) {
        throw new ValidationError('广告ID不能为空');
      }
      
      // 更新点击次数
      const [affectedRows] = await models.Ad.increment('click_count', {
        by: 1,
        where: { id }
      });
      
      if (affectedRows === 0) {
        throw new NotFoundError('广告不存在');
      }
      
      logger.ad('click', { adId: id });
      
      const response = {
        code: 0,
        message: '记录成功'
      };
      
      res.status(200).json(response);
      
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * 开始观看广告
   */
  static async startAdWatch(req, res, next) {
    try {
      const { ad_id, group_id } = req.body;
      const userId = req.user.userId;
      
      if (!ad_id || !group_id) {
        throw new ValidationError('广告ID和群组ID不能为空');
      }
      
      // 验证广告是否存在且可用
      const ad = await models.Ad.findByPk(ad_id, {
        where: { is_active: true, ad_type: 'rewarded' }
      });
      
      if (!ad) {
        throw new NotFoundError('广告不存在或不可用');
      }
      
      // 验证群组是否存在
      const group = await models.Group.findByPk(group_id, {
        where: { is_active: true }
      });
      
      if (!group) {
        throw new NotFoundError('群组不存在');
      }
      
      // 检查用户是否已解锁该群组
      const existingRecord = await models.UnlockRecord.findOne({
        where: {
          user_id: userId,
          group_id: group_id,
          is_completed: true
        }
      });
      
      if (existingRecord) {
        throw new AppError('您已解锁该群组', 400);
      }
      
      // 创建解锁记录（初始状态）
      const unlockRecord = await models.UnlockRecord.create({
        user_id: userId,
        group_id: group_id,
        ad_id: ad_id,
        watched_duration: 0,
        is_completed: false,
        status: 'pending',
        created_at: new Date()
      });
      
      logger.ad('start_watch', { 
        userId, 
        adId: ad_id, 
        groupId: group_id,
        recordId: unlockRecord.id 
      });
      
      const response = {
        code: 0,
        message: '开始观看广告',
        data: {
          watch_id: unlockRecord.id,
          ad: {
            id: ad.id,
            ad_unit_id: ad.ad_unit_id,
            title: ad.title
          },
          group: {
            id: group.id,
            name: group.name
          }
        }
      };
      
      res.status(200).json(response);
      
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * 完成广告观看
   */
  static async completeAdWatch(req, res, next) {
    try {
      const { watch_id } = req.body;
      const userId = req.user.userId;
      
      if (!watch_id) {
        throw new ValidationError('观看记录ID不能为空');
      }
      
      // 查找解锁记录
      const unlockRecord = await models.UnlockRecord.findByPk(watch_id, {
        include: [
          {
            model: models.Ad,
            as: 'ad',
            attributes: ['id', 'ad_unit_id', 'title']
          },
          {
            model: models.Group,
            as: 'group',
            attributes: ['id', 'name', 'qr_code_url', 'qr_code_key']
          }
        ]
      });
      
      if (!unlockRecord) {
        throw new NotFoundError('观看记录不存在');
      }
      
      // 验证记录所属用户
      if (unlockRecord.user_id !== userId) {
        throw new UnauthorizedError('无权操作此记录');
      }
      
      // 检查记录状态
      if (unlockRecord.is_completed) {
        throw new AppError('广告观看已完成', 400);
      }
      
      if (unlockRecord.status === 'failed') {
        throw new AppError('广告观看失败，请重试', 400);
      }
      
      // 更新记录为已完成
      unlockRecord.is_completed = true;
      unlockRecord.status = 'completed';
      unlockRecord.unlocked_at = new Date();
      unlockRecord.watched_duration = 30; // 假设观看时长为30秒
      
      // 生成访问令牌（有效期15分钟）
      const token = require('crypto').randomBytes(32).toString('hex');
      unlockRecord.token = token;
      unlockRecord.token_expire_at = new Date(Date.now() + 15 * 60 * 1000);
      
      await unlockRecord.save();
      
      // 更新广告展示次数
      await models.Ad.increment('show_count', {
        by: 1,
        where: { id: unlockRecord.ad_id }
      });
      
      logger.ad('complete_watch', { 
        userId, 
        adId: unlockRecord.ad_id, 
        groupId: unlockRecord.group_id,
        recordId: unlockRecord.id 
      });
      
      const response = {
        code: 0,
        message: '广告观看完成',
        data: {
          watch_id: unlockRecord.id,
          is_completed: true,
          unlocked_at: unlockRecord.unlocked_at,
          token: token,
          token_expire_at: unlockRecord.token_expire_at,
          group: {
            id: unlockRecord.group.id,
            name: unlockRecord.group.name
          }
        }
      };
      
      res.status(200).json(response);
      
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * 获取广告统计数据
   */
  static async getAdStats(req, res, next) {
    try {
      const { start_date, end_date } = req.query;
      
      // 构建日期条件
      const dateCondition = {};
      if (start_date) {
        dateCondition[models.Sequelize.Op.gte] = new Date(start_date);
      }
      if (end_date) {
        dateCondition[models.Sequelize.Op.lte] = new Date(end_date);
      }
      
      // 总展示次数
      const totalShows = await models.Ad.sum('show_count', {
        where: start_date || end_date ? { created_at: dateCondition } : {}
      }) || 0;
      
      // 总点击次数
      const totalClicks = await models.Ad.sum('click_count', {
        where: start_date || end_date ? { created_at: dateCondition } : {}
      }) || 0;
      
      // 广告总数
      const totalAds = await models.Ad.count({
        where: start_date || end_date ? { created_at: dateCondition } : {}
      });
      
      // 活跃广告数
      const activeAds = await models.Ad.count({
        where: {
          is_active: true,
          ...(start_date || end_date ? { created_at: dateCondition } : {})
        }
      });
      
      // 按类型统计
      const statsByType = await models.Ad.findAll({
        attributes: [
          'ad_type',
          [models.Sequelize.fn('COUNT', models.Sequelize.col('id')), 'ad_count'],
          [models.Sequelize.fn('SUM', models.Sequelize.col('show_count')), 'total_shows'],
          [models.Sequelize.fn('SUM', models.Sequelize.col('click_count')), 'total_clicks']
        ],
        where: start_date || end_date ? { created_at: dateCondition } : {},
        group: ['ad_type'],
        raw: true
      });
      
      const response = {
        code: 0,
        message: '获取成功',
        data: {
          overview: {
            total_ads: totalAds,
            active_ads: activeAds,
            total_shows: totalShows,
            total_clicks: totalClicks,
            click_rate: totalShows > 0 ? (totalClicks / totalShows * 100).toFixed(2) + '%' : '0%'
          },
          by_type: statsByType.map(stat => ({
            ad_type: stat.ad_type,
            ad_count: parseInt(stat.ad_count) || 0,
            total_shows: parseInt(stat.total_shows) || 0,
            total_clicks: parseInt(stat.total_clicks) || 0,
            click_rate: stat.total_shows > 0 
              ? ((parseInt(stat.total_clicks) || 0) / parseInt(stat.total_shows) * 100).toFixed(2) + '%' 
              : '0%'
          }))
        }
      };
      
      logger.ad('get_stats', { start_date, end_date });
      res.status(200).json(response);
      
    } catch (error) {
      next(error);
    }
  }
}

module.exports = AdController;