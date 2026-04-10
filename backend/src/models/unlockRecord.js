// src/models/unlockRecord.js - 解锁记录模型

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const UnlockRecord = sequelize.define('UnlockRecord', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      comment: '记录ID'
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: '用户ID'
    },
    group_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: '群组ID'
    },
    ad_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: '广告ID'
    },
    watched_duration: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: '实际观看时长（秒）'
    },
    is_completed: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      comment: '是否完成观看'
    },
    unlocked_at: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: '解锁时间'
    },
    token: {
      type: DataTypes.STRING(100),
      allowNull: true,
      comment: '访问令牌'
    },
    token_expire_at: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: '令牌过期时间'
    },
    status: {
      type: DataTypes.ENUM('pending', 'completed', 'failed', 'expired'),
      defaultValue: 'pending',
      comment: '状态'
    },
    failure_reason: {
      type: DataTypes.STRING(200),
      allowNull: true,
      comment: '失败原因'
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
    tableName: 'unlock_records',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      {
        fields: ['user_id', 'group_id']
      },
      {
        unique: true,
        fields: ['user_id', 'group_id'],
        name: 'uk_user_group'
      },
      {
        fields: ['user_id']
      },
      {
        fields: ['group_id']
      },
      {
        fields: ['ad_id']
      },
      {
        fields: ['is_completed']
      },
      {
        fields: ['status']
      },
      {
        fields: ['unlocked_at']
      },
      {
        fields: ['created_at']
      }
    ],
    comment: '解锁记录表'
  });

  // 模型关联
  UnlockRecord.associate = (models) => {
    // 解锁记录属于一个用户
    UnlockRecord.belongsTo(models.User, {
      foreignKey: 'user_id',
      as: 'user'
    });
    
    // 解锁记录属于一个群组
    UnlockRecord.belongsTo(models.Group, {
      foreignKey: 'group_id',
      as: 'group'
    });
    
    // 解锁记录属于一个广告
    UnlockRecord.belongsTo(models.Ad, {
      foreignKey: 'ad_id',
      as: 'ad'
    });
  };

  return UnlockRecord;
};