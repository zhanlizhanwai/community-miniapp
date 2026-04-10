// src/routes/admin.js - 管理后台路由

const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const JWTService = require('../utils/jwt');
const models = require('../models');
const logger = require('../utils/logger');
const { authenticateAdmin } = require('../middleware/auth');
const { ValidationError, NotFoundError, UnauthorizedError } = require('../middleware/errorHandler');

/**
 * @route POST /api/admin/login
 * @desc 管理员登录
 * @access Public
 */
router.post('/login', async (req, res, next) => {
  try {
    const { username, password } = req.body;
    
    if (!username || !password) {
      throw new ValidationError('用户名和密码不能为空');
    }
    
    // 查询管理员（这里简化处理，实际应该有单独的管理员表）
    const adminUsername = process.env.ADMIN_USERNAME || 'admin';
    const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
    
    if (username !== adminUsername) {
      throw new UnauthorizedError('用户名或密码错误');
    }
    
    // 验证密码（实际应该从数据库获取并比对hash）
    if (password !== adminPassword) {
      throw new UnauthorizedError('用户名或密码错误');
    }
    
    // 生成token
    const token = JWTService.generateAdminToken({
      id: 1,
      username: adminUsername
    });
    
    logger.info('管理员登录成功', { username });
    
    res.status(200).json({
      code: 0,
      message: '登录成功',
      data: {
        token,
        admin: {
          id: 1,
          username: adminUsername
        }
      }
    });
    
  } catch (error) {
    next(error);
  }
});

/**
 * @route GET /api/admin/check
 * @desc 检查管理员登录状态
 * @access Private
 */
router.get('/check', authenticateAdmin, (req, res) => {
  res.status(200).json({
    code: 0,
    message: '已登录',
    data: {
      admin: req.user
    }
  });
});

/**
 * @route GET /api/admin/stats
 * @desc 获取统计数据
 * @access Private
 */
router.get('/stats', authenticateAdmin, async (req, res, next) => {
  try {
    // 总用户数
    const totalUsers = await models.User.count();
    
    // 今日新增用户
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayNewUsers = await models.User.count({
      where: { created_at: { [models.Sequelize.Op.gte]: today } }
    });
    
    // 总群组数
    const totalGroups = await models.Group.count();
    
    // 活跃群组数
    const activeGroups = await models.Group.count({
      where: { is_active: true }
    });
    
    // 总分类数
    const totalCategories = await models.Category.count();
    
    // 总解锁次数
    const totalUnlocks = await models.UnlockRecord.count({
      where: { is_completed: true }
    });
    
    // 今日解锁次数
    const todayUnlocks = await models.UnlockRecord.count({
      where: {
        is_completed: true,
        created_at: { [models.Sequelize.Op.gte]: today }
      }
    });
    
    // 总广告展示次数
    const totalAdShows = await models.Ad.sum('show_count') || 0;
    
    // 总广告点击次数
    const totalAdClicks = await models.Ad.sum('click_count') || 0;
    
    // 近7天用户增长趋势
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      
      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);
      
      const count = await models.User.count({
        where: {
          created_at: {
            [models.Sequelize.Op.gte]: date,
            [models.Sequelize.Op.lt]: nextDate
          }
        }
      });
      
      last7Days.push({
        date: date.toISOString().split('T')[0],
        count
      });
    }
    
    // 近7天解锁趋势
    const unlockTrend = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      
      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);
      
      const count = await models.UnlockRecord.count({
        where: {
          is_completed: true,
          created_at: {
            [models.Sequelize.Op.gte]: date,
            [models.Sequelize.Op.lt]: nextDate
          }
        }
      });
      
      unlockTrend.push({
        date: date.toISOString().split('T')[0],
        count
      });
    }
    
    res.status(200).json({
      code: 0,
      message: '获取成功',
      data: {
        overview: {
          total_users: totalUsers,
          today_new_users: todayNewUsers,
          total_groups: totalGroups,
          active_groups: activeGroups,
          total_categories: totalCategories,
          total_unlocks: totalUnlocks,
          today_unlocks: todayUnlocks,
          total_ad_shows: totalAdShows,
          total_ad_clicks: totalAdClicks,
          ad_click_rate: totalAdShows > 0 
            ? ((totalAdClicks / totalAdShows) * 100).toFixed(2) + '%' 
            : '0%'
        },
        trends: {
          user_growth: last7Days,
          unlock_trend: unlockTrend
        }
      }
    });
    
  } catch (error) {
    next(error);
  }
});

/**
 * @route GET /api/admin/users
 * @desc 获取用户列表
 * @access Private
 */
