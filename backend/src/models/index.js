// src/models/index.js - 模型入口文件

const { sequelize } = require('../config/database');
const path = require('path');
const fs = require('fs');

// 模型容器
const db = {};

// 加载所有模型文件
fs.readdirSync(__dirname)
  .filter(file => {
    return (
      file.indexOf('.') !== 0 &&
      file !== 'index.js' &&
      file.slice(-3) === '.js'
    );
  })
  .forEach(file => {
    const model = require(path.join(__dirname, file))(sequelize);
    db[model.name] = model;
  });

// 设置模型关联
Object.keys(db).forEach(modelName => {
  if (db[modelName].associate) {
    db[modelName].associate(db);
  }
});

// 添加sequelize实例
db.sequelize = sequelize;

// 添加Sequelize类
db.Sequelize = require('sequelize');

// 导出
module.exports = db;