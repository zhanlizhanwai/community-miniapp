// src/config/config.js - 配置文件

const path = require('path');

const config = {
  // 应用配置
  app: {
    name: process.env.APP_NAME || '社群汇后端服务',
    version: process.env.APP_VERSION || '1.0.0',
    port: process.env.PORT || 3000,
    env: process.env.NODE_ENV || 'development',
    apiPrefix: process.env.API_PREFIX || '/api'
  },
  
  // 数据库配置
  database: {
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    name: process.env.DB_NAME || 'community_db',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    dialect: 'mysql',
    pool: {
      max: parseInt(process.env.DB_CONNECTION_LIMIT) || 10,
      min: 0,
      acquire: 30000,
      idle: 10000
    },
    logging: process.env.NODE_ENV === 'development' ? console.log : false
  },
  
  // JWT配置
  jwt: {
    secret: process.env.JWT_SECRET || 'your_jwt_secret_key_change_this_in_production',
    expiresIn: process.env.JWT_EXPIRE || '7d',
    algorithm: 'HS256'
  },
  
  // 微信小程序配置
  wechat: {
    appId: process.env.WX_APP_ID || '',
    appSecret: process.env.WX_APP_SECRET || '',
    loginUrl: process.env.WX_LOGIN_URL || 'https://api.weixin.qq.com/sns/jscode2session'
  },
  
  // Redis配置（可选）
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: process.env.REDIS_PORT || 6379,
    password: process.env.REDIS_PASSWORD || '',
    db: parseInt(process.env.REDIS_DB) || 0
  },
  
  // 文件上传配置
  upload: {
    dir: process.env.UPLOAD_DIR || path.join(__dirname, '../../uploads'),
    maxSize: parseInt(process.env.MAX_FILE_SIZE) || 10485760, // 10MB
    allowedTypes: (process.env.ALLOWED_FILE_TYPES || 'image/jpeg,image/png,image/gif').split(',')
  },
  
  // 广告配置
  ad: {
    unitId: process.env.AD_UNIT_ID || '',
    verifyKey: process.env.AD_VERIFY_KEY || ''
  },
  
  // 二维码配置
  qrCode: {
    tokenExpire: parseInt(process.env.QR_CODE_TOKEN_EXPIRE) || 900, // 15分钟
    secretKey: process.env.QR_CODE_SECRET_KEY || 'your_qr_code_secret_key'
  },
  
  // CORS配置
  cors: {
    origins: process.env.CORS_ORIGINS 
      ? process.env.CORS_ORIGINS.split(',') 
      : ['http://localhost:3000', 'https://your-domain.com']
  },
  
  // 日志配置
  log: {
    level: process.env.LOG_LEVEL || 'info',
    dir: process.env.LOG_DIR || path.join(__dirname, '../../logs')
  },
  
  // 管理员配置
  admin: {
    username: process.env.ADMIN_USERNAME || 'admin',
    password: process.env.ADMIN_PASSWORD || 'admin123',
    email: process.env.ADMIN_EMAIL || 'admin@example.com'
  },
  
  // API速率限制
  rateLimit: {
    windowMs: 15 * 60 * 1000, // 15分钟
    max: 100 // 每个IP最多100个请求
  },
  
  // 缓存配置
  cache: {
    defaultTTL: 3600, // 1小时
    prefix: 'community:'
  },
  
  // 验证码配置
  captcha: {
    length: 6,
    expiresIn: 300, // 5分钟
    chars: '0123456789'
  }
};

// 环境特定配置
const environmentConfigs = {
  development: {
    database: {
      logging: console.log
    },
    cors: {
      origins: ['http://localhost:3000', 'http://localhost:8080']
    }
  },
  
  test: {
    database: {
      name: process.env.DB_NAME || 'community_test'
    }
  },
  
  production: {
    database: {
      logging: false,
      pool: {
        max: 20,
        min: 5
      }
    },
    cors: {
      origins: process.env.CORS_ORIGINS 
        ? process.env.CORS_ORIGINS.split(',') 
        : ['https://your-production-domain.com']
    }
  }
};

// 合并环境配置
const env = config.app.env;
if (environmentConfigs[env]) {
  Object.keys(environmentConfigs[env]).forEach((key) => {
    if (config[key]) {
      Object.assign(config[key], environmentConfigs[env][key]);
    }
  });
}

// 验证必要配置
function validateConfig() {
  const required = [
    'JWT_SECRET',
    'WX_APP_ID',
    'WX_APP_SECRET'
  ];
  
  const missing = required.filter(key => !process.env[key]);
  
  if (missing.length > 0) {
    console.warn(`警告: 以下环境变量未设置: ${missing.join(', ')}`);
    console.warn('请检查 .env 文件');
  }
  
  if (!config.wechat.appId || !config.wechat.appSecret) {
    console.warn('警告: 微信小程序配置未设置，登录功能可能无法正常工作');
  }
  
  if (config.jwt.secret === 'your_jwt_secret_key_change_this_in_production') {
    console.warn('警告: 使用默认JWT密钥，生产环境请务必修改');
  }
}

// 执行配置验证
if (config.app.env !== 'test') {
  validateConfig();
}

module.exports = config;