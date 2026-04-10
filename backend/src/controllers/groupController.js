// src/controllers/groupController.js - 群组控制器

const models = require('../models');
const logger = require('../utils/logger');
const { AppError, ValidationError, NotFoundError, UnauthorizedError } = require('../middleware/errorHandler');

class GroupController {
  /**
   * 获取所有群组
   */
  static async getAllGroups(req, res, next) {
    try {
      const { 
        page = 1, 
        pageSize = 20, 
        category_id,
        region,
        is_hot,
        is_recommended,
        sort_by = 'created_at',
        sort_order = 'DESC'
      } = req.query;
      
      const offset = (parseInt(page) - 1) * parseInt(pageSize);
      const limit = parseInt(pageSize);
      
      // 构建查询条件
      const where = { is_active: true };
      
      if (category_id) {
        where.category_id = category_id;
      }
      
      if (region) {
        where.region = region;
      }
      
      if (is_hot !== undefined) {
        where.is_hot = is_hot === 'true' || is_hot === true;
      }
      
      if (is_recommended !== undefined) {
        where.is_recommended = is_recommended === 'true' || is_recommended === true;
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
          groups: formattedGroups,
          pagination: {
            page: parseInt(page),
            pageSize: parseInt(pageSize),
            total: count,
            totalPages: Math.ceil(count / limit)
          }
        }
      };
      
      logger.debug('获取群组列表成功', { count });
      res.status(200).json(response);
      
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * 获取群组详情
   */
  static async getGroupById(req, res, next) {
    try {
      const { id } = req.params;
      const userId = req.user ? req.user.userId : null;
      
      if (!id) {
        throw new ValidationError('群组ID不能为空');
      }
      
      // 查询群组
      const group = await models.Group.findByPk(id, {
        attributes: ['id', 'category_id', 'name', 'description', 'member_count', 'region', 'tags', 'is_hot', 'is_recommended', 'sort_order', 'created_at', 'updated_at'],
        include: [
          {
            model: models.Category,
            as: 'category',
            attributes: ['id', 'name', 'icon']
          }
        ]
      });
      
      if (!group) {
        throw new NotFoundError('群组不存在');
      }
      
      if (!group.is_active) {
        throw new NotFoundError('群组已下架');
      }
      
      // 检查用户是否已解锁该群组
      let is_unlocked = false;
      let unlock_record = null;
      
      if (userId) {
        unlock_record = await models.UnlockRecord.findOne({
          where: {
            user_id: userId,
            group_id: id,
            is_completed: true,
            status: 'completed'
          }
        });
        
        is_unlocked = !!unlock_record;
      }
      
      // 构建响应数据
      const groupJson = group.toJSON();
      const responseData = {
        id: groupJson.id,
        name: groupJson.name,
        description: groupJson.description,
        member_count: groupJson.member_count,
        region: groupJson.region,
        tags: groupJson.tags ? groupJson.tags.split(',') : [],
        is_hot: groupJson.is_hot,
        is_recommended: groupJson.is_recommended,
        sort_order: groupJson.sort_order,
        category: groupJson.category,
        is_unlocked,
        unlock_status: is_unlocked ? 'unlocked' : 'locked',
        created_at: groupJson.created_at,
        updated_at: groupJson.updated_at
      };
      
      // 如果已解锁，添加解锁信息
      if (is_unlocked && unlock_record) {
        responseData.unlocked_at = unlock_record.unlocked_at;
        responseData.unlock_record_id = unlock_record.id;
      }
      
      const response = {
        code: 0,
        message: '获取成功',
        data: responseData
      };
      
      logger.debug('获取群组详情成功', { groupId: id, isUnlocked: is_unlocked });
      res.status(200).json(response);
      
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * 搜索群组
   */
  static async searchGroups(req, res, next) {
    try {
      const { 
        keyword, 
        page = 1, 
        pageSize = 20,
        region,
        category_id
      } = req.query;
      
      if (!keyword || keyword.trim() === '') {
        throw new ValidationError('搜索关键词不能为空');
      }
      
      const offset = (parseInt(page) - 1) * parseInt(pageSize);
      const limit = parseInt(pageSize);
      
      // 构建查询条件
      const where = {
        is_active: true,
        [models.Sequelize.Op.or]: [
          { name: { [models.Sequelize.Op.like]: `%${keyword}%` } },
          { description: { [models.Sequelize.Op.like]: `%${keyword}%` } },
          { tags: { [models.Sequelize.Op.like]: `%${keyword}%` } }
        ]
      };
      
      if (region) {
        where.region = region;
      }
      
      if (category_id) {
        where.category_id = category_id;
      }
      
      // 查询群组
      const { count, rows: groups } = await models.Group.findAndCountAll({
        where,
        attributes: ['id', 'name', 'description', 'member_count', 'region', 'tags', 'is_hot', 'is_recommended', 'sort_order', 'created_at'],
        order: [['sort_order', 'ASC'], ['created_at', 'DESC']],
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
        message: '搜索成功',
        data: {
          groups: formattedGroups,
          pagination: {
            page: parseInt(page),
            pageSize: parseInt(pageSize),
            total: count,
            totalPages: Math.ceil(count / limit)
          }
        }
      };
      
      logger.debug('搜索群组成功', { keyword, count });
      res.status(200).json(response);
      
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * 获取热门群组
   */
  static async getHotGroups(req, res, next) {
    try {
      const { limit = 10 } = req.query;
      
      // 查询热门群组
      const groups = await models.Group.findAll({
        where: {
          is_active: true,
          is_hot: true
        },
        attributes: ['id', 'name', 'description', 'member_count', 'region', 'tags', 'is_hot', 'is_recommended', 'sort_order', 'created_at'],
        order: [['sort_order', 'ASC'], ['member_count', 'DESC']],
        limit: parseInt(limit),
        include: [
          {
            model: models.Category,
            as: 'category',
            attributes: ['id', 'name', 'icon']
          }
        ]
      });
      
      const response = {
        code: 0,
        message: '获取成功',
        data: {
          groups: groups.map(group => {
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
          })
        }
      };
      
      logger.debug('获取热门群组成功', { count: groups.length });
      res.status(200).json(response);
      
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * 获取推荐群组
   */
  static async getRecommendedGroups(req, res, next) {
    try {
      const { limit = 10 } = req.query;
      
      // 查询推荐群组
      const groups = await models.Group.findAll({
        where: {
          is_active: true,
          is_recommended: true
        },
        attributes: ['id', 'name', 'description', 'member_count', 'region', 'tags', 'is_hot', 'is_recommended', 'sort_order', 'created_at'],
        order: [['sort_order', 'ASC'], ['created_at', 'DESC']],
        limit: parseInt(limit),
        include: [
          {
            model: models.Category,
            as: 'category',
            attributes: ['id', 'name', 'icon']
          }
        ]
      });
      
      const response = {
        code: 0,
        message: '获取成功',
        data: {
          groups: groups.map(group => {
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
          })
        }
      };
      
      logger.debug('获取推荐群组成功', { count: groups.length });
      res.status(200).json(response);
      
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * 获取地区群组统计
   */
  static async getRegionStats(req, res, next) {
    try {
      // 按地区统计群组数量
      const regionStats = await models.Group.findAll({
        where: { is_active: true },
        attributes: [
          'region',
          [models.Sequelize.fn('COUNT', models.Sequelize.col('id')), 'group_count']
        ],
        group: ['region'],
        order: [[models.Sequelize.literal('group_count'), 'DESC']],
        limit: 20
      });
      
      const response = {
        code: 0,
        message: '获取成功',
        data: {
          regions: regionStats.map(stat => ({
            region: stat.region || '全国',
            group_count: parseInt(stat.get('group_count'))
          }))
        }
      };
      
      logger.debug('获取地区统计成功', { count: regionStats.length });
      res.status(200).json(response);
      
    } catch (error) {
      next(error);
    }
  }
}

module.exports = GroupController;