router.get('/users', authenticateAdmin, async (req, res, next) => {
  try {
    const { page = 1, pageSize = 20, keyword } = req.query;
    
    const offset = (parseInt(page) - 1) * parseInt(pageSize);
    const limit = parseInt(pageSize);
    
    // 构建查询条件
    const where = {};
    if (keyword) {
      where[models.Sequelize.Op.or] = [
        { nickname: { [models.Sequelize.Op.like]: `%${keyword}%` } },
        { openid: { [models.Sequelize.Op.like]: `%${keyword}%` } }
      ];
    }
    
    const { count, rows: users } = await models.User.findAndCountAll({
      where,
      attributes: ['id', 'openid', 'nickname', 'avatar_url', 'login_count', 'last_login_at', 'is_active', 'created_at'],
      order: [['created_at', 'DESC']],
      offset,
      limit
    });
    
    res.status(200).json({
      code: 0,
      message: '获取成功',
      data: {
        users: users.map(user => user.toJSON()),
        pagination: {
          page: parseInt(page),
          pageSize: parseInt(pageSize),
          total: count,
          totalPages: Math.ceil(count / limit)
        }
      }
    });
    
  } catch (error) {
    next(error);
  }
});

/**
 * @route POST /api/admin/categories
 * @desc 创建分类
 * @access Private
 */
router.post('/categories', authenticateAdmin, async (req, res, next) => {
  try {
    const { name, description, icon, sort_order } = req.body;
    
    if (!name) {
      throw new ValidationError('分类名称不能为空');
    }
    
    const category = await models.Category.create({
      name,
      description,
      icon,
      sort_order: sort_order || 0,
      is_active: true
    });
    
    logger.info('创建分类成功', { categoryId: category.id, name });
    
    res.status(201).json({
      code: 0,
      message: '创建成功',
      data: {
        category: category.toJSON()
      }
    });
    
  } catch (error) {
    next(error);
  }
});

/**
 * @route PUT /api/admin/categories/:id
 * @desc 更新分类
 * @access Private
 */
router.put('/categories/:id', authenticateAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, description, icon, sort_order, is_active } = req.body;
    
    const category = await models.Category.findByPk(id);
    
    if (!category) {
      throw new NotFoundError('分类不存在');
    }
    
    if (name !== undefined) category.name = name;
    if (description !== undefined) category.description = description;
    if (icon !== undefined) category.icon = icon;
    if (sort_order !== undefined) category.sort_order = sort_order;
    if (is_active !== undefined) category.is_active = is_active;
    
    await category.save();
    
    logger.info('更新分类成功', { categoryId: id });
    
    res.status(200).json({
      code: 0,
      message: '更新成功',
      data: {
        category: category.toJSON()
      }
    });
    
  } catch (error) {
    next(error);
  }
});

/**
 * @route DELETE /api/admin/categories/:id
 * @desc 删除分类
 * @access Private
 */
router.delete('/categories/:id', authenticateAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    
    const category = await models.Category.findByPk(id);
    
    if (!category) {
      throw new NotFoundError('分类不存在');
    }
    
    // 检查分类下是否有群组
    const groupCount = await models.Group.count({
      where: { category_id: id }
    });
    
    if (groupCount > 0) {
      throw new ValidationError(`该分类下还有${groupCount}个群组，无法删除`);
    }
    
    await category.destroy();
    
    logger.info('删除分类成功', { categoryId: id });
    
    res.status(200).json({
      code: 0,
      message: '删除成功'
    });
    
  } catch (error) {
    next(error);
  }
});

/**
 * @route POST /api/admin/groups
 * @desc 创建群组
 * @access Private
 */
router.post('/groups', authenticateAdmin, async (req, res, next) => {
  try {
    const { 
      category_id, 
      name, 
      description, 
      qr_code_url, 
      member_count, 
      region, 
      tags, 
      is_hot, 
      is_recommended,
      sort_order 
    } = req.body;
    
    if (!category_id || !name) {
      throw new ValidationError('分类ID和群组名称不能为空');
    }
    
    // 验证分类是否存在
    const category = await models.Category.findByPk(category_id);
    if (!category) {
      throw new NotFoundError('分类不存在');
    }
    
    // 生成二维码密钥
    const qr_code_key = require('crypto').randomBytes(16).toString('hex');
    
    const group = await models.Group.create({
      category_id,
      name,
      description,
      qr_code_url,
      qr_code_key,
      member_count: member_count || 0,
      region: region || '全国',
      tags,
      is_hot: is_hot || false,
      is_recommended: is_recommended || false,
      is_active: true,
      sort_order: sort_order || 0
    });
    
    logger.info('创建群组成功', { groupId: group.id, name });
    
    res.status(201).json({
      code: 0,
      message: '创建成功',
      data: {
        group: group.toJSON()
      }
    });
    
  } catch (error) {
    next(error);
  }
});

/**
 * @route PUT /api/admin/groups/:id
 * @desc 更新群组
 * @access Private
 */
