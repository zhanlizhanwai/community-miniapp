// src/routes/unlock.js - 解锁路由

const express = require('express');
const router = express.Router();
const UnlockController = require('../controllers/unlockController');
const { authenticate } = require('../middleware/auth');

/**
 * @route GET /api/unlock/records
 * @desc 获取用户的解锁记录
 * @access Private
 */
router.get('/records', authenticate, UnlockController.getUserUnlockRecords);

/**
 * @route GET /api/unlock/stats
 * @desc 获取解锁统计数据
 * @access Private
 */
router.get('/stats', authenticate, UnlockController.getUnlockStats);

/**
 * @route GET /api/unlock/verify/:group_id
 * @desc 验证解锁状态
 * @access Private
 */
router.get('/verify/:group_id', authenticate, UnlockController.verifyUnlockStatus);

/**
 * @route GET /api/unlock/qrcode/:group_id
 * @desc 获取解锁的二维码
 * @access Private
 */
router.get('/qrcode/:group_id', authenticate, UnlockController.getUnlockedQrCode);

/**
 * @route POST /api/unlock/token/:group_id
 * @desc 生成新的访问令牌
 * @access Private
 */
router.post('/token/:group_id', authenticate, UnlockController.generateNewToken);

/**
 * @route GET /api/unlock/test
 * @desc 测试接口（开发环境）
 * @access Public
 */
router.get('/test', (req, res) => {
  if (process.env.NODE_ENV === 'development') {
    res.status(200).json({
      code: 0,
      message: '解锁服务正常',
      timestamp: new Date().toISOString(),
      endpoints: [
        'GET /api/unlock/records - 获取用户的解锁记录（需登录）',
        'GET /api/unlock/stats - 获取解锁统计数据（需登录）',
        'GET /api/unlock/verify/:group_id - 验证解锁状态（需登录）',
        'GET /api/unlock/qrcode/:group_id - 获取解锁的二维码（需登录）',
        'POST /api/unlock/token/:group_id - 生成新的访问令牌（需登录）'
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