// src/db/seed.js - 种子数据脚本

const { sequelize } = require('../config/database');
const models = require('../models');
const bcrypt = require('bcryptjs');

async function runSeed() {
  const transaction = await sequelize.transaction();
  
  try {
    console.log('开始导入种子数据...');
    
    // 清空现有数据（谨慎使用）
    if (process.env.NODE_ENV === 'development') {
      console.log('开发环境：清空现有数据...');
      await models.UnlockRecord.destroy({ where: {}, force: true, transaction });
      await models.Group.destroy({ where: {}, force: true, transaction });
      await models.Ad.destroy({ where: {}, force: true, transaction });
      await models.Category.destroy({ where: {}, force: true, transaction });
      await models.User.destroy({ where: {}, force: true, transaction });
    }
    
    // 1. 创建分类数据
    console.log('创建分类数据...');
    const categories = await models.Category.bulkCreate([
      {
        name: '北京',
        description: '北京地区社群',
        icon: '/images/category-beijing.png',
        sort_order: 1,
        is_active: true
      },
      {
        name: '上海',
        description: '上海地区社群',
        icon: '/images/category-shanghai.png',
        sort_order: 2,
        is_active: true
      },
      {
        name: '广州',
        description: '广州地区社群',
        icon: '/images/category-guangzhou.png',
        sort_order: 3,
        is_active: true
      },
      {
        name: '深圳',
        description: '深圳地区社群',
        icon: '/images/category-shenzhen.png',
        sort_order: 4,
        is_active: true
      },
      {
        name: '游戏',
        description: '游戏爱好者社群',
        icon: '/images/category-game.png',
        sort_order: 5,
        is_active: true
      },
      {
        name: '运动',
        description: '运动健身社群',
        icon: '/images/category-sports.png',
        sort_order: 6,
        is_active: true
      },
      {
        name: '读书',
        description: '读书学习社群',
        icon: '/images/category-reading.png',
        sort_order: 7,
        is_active: true
      },
      {
        name: '编程',
        description: '编程技术社群',
        icon: '/images/category-coding.png',
        sort_order: 8,
        is_active: true
      }
    ], { transaction });
    
    console.log(`✅ 创建 ${categories.length} 个分类成功`);
    
    // 2. 创建群组数据
    console.log('创建群组数据...');
    const groups = await models.Group.bulkCreate([
      // 北京分类下的群组
      {
        category_id: categories[0].id,
        name: '北京互联网交流群',
        description: '北京地区互联网从业者交流群，分享技术、招聘、创业信息',
        member_count: 356,
        region: '北京',
        tags: '互联网,技术,创业',
        is_active: true,
        is_hot: true,
        is_recommended: true,
        sort_order: 1
      },
      {
        category_id: categories[0].id,
        name: '北京美食探店群',
        description: '分享北京美食探店信息，组团探店，美食评测',
        member_count: 489,
        region: '北京',
        tags: '美食,探店,生活',
        is_active: true,
        is_hot: true,
        sort_order: 2
      },
      {
        category_id: categories[0].id,
        name: '北京户外运动群',
        description: '组织北京周边户外运动活动，登山、徒步、露营等',
        member_count: 267,
        region: '北京',
        tags: '户外,运动,健康',
        is_active: true,
        sort_order: 3
      },
      
      // 上海分类下的群组
      {
        category_id: categories[1].id,
        name: '上海金融投资群',
        description: '上海金融从业者交流群，分享投资机会和市场分析',
        member_count: 421,
        region: '上海',
        tags: '金融,投资,理财',
        is_active: true,
        is_hot: true,
        is_recommended: true,
        sort_order: 1
      },
      {
        category_id: categories[1].id,
        name: '上海时尚潮流群',
        description: '分享上海时尚潮流资讯，穿搭技巧，品牌资讯',
        member_count: 312,
        region: '上海',
        tags: '时尚,潮流,穿搭',
        is_active: true,
        sort_order: 2
      },
      
      // 游戏分类下的群组
      {
        category_id: categories[4].id,
        name: '王者荣耀开黑群',
        description: '王者荣耀玩家开黑群，组队上分，技术交流',
        member_count: 1289,
        region: '全国',
        tags: '游戏,王者荣耀,手游',
        is_active: true,
        is_hot: true,
        is_recommended: true,
        sort_order: 1
      },
      {
        category_id: categories[4].id,
        name: '原神交流群',
        description: '原神玩家交流群，分享攻略、抽卡心得、剧情讨论',
        member_count: 876,
        region: '全国',
        tags: '游戏,原神,二次元',
        is_active: true,
        is_hot: true,
        sort_order: 2
      },
      {
        category_id: categories[4].id,
        name: 'Steam游戏交流群',
        description: 'Steam平台游戏交流，分享折扣信息，联机组队',
        member_count: 543,
        region: '全国',
        tags: '游戏,Steam,PC游戏',
        is_active: true,
        sort_order: 3
      },
      
      // 运动分类下的群组
      {
        category_id: categories[5].id,
        name: '健身打卡群',
        description: '每日健身打卡，分享健身经验，互相监督',
        member_count: 654,
        region: '全国',
        tags: '运动,健身,健康',
        is_active: true,
        is_recommended: true,
        sort_order: 1
      },
      {
        category_id: categories[5].id,
        name: '跑步爱好者群',
        description: '跑步爱好者交流群，分享跑步路线、装备、马拉松信息',
        member_count: 432,
        region: '全国',
        tags: '运动,跑步,马拉松',
        is_active: true,
        sort_order: 2
      },
      
      // 读书分类下的群组
      {
        category_id: categories[6].id,
        name: '读书分享会',
        description: '每月共读一本书，分享读书心得，书单推荐',
        member_count: 321,
        region: '全国',
        tags: '读书,学习,成长',
        is_active: true,
        is_recommended: true,
        sort_order: 1
      },
      {
        category_id: categories[6].id,
        name: '电子书资源群',
        description: '分享优质电子书资源，读书技巧，阅读工具',
        member_count: 567,
        region: '全国',
        tags: '读书,电子书,资源',
        is_active: true,
        sort_order: 2
      }
    ], { transaction });
    
    console.log(`✅ 创建 ${groups.length} 个群组成功`);
    
    // 3. 创建广告数据
    console.log('创建广告数据...');
    const ads = await models.Ad.bulkCreate([
      {
        ad_unit_id: 'adunit-test123456', // 测试广告位ID
        title: '测试激励视频广告',
        description: '观看完整视频广告即可解锁群二维码',
        ad_type: 'rewarded',
        advertiser: '测试广告商',
        weight: 1,
        show_count: 0,
        click_count: 0,
        is_active: true,
        sort_order: 1
      },
      {
        ad_unit_id: 'adunit-community',
        title: '社群汇官方广告',
        description: '支持社群汇发展，观看广告解锁更多功能',
        ad_type: 'rewarded',
        advertiser: '社群汇',
        weight: 2,
        show_count: 0,
        click_count: 0,
        is_active: true,
        sort_order: 2
      }
    ], { transaction });
    
    console.log(`✅ 创建 ${ads.length} 个广告成功`);
    
    // 4. 创建测试用户（可选）
    console.log('创建测试用户...');
    const testUsers = await models.User.bulkCreate([
      {
        openid: 'test_openid_001',
        unionid: 'test_unionid_001',
        nickname: '测试用户1',
        avatar_url: 'https://thirdwx.qlogo.cn/mmopen/vi_32/POgEwh4mIHO4nibH0KlMECNjjGxQUq24ZEaGT4poC6icRiccVGKSyXwibcPq4BWmiaIGuG1icwxaQX6grC9VemZoJ8rg/132',
        last_login_at: new Date(),
        login_count: 1,
        is_active: true
      },
      {
        openid: 'test_openid_002',
        unionid: 'test_unionid_002',
        nickname: '测试用户2',
        avatar_url: 'https://thirdwx.qlogo.cn/mmopen/vi_32/DYAIOgq83eoj0hHXhgJNOTSOFsS4uZs8x1ConecaVOB8eIl115xmJZcT4oCicvia7wMEufibKtTLqiaJeanU2Lpg3w/132',
        last_login_at: new Date(),
        login_count: 1,
        is_active: true
      }
    ], { transaction });
    
    console.log(`✅ 创建 ${testUsers.length} 个测试用户成功`);
    
    // 5. 创建测试解锁记录（可选）
    console.log('创建测试解锁记录...');
    const unlockRecords = await models.UnlockRecord.bulkCreate([
      {
        user_id: testUsers[0].id,
        group_id: groups[0].id,
        ad_id: ads[0].id,
        watched_duration: 30,
        is_completed: true,
        unlocked_at: new Date(),
        token: 'test_token_001',
        token_expire_at: new Date(Date.now() + 15 * 60 * 1000),
        status: 'completed'
      },
      {
        user_id: testUsers[0].id,
        group_id: groups[1].id,
        ad_id: ads[0].id,
        watched_duration: 25,
        is_completed: true,
        unlocked_at: new Date(),
        token: 'test_token_002',
        token_expire_at: new Date(Date.now() + 15 * 60 * 1000),
        status: 'completed'
      }
    ], { transaction });
    
    console.log(`✅ 创建 ${unlockRecords.length} 个解锁记录成功`);
    
    // 提交事务
    await transaction.commit();
    console.log('🎉 种子数据导入完成！');
    console.log('');
    console.log('📊 数据统计：');
    console.log(`   分类: ${categories.length} 个`);
    console.log(`   群组: ${groups.length} 个`);
    console.log(`   广告: ${ads.length} 个`);
    console.log(`   用户: ${testUsers.length} 个`);
    console.log(`   解锁记录: ${unlockRecords.length} 个`);
    console.log('');
    console.log('🚀 可以启动服务进行测试了！');
    
  } catch (error) {
    // 回滚事务
    await transaction.rollback();
    console.error('❌ 种子数据导入失败:', error);
    process.exit(1);
  }
}

// 如果直接运行此文件
if (require.main === module) {
  runSeed().then(() => {
    process.exit(0);
  }).catch(error => {
    console.error('种子脚本执行失败:', error);
    process.exit(1);
  });
}

module.exports = runSeed;