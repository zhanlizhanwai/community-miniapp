// src/models/group.js - 群组模型

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Group = sequelize.define('Group', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      comment: '群组ID'
    },
    category_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: '分类ID'
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
      comment: '群组名称'
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: '群组描述'
    },
    qr_code_url: {
      type: DataTypes.STRING(500),
      allowNull: true,
      comment: '二维码URL（加密）'
    },
    qr_code_key: {
      type: DataTypes.STRING(100),
      allowNull: true,
      comment: '二维码访问密钥'
    },
    qr_expire_at: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: '二维码过期时间'
    },
    member_count: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      comment: '成员数量'
    },
    region: {
      type: DataTypes.STRING(50),
      allowNull: true,
      defaultValue: '全国',
      comment: '地区'
    },
    tags: {
      type: DataTypes.STRING(200),
      allowNull: true,
      comment: '标签（逗号分隔）'
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      comment: '是否有效'
    },
    is_hot: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      comment: '是否热门'
    },
    is_recommended: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      comment: '是否推荐'
    },
    sort_order: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      comment: '排序'
    },
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      comment: '创建时间'
    },
    updated_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      comment: '更新时间'
    }
  }, {
    tableName: 'groups',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      {
        fields: ['category_id']
      },
      {
        fields: ['is_active']
      },
      {
        fields: ['is_hot']
      },
      {
        fields: ['is_recommended']
      },
      {
        fields: ['region']
      },
      {
        fields: ['sort_order']
      },
      {
        fields: ['created_at']
      }
    ],
    comment: '群组表'
  });

  // 模型关联
  Group.associate = (models) => {
    // 一个群组属于一个分类
    Group.belongsTo(models.Category, {
      foreignKey: 'category_id',
      as: 'category'
    });
    
    // 一个群组可以有多个解锁记录
    Group.hasMany(models.UnlockRecord, {
      foreignKey: 'group_id',
      as: 'unlock_records'
    });
  };

  return Group;
};