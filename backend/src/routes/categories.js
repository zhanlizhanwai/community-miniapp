// src/routes/categories.js - 分类路由

const express = require('express');
const router = express.Router();
const CategoryController = require('../controllers/categoryController');
const { optionalAuthenticate } = require('../middleware/auth');

/**
 * @route GET /api/categories
 * @desc 获取所有分类
 * @access Public
 */
router.get('/', CategoryController.getAllCategories);

/**
 * @route GET /api/categories/hot
 * @desc 获取热门分类
 * @access Public
 */
router.get('/hot', CategoryController.getHotCategories);

/**
 * @route GET /api/categories/search
 * @desc 搜索分类
 * @access Public
 */
router.get('/search', CategoryController.searchCategories);

/**
 * @route GET /api/categories/:id
 * @desc 获取分类详情
 * @access Public
 */
router.get('/:id', CategoryController.getCategoryById);

/**
 * @route GET /api/categories/:id/groups
 * @desc 获取分类下的群组
 * @access Public
 */
router.get('/:id/groups', optionalAuthenticate, CategoryController.getGroupsByCategory);

/**
 * @route GET /api/categories/test
 * @desc 测试接口（开发环境）
 * @access Public
 */
router.get('/test', (req, res) => {
  if (process.env.NODE_ENV === 'development') {
    res.status(200).json({
      code: 0,
      message: '分类服务正常',
      timestamp: new Date().toISOString(),
      endpoints: [
        'GET /api/categories - 获取所有分类',
        'GET /api/categories/hot - 获取热门分类',
        'GET /api/categories/search?keyword=xxx - 搜索分类',
        'GET /api/categories/:id - 获取分类详情',
        'GET /api/categories/:id/groups - 获取分类下的群组'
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