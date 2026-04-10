// src/routes/ads.js - 广告路由

const express = require('express');
const router = express.Router();
const AdController = require('../controllers/adController');
const { authenticate } = require('../middleware/auth');

/**
 * @route GET /api/ads
 * @desc 获取所有广告
 * @access Public
 */
router.get('/', AdController.getAllAds);

/**
 * @route GET /api/ads/rewarded
 * @desc 获取可用的激励广告
 * @access Public
 */
router.get('/rewarded', AdController.getAvailableRewardAds);

/**
 * @route GET /api/ads/stats
 * @desc 获取广告统计数据
 * @access Public
 */
router.get('/stats', AdController.getAdStats);

/**
 * @route GET /api/ads/:id
 * @desc 获取广告详情
 * @access Public
 */
router.get('/:id', AdController.getAdById);

/**
 * @route POST /api/ads/:id/click
 * @desc 记录广告点击
 * @access Public
 */
router.post('/:id/click', AdController.recordAdClick);

/**
 * @route POST /api/ads/start-watch
 * @desc 开始观看广告
 * @access Private
 */
router.post('/start-watch', authenticate, AdController.startAdWatch);

/**
 * @route POST /api/ads/complete-watch
 * @desc 完成广告观看
 * @access Private
 */
router.post('/complete-watch', authenticate, AdController.completeAdWatch);

/**
 * @route GET /api/ads/test
 * @desc 测试接口（开发环境）
 * @access Public
 */
router.get('/test', (req, res) => {
  if (process.env.NODE_ENV === 'development') {
    res.status(200).json({
      code: 0,
      message: '广告服务正常',
      timestamp: new Date().toISOString(),
      endpoints: [
        'GET /api/ads - 获取所有广告',
        'GET /api/ads/rewarded - 获取可用的激励广告',
        'GET /api/ads/stats - 获取广告统计数据',
        'GET /api/ads/:id - 获取广告详情',
        'POST /api/ads/:id/click - 记录广告点击',
        'POST /api/ads/start-watch - 开始观看广告（需登录）',
        'POST /api/ads/complete-watch - 完成广告观看（需登录）'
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