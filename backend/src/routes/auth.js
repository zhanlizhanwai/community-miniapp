// src/routes/auth.js - 认证路由

const express = require('express');
const router = express.Router();
const AuthController = require('../controllers/authController');
const { authenticate, refreshTokenIfNeeded } = require('../middleware/auth');

/**
 * @route POST /api/auth/login
 * @desc 微信登录
 * @access Public
 */
router.post('/login', AuthController.wechatLogin);

/**
 * @route POST /api/auth/refresh-token
 * @desc 刷新令牌
 * @access Public（需要旧令牌）
 */
router.post('/refresh-token', AuthController.refreshToken);

/**
 * @route GET /api/auth/profile
 * @desc 获取用户信息
 * @access Private
 */
router.get('/profile', authenticate, refreshTokenIfNeeded, AuthController.getUserInfo);

/**
 * @route PUT /api/auth/profile
 * @desc 更新用户信息
 * @access Private
 */
router.put('/profile', authenticate, refreshTokenIfNeeded, AuthController.updateUserInfo);

/**
 * @route POST /api/auth/logout
 * @desc 退出登录
 * @access Private
 */
router.post('/logout', authenticate, AuthController.logout);

/**
 * @route GET /api/auth/check
 * @desc 检查登录状态
 * @access Private
 */
router.get('/check', authenticate, refreshTokenIfNeeded, AuthController.checkAuth);

/**
 * @route GET /api/auth/test
 * @desc 测试接口（开发环境）
 * @access Public
 */
router.get('/test', (req, res) => {
  if (process.env.NODE_ENV === 'development') {
    res.status(200).json({
      code: 0,
      message: '认证服务正常',
      timestamp: new Date().toISOString(),
      endpoints: [
        'POST /api/auth/login - 微信登录',
        'POST /api/auth/refresh-token - 刷新令牌',
        'GET /api/auth/profile - 获取用户信息',
        'PUT /api/auth/profile - 更新用户信息',
        'POST /api/auth/logout - 退出登录',
        'GET /api/auth/check - 检查登录状态'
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