// src/routes/groups.js - 群组路由

const express = require('express');
const router = express.Router();
const GroupController = require('../controllers/groupController');
const { optionalAuthenticate } = require('../middleware/auth');

/**
 * @route GET /api/groups
 * @desc 获取所有群组
 * @access Public
 */
router.get('/', GroupController.getAllGroups);

/**
 * @route GET /api/groups/hot
 * @desc 获取热门群组
 * @access Public
 */
router.get('/hot', GroupController.getHotGroups);

/**
 * @route GET /api/groups/recommended
 * @desc 获取推荐群组
 * @access Public
 */
router.get('/recommended', GroupController.getRecommendedGroups);

/**
 * @route GET /api/groups/search
 * @desc 搜索群组
 * @access Public
 */
router.get('/search', GroupController.searchGroups);

/**
 * @route GET /api/groups/regions
 * @desc 获取地区群组统计
 * @access Public
 */
router.get('/regions', GroupController.getRegionStats);

/**
 * @route GET /api/groups/:id
 * @desc 获取群组详情
 * @access Public
 */
router.get('/:id', optionalAuthenticate, GroupController.getGroupById);

/**
 * @route GET /api/groups/test
 * @desc 测试接口（开发环境）
 * @access Public
 */
router.get('/test', (req, res) => {
  if (process.env.NODE_ENV === 'development') {
    res.status(200).json({
      code: 0,
      message: '群组服务正常',
      timestamp: new Date().toISOString(),
      endpoints: [
        'GET /api/groups - 获取所有群组',
        'GET /api/groups/hot - 获取热门群组',
        'GET /api/groups/recommended - 获取推荐群组',
        'GET /api/groups/search?keyword=xxx - 搜索群组',
        'GET /api/groups/regions - 获取地区统计',
        'GET /api/groups/:id - 获取群组详情'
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