router.put('/groups/:id', authenticateAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    const group = await models.Group.findByPk(id);
    
    if (!group) {
      throw new NotFoundError('群组不存在');
    }
    
    // 更新字段
    const allowedFields = [
      'category_id', 'name', 'description', 'qr_code_url', 
      'member_count', 'region', 'tags', 'is_hot', 'is_recommended', 
      'is_active', 'sort_order'
    ];
    
    allowedFields.forEach(field => {
      if (updates[field] !== undefined) {
        group[field] = updates[field];
      }
    });
    
    await group.save();
    
    logger.info('更新群组成功', { groupId: id });
    
    res.status(200).json({
      code: 0,
      message: '更新成功',
      data: {
        group: group.toJSON()
      }
    });
    
  } catch (error) {
    next(error);
  }
});

/**
 * @route DELETE /api/admin/groups/:id
 * @desc 删除群组
 * @access Private
 */
router.delete('/groups/:id', authenticateAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    
    const group = await models.Group.findByPk(id);
    
    if (!group) {
      throw new NotFoundError('群组不存在');
    }
    
    await group.destroy();
    
    logger.info('删除群组成功', { groupId: id });
    
    res.status(200).json({
      code: 0,
      message: '删除成功'
    });
    
  } catch (error) {
    next(error);
  }
});

/**
 * @route POST /api/admin/ads
 * @desc 创建广告
 * @access Private
 */
router.post('/ads', authenticateAdmin, async (req, res, next) => {
  try {
    const { 
      ad_unit_id, 
      title, 
      description, 
      ad_type, 
      advertiser, 
      weight, 
      start_date, 
      end_date,
      sort_order 
    } = req.body;
    
    if (!ad_unit_id || !title) {
      throw new ValidationError('广告位ID和标题不能为空');
    }
    
    const ad = await models.Ad.create({
      ad_unit_id,
      title,
      description,
      ad_type: ad_type || 'rewarded',
      advertiser,
      weight: weight || 1,
      start_date,
      end_date,
      is_active: true,
      sort_order: sort_order || 0
    });
    
    logger.info('创建广告成功', { adId: ad.id, title });
    
    res.status(201).json({
      code: 0,
      message: '创建成功',
      data: {
        ad: ad.toJSON()
      }
    });
    
  } catch (error) {
    next(error);
  }
});

/**
 * @route PUT /api/admin/ads/:id
 * @desc 更新广告
 * @access Private
 */
router.put('/ads/:id', authenticateAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    const ad = await models.Ad.findByPk(id);
    
    if (!ad) {
      throw new NotFoundError('广告不存在');
    }
    
    // 更新字段
    const allowedFields = [
      'ad_unit_id', 'title', 'description', 'ad_type', 'advertiser',
      'weight', 'start_date', 'end_date', 'is_active', 'sort_order'
    ];
    
    allowedFields.forEach(field => {
      if (updates[field] !== undefined) {
        ad[field] = updates[field];
      }
    });
    
    await ad.save();
    
    logger.info('更新广告成功', { adId: id });
    
    res.status(200).json({
      code: 0,
      message: '更新成功',
      data: {
        ad: ad.toJSON()
      }
    });
    
  } catch (error) {
    next(error);
  }
});

/**
 * @route DELETE /api/admin/ads/:id
 * @desc 删除广告
 * @access Private
 */
router.delete('/ads/:id', authenticateAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    
    const ad = await models.Ad.findByPk(id);
    
    if (!ad) {
      throw new NotFoundError('广告不存在');
    }
    
    await ad.destroy();
    
    logger.info('删除广告成功', { adId: id });
    
    res.status(200).json({
      code: 0,
      message: '删除成功'
    });
    
  } catch (error) {
    next(error);
  }
});

/**
 * @route GET /api/admin/test
 * @desc 测试接口
 * @access Public
 */
router.get('/test', (req, res) => {
  if (process.env.NODE_ENV === 'development') {
    res.status(200).json({
      code: 0,
      message: '管理后台服务正常',
      timestamp: new Date().toISOString(),
      endpoints: [
        'POST /api/admin/login - 管理员登录',
        'GET /api/admin/check - 检查登录状态',
        'GET /api/admin/stats - 获取统计数据',
        'GET /api/admin/users - 获取用户列表',
        'POST /api/admin/categories - 创建分类',
        'PUT /api/admin/categories/:id - 更新分类',
        'DELETE /api/admin/categories/:id - 删除分类',
        'POST /api/admin/groups - 创建群组',
        'PUT /api/admin/groups/:id - 更新群组',
        'DELETE /api/admin/groups/:id - 删除群组',
        'POST /api/admin/ads - 创建广告',
        'PUT /api/admin/ads/:id - 更新广告',
        'DELETE /api/admin/ads/:id - 删除广告'
      ]
    });
  } else {
    res.status(404).json({
      code: 404,
      message: '接口不存在'
    });
  }
});

module.exports = router;