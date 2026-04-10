// src/models/user.js - 用户模型

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const User = sequelize.define('User', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      comment: '用户ID'
    },
    openid: {
      type: DataTypes.STRING(128),
      allowNull: false,
      unique: true,
      comment: '微信openid'
    },
    unionid: {
      type: DataTypes.STRING(128),
      allowNull: true,
      comment: '微信unionid'
    },
    nickname: {
      type: DataTypes.STRING(100),
      allowNull: true,
      comment: '用户昵称'
    },
    avatar_url: {
      type: DataTypes.STRING(500),
      allowNull: true,
      comment: '头像URL'
    },
    last_login_at: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: '最后登录时间'
    },
    login_count: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      comment: '登录次数'
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      comment: '是否活跃'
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
    tableName: 'users',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      {
        unique: true,
        fields: ['openid']
      },
      {
        fields: ['unionid']
      },
      {
        fields: ['created_at']
      }
    ],
    comment: '用户表'
  });

  // 模型关联
  User.associate = (models) => {
    // 一个用户可以有多个解锁记录
    User.hasMany(models.UnlockRecord, {
      foreignKey: 'user_id',
      as: 'unlock_records'
    });
  };

  return User;
};