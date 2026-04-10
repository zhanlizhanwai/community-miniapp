// src/controllers/categoryController.js - 分类控制器

const models = require('../models');
const logger = require('../utils/logger');
const { AppError, ValidationError, NotFoundError } = require('../middleware/errorHandler');

class CategoryController {
  /**
   * 获取所有分类
   */
  static async getAllCategories(req, res, next) {
    try {
      const { page = 1, pageSize = 50, is_active = true } = req.query;
      
      const offset = (parseInt(page) - 1) * parseInt(pageSize);
      const limit = parseInt(pageSize);
      
      // 构建查询条件
      const where = {};
      if (is_active !== undefined) {
        where.is_active = is_active === 'true' || is_active === true;
      }
      
      // 查询分类
      const { count, rows: categories } = await models.Category.findAndCountAll({
        where,
        attributes: ['id', 'name', 'description', 'icon', 'sort_order', 'created_at'],
        order: [['sort_order', 'ASC'], ['created_at', 'DESC']],
        offset,
        limit,
        include: [
          {
            model: models.Group,
            as: 'groups',
            attributes: ['id'],
            where: { is_active: true },
            required: false
          }
        ]
      });
      
      // 格式化响应数据
      const formattedCategories = categories.map(category => {
        const categoryJson = category.toJSON();
        return {
          id: categoryJson.id,
          name: categoryJson.name,
          description: categoryJson.description,
          icon: categoryJson.icon,
          sort_order: categoryJson.sort_order,
          group_count: categoryJson.groups ? categoryJson.groups.length : 0,
          created_at: categoryJson.created_at
        };
      });
      
      const response = {
        code: 0,
        message: '获取成功',
        data: {
          categories: formattedCategories,
          pagination: {
            page: parseInt(page),
            pageSize: parseInt(pageSize),
            total: count,
            totalPages: Math.ceil(count / limit)
          }
        }
      };
      
      logger.debug('获取分类列表成功', { count });
      res.status(200).json(response);
      
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * 获取分类详情
   */
  static async getCategoryById(req, res, next) {
    try {
      const { id } = req.params;
      
      if (!id) {
        throw new ValidationError('分类ID不能为空');
      }
      
      const category = await models.Category.findByPk(id, {
        attributes: ['id', 'name', 'description', 'icon', 'sort_order', 'is_active', 'created_at', 'updated_at']
      });
      
      if (!category) {
        throw new NotFoundError('分类不存在');
      }
      
      // 获取分类下的群组数量
      const groupCount = await models.Group.count({
        where: { category_id: id, is_active: true }
      });
      
      const response = {
        code: 0,
        message: '获取成功',
        data: {
          category: {
            ...category.toJSON(),
            group_count: groupCount
          }
        }
      };
      
      res.status(200).json(response);
      
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * 获取分类下的群组
   */
  static async getGroupsByCategory(req, res, next) {
    try {
      const { id } = req.params;
      const { 
        page = 1, 
        pageSize = 20, 
        sort_by = 'created_at', 
        sort_order = 'DESC',
        is_hot,
        is_recommended,
        region
      } = req.query;
      
      if (!id) {
        throw new ValidationError('分类ID不能为空');
      }
      
      // 验证分类是否存在
      const category = await models.Category.findByPk(id);
      if (!category) {
        throw new NotFoundError('分类不存在');
      }
      
      const offset = (parseInt(page) - 1) * parseInt(pageSize);
      const limit = parseInt(pageSize);
      
      // 构建查询条件
      const where = {
        category_id: id,
        is_active: true
      };
      
      if (is_hot !== undefined) {
        where.is_hot = is_hot === 'true' || is_hot === true;
      }
      
      if (is_recommended !== undefined) {
        where.is_recommended = is_recommended === 'true' || is_recommended === true;
      }
      
      if (region) {
        where.region = region;
      }
      
      // 排序
      const order = [];
      if (sort_by === 'member_count') {
        order.push(['member_count', sort_order.toUpperCase()]);
      } else if (sort_by === 'sort_order') {
        order.push(['sort_order', sort_order.toUpperCase()]);
      } else if (sort_by === 'created_at') {
        order.push(['created_at', sort_order.toUpperCase()]);
      } else {
        order.push(['sort_order', 'ASC'], ['created_at', 'DESC']);
      }
      
      // 查询群组
      const { count, rows: groups } = await models.Group.findAndCountAll({
        where,
        attributes: ['id', 'name', 'description', 'member_count', 'region', 'tags', 'is_hot', 'is_recommended', 'sort_order', 'created_at'],
        order,
        offset,
        limit,
        include: [
          {
            model: models.Category,
            as: 'category',
            attributes: ['id', 'name', 'icon']
          }
        ]
      });
      
      // 格式化响应数据
      const formattedGroups = groups.map(group => {
        const groupJson = group.toJSON();
        return {
          id: groupJson.id,
          name: groupJson.name,
          description: groupJson.description,
          member_count: groupJson.member_count,
          region: groupJson.region,
          tags: groupJson.tags ? groupJson.tags.split(',') : [],
          is_hot: groupJson.is_hot,
          is_recommended: groupJson.is_recommended,
          sort_order: groupJson.sort_order,
          category_name: groupJson.category ? groupJson.category.name : '',
          category_icon: groupJson.category ? groupJson.category.icon : '',
          created_at: groupJson.created_at
        };
      });
      
      const response = {
        code: 0,
        message: '获取成功',
        data: {
          category: {
            id: category.id,
            name: category.name,
            icon: category.icon
          },
          groups: formattedGroups,
          pagination: {
            page: parseInt(page),
            pageSize: parseInt(pageSize),
            total: count,
            totalPages: Math.ceil(count / limit)
          }
        }
      };
      
      logger.debug('获取分类群组成功', { categoryId: id, count });
      res.status(200).json(response);
      
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * 搜索分类
   */
  static async searchCategories(req, res, next) {
    try {
      const { keyword, page = 1, pageSize = 20 } = req.query;
      
      if (!keyword || keyword.trim() === '') {
        throw new ValidationError('搜索关键词不能为空');
      }
      
      const offset = (parseInt(page) - 1) * parseInt(pageSize);
      const limit = parseInt(pageSize);
      
      // 查询分类（模糊搜索）
      const { count, rows: categories } = await models.Category.findAndCountAll({
        where: {
          is_active: true,
          [models.Sequelize.Op.or]: [
            { name: { [models.Sequelize.Op.like]: `%${keyword}%` } },
            { description: { [models.Sequelize.Op.like]: `%${keyword}%` } }
          ]
        },
        attributes: ['id', 'name', 'description', 'icon', 'sort_order', 'created_at'],
        order: [['sort_order', 'ASC']],
        offset,
        limit
      });
      
      const response = {
        code: 0,
        message: '搜索成功',
        data: {
          categories: categories.map(category => category.toJSON()),
          pagination: {
            page: parseInt(page),
            pageSize: parseInt(pageSize),
            total: count,
            totalPages: Math.ceil(count / limit)
          }
        }
      };
      
      logger.debug('搜索分类成功', { keyword, count });
      res.status(200).json(response);
      
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * 获取热门分类
   */
  static async getHotCategories(req, res, next) {
    try {
      const { limit = 10 } = req.query;
      
      // 查询有最多群组的分类
      const categories = await models.Category.findAll({
        where: { is_active: true },
        attributes: [
          'id', 'name', 'description', 'icon', 'sort_order',
          [models.Sequelize.fn('COUNT', models.Sequelize.col('groups.id')), 'group_count']
        ],
        include: [
          {
            model: models.Group,
            as: 'groups',
            attributes: [],
            where: { is_active: true },
            required: false
          }
        ],
        group: ['Category.id'],
        order: [
          [models.Sequelize.literal('group_count'), 'DESC'],
          ['sort_order', 'ASC']
        ],
        limit: parseInt(limit)
      });
      
      const response = {
        code: 0,
        message: '获取成功',
        data: {
          categories: categories.map(category => {
            const categoryJson = category.toJSON();
            return {
              id: categoryJson.id,
              name: categoryJson.name,
              description: categoryJson.description,
              icon: categoryJson.icon,
              sort_order: categoryJson.sort_order,
              group_count: parseInt(categoryJson.group_count) || 0
            };
          })
        }
      };
      
      logger.debug('获取热门分类成功', { count: categories.length });
      res.status(200).json(response);
      
    } catch (error) {
      next(error);
    }
  }
}

module.exports = CategoryController;