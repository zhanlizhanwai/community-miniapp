// src/routes/index.js - 路由入口

const express = require('express');
const router = express.Router();

// 导入各个路由模块
const authRoutes = require('./auth');
const categoryRoutes = require('./categories');
const groupRoutes = require('./groups');
const adRoutes = require('./ads');
const unlockRoutes = require('./unlock');
const adminRoutes = require('./admin');

// 健康检查（公共）
router.get('/health', (req, res) => {
  res.status(200).json({
    code: 0,
    message: '服务正常',
    timestamp: new Date().toISOString(),
    version: process.env.APP_VERSION || '1.0.0'
  });
});

// 版本信息（公共）
router.get('/version', (req, res) => {
  res.status(200).json({
    code: 0,
    data: {
      name: process.env.APP_NAME || '社群汇后端服务',
      version: process.env.APP_VERSION || '1.0.0',
      environment: process.env.NODE_ENV || 'development'
    }
  });
});

// 注册路由模块
router.use('/auth', authRoutes);          // 认证相关
router.use('/categories', categoryRoutes); // 分类相关
router.use('/groups', groupRoutes);       // 群组相关
router.use('/ads', adRoutes);             // 广告相关
router.use('/unlock', unlockRoutes);      // 解锁相关
router.use('/admin', adminRoutes);        // 管理后台

// 404处理（API层面）
router.use('*', (req, res) => {
  res.status(404).json({
    code: 404,
    message: 'API接口不存在',
    path: req.originalUrl
  });
});

module.exports = router;