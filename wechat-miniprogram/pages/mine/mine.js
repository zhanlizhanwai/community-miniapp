// pages/mine/mine.js - 个人中心

const app = getApp();
const http = require('../../utils/request.js');

Page({
  data: {
    // 用户信息
    userInfo: null,
    isLoggedIn: false,
    
    // 统计数据
    stats: {
      unlocked_groups: 0,
      today_unlocks: 0
    },
    
    // 菜单项
    menuItems: [
      {
        icon: '/images/icon-unlock.png',
        title: '我的解锁',
        desc: '已解锁的群组',
        url: '/pages/unlock-records/unlock-records',
        count: 0
      },
      {
        icon: '/images/icon-feedback.png',
        title: '意见反馈',
        desc: '帮助我们做得更好',
        url: '/pages/feedback/feedback'
      },
      {
        icon: '/images/icon-about.png',
        title: '关于我们',
        desc: '了解更多',
        url: '/pages/about/about'
      }
    ],
    
    // 加载状态
    loading: true
  },
  
  onLoad() {
    console.log('个人中心加载');
  },
  
  onShow() {
    this.checkLoginStatus();
  },
  
  // 检查登录状态
  checkLoginStatus() {
    const isLoggedIn = app.globalData.isLoggedIn;
    const userInfo = app.globalData.userInfo;
    
    this.setData({
      isLoggedIn,
      userInfo
    });
    
    if (isLoggedIn) {
      this.loadUserData();
    } else {
      this.setData({ loading: false });
    }
  },
  
  // 加载用户数据
  async loadUserData() {
    try {
      this.setData({ loading: true });
      
      // 获取用户信息
      const userData = await http.get('/api/auth/profile', {}, {
        loading: false,
        showError: false
      });
      
      // 获取解锁统计
      const statsData = await http.get('/api/unlock/stats', {}, {
        loading: false,
        showError: false
      });
      
      // 更新菜单计数
      const menuItems = this.data.menuItems;
      menuItems[0].count = statsData?.total_unlocks || 0;
      
      this.setData({
        userInfo: userData?.user,
        stats: {
          unlocked_groups: statsData?.total_unlocks || 0,
          today_unlocks: statsData?.today_unlocks || 0
        },
        menuItems,
        loading: false
      });
      
    } catch (error) {
      console.error('加载用户数据失败:', error);
      this.setData({ loading: false });
    }
  },
  
  // 微信登录
  async handleLogin() {
    try {
      wx.showLoading({ title: '登录中...' });
      
      // 获取微信登录code
      const code = await app.wxLogin();
      
      // 调用后端登录接口
      const result = await http.post('/api/auth/login', {
        code: code
      }, {
        loading: false,
        showError: false
      });
      
      // 保存token和用户信息
      wx.setStorageSync('token', result.token);
      wx.setStorageSync('userInfo', result.user);
      
      // 更新全局状态
      app.globalData.isLoggedIn = true;
      app.globalData.userInfo = result.user;
      
      this.setData({
        isLoggedIn: true,
        userInfo: result.user
      });
      
      wx.hideLoading();
      
      wx.showToast({
        title: result.is_new ? '注册成功' : '登录成功',
        icon: 'success',
        duration: 2000
      });
      
      // 加载用户数据
      this.loadUserData();
      
    } catch (error) {
      wx.hideLoading();
      console.error('登录失败:', error);
      
      wx.showToast({
        title: '登录失败，请重试',
        icon: 'none',
        duration: 2000
      });
    }
  },
  
  // 获取用户信息授权
  async handleGetUserProfile() {
    try {
      const userInfo = await app.getUserInfo();
      
      // 更新用户信息到后端
      await http.put('/api/auth/profile', {
        nickname: userInfo.nickName,
        avatar_url: userInfo.avatarUrl
      }, {
        loading: false
      });
      
      // 更新本地数据
      const updatedUserInfo = {
        ...this.data.userInfo,
        nickname: userInfo.nickName,
        avatar_url: userInfo.avatarUrl
      };
      
      wx.setStorageSync('userInfo', updatedUserInfo);
      app.globalData.userInfo = updatedUserInfo;
      
      this.setData({
        userInfo: updatedUserInfo
      });
      
      wx.showToast({
        title: '更新成功',
        icon: 'success',
        duration: 2000
      });
      
    } catch (error) {
      console.error('获取用户信息失败:', error);
    }
  },
  
  // 退出登录
  handleLogout() {
    wx.showModal({
      title: '提示',
      content: '确定要退出登录吗？',
      success: (res) => {
        if (res.confirm) {
          // 清除登录状态
          wx.removeStorageSync('token');
          wx.removeStorageSync('userInfo');
          
          app.globalData.isLoggedIn = false;
          app.globalData.userInfo = null;
          
          this.setData({
            isLoggedIn: false,
            userInfo: null,
            stats: {
              unlocked_groups: 0,
              today_unlocks: 0
            }
          });
          
          wx.showToast({
            title: '已退出登录',
            icon: 'success',
            duration: 2000
          });
        }
      }
    });
  },
  
  // 菜单点击
  onMenuTap(e) {
    const { url } = e.currentTarget.dataset;
    
    if (!this.data.isLoggedIn) {
      wx.showModal({
        title: '提示',
        content: '请先登录后再查看',
        confirmText: '去登录',
        success: (res) => {
          if (res.confirm) {
            this.handleLogin();
          }
        }
      });
      return;
    }
    
    if (url) {
      wx.navigateTo({
        url: url,
        fail: () => {
          wx.showToast({
            title: '页面开发中',
            icon: 'none',
            duration: 2000
          });
        }
      });
    }
  },
  
  // 分享
  onShareAppMessage() {
    return {
      title: '社群汇 - 发现优质社群，扫码加入',
      path: '/pages/index/index',
      imageUrl: '/images/share-cover.png'
    };
  }
});