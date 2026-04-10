// src/models/ad.js - 广告模型

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Ad = sequelize.define('Ad', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      comment: '广告ID'
    },
    ad_unit_id: {
      type: DataTypes.STRING(100),
      allowNull: false,
      comment: '微信广告位ID'
    },
    title: {
      type: DataTypes.STRING(100),
      allowNull: false,
      comment: '广告标题'
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: '广告描述'
    },
    ad_type: {
      type: DataTypes.STRING(50),
      defaultValue: 'rewarded',
      comment: '广告类型（激励视频）'
    },
    advertiser: {
      type: DataTypes.STRING(100),
      allowNull: true,
      comment: '广告商'
    },
    weight: {
      type: DataTypes.INTEGER,
      defaultValue: 1,
      comment: '权重（用于排序）'
    },
    show_count: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      comment: '展示次数'
    },
    click_count: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      comment: '点击次数'
    },
    start_date: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: '开始日期'
    },
    end_date: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: '结束日期'
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      comment: '是否启用'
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
    tableName: 'ads',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      {
        fields: ['ad_unit_id']
      },
      {
        fields: ['ad_type']
      },
      {
        fields: ['is_active']
      },
      {
        fields: ['sort_order']
      },
      {
        fields: ['start_date', 'end_date']
      },
      {
        fields: ['created_at']
      }
    ],
    comment: '广告表'
  });

  // 模型关联
  Ad.associate = (models) => {
    // 一个广告可以有多个解锁记录
    Ad.hasMany(models.UnlockRecord, {
      foreignKey: 'ad_id',
      as: 'unlock_records'
    });
  };

  return Ad;
};