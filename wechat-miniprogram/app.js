// app.js - 小程序入口文件
App({
  onLaunch(options) {
    console.log('小程序启动', options);
    
    // 检查登录状态
    this.checkLogin();
    
    // 获取系统信息
    wx.getSystemInfo({
      success: (res) => {
        this.globalData.systemInfo = res;
        console.log('系统信息:', res);
      }
    });
    
    // 初始化全局数据
    this.initGlobalData();
  },
  
  onShow(options) {
    console.log('小程序显示', options);
  },
  
  onHide() {
    console.log('小程序隐藏');
  },
  
  onError(error) {
    console.error('小程序错误:', error);
  },
  
  // 检查登录状态
  checkLogin() {
    const token = wx.getStorageSync('token');
    const userInfo = wx.getStorageSync('userInfo');
    
    if (token && userInfo) {
      this.globalData.userInfo = userInfo;
      this.globalData.isLoggedIn = true;
      console.log('用户已登录:', userInfo);
    } else {
      this.globalData.isLoggedIn = false;
      console.log('用户未登录');
    }
  },
  
  // 初始化全局数据
  initGlobalData() {
    // 基础配置
    this.globalData.apiBaseUrl = 'https://api.example.com'; // 实际部署时修改
    this.globalData.apiTimeout = 10000;
    
    // 用户信息
    this.globalData.userInfo = null;
    this.globalData.isLoggedIn = false;
    this.globalData.openid = null;
    
    // 系统信息
    this.globalData.systemInfo = null;
    
    // 广告配置
    this.globalData.adUnitId = ''; // 微信广告位ID，需要申请后填写
    
    // 缓存配置
    this.globalData.cacheExpireTime = 3600; // 1小时
  },
  
  // 全局数据
  globalData: {
    // 会在initGlobalData中初始化
  },
  
  // 微信登录
  wxLogin() {
    return new Promise((resolve, reject) => {
      wx.login({
        success: (res) => {
          if (res.code) {
            console.log('获取code成功:', res.code);
            resolve(res.code);
          } else {
            console.log('登录失败:', res);
            reject(new Error('获取code失败'));
          }
        },
        fail: (err) => {
          console.error('wx.login失败:', err);
          reject(err);
        }
      });
    });
  },
  
  // 获取用户信息
  getUserInfo() {
    return new Promise((resolve, reject) => {
      wx.getUserProfile({
        desc: '用于完善会员资料',
        success: (res) => {
          console.log('获取用户信息成功:', res.userInfo);
          resolve(res.userInfo);
        },
        fail: (err) => {
          console.error('获取用户信息失败:', err);
          reject(err);
        }
      });
    });
  },
  
  // 显示加载提示
  showLoading(title = '加载中...') {
    wx.showLoading({
      title: title,
      mask: true
    });
  },
  
  // 隐藏加载提示
  hideLoading() {
    wx.hideLoading();
  },
  
  // 显示 toast 提示
  showToast(title, icon = 'none', duration = 2000) {
    wx.showToast({
      title: title,
      icon: icon,
      duration: duration
    });
  },
  
  // 显示模态对话框
  showModal(title, content, showCancel = true) {
    return new Promise((resolve) => {
      wx.showModal({
        title: title,
        content: content,
        showCancel: showCancel,
        success: (res) => {
          resolve(res.confirm);
        }
      });
    });
  },
  
  // 网络请求封装
  request(url, method = 'GET', data = {}, header = {}) {
    const app = getApp();
    const apiUrl = app.globalData.apiBaseUrl + url;
    
    return new Promise((resolve, reject) => {
      wx.request({
        url: apiUrl,
        method: method,
        data: data,
        header: {
          'Content-Type': 'application/json',
          'Authorization': wx.getStorageSync('token') || '',
          ...header
        },
        timeout: app.globalData.apiTimeout,
        success: (res) => {
          if (res.statusCode === 200) {
            if (res.data.code === 0) {
              resolve(res.data.data);
            } else {
              reject(new Error(res.data.message || '请求失败'));
            }
          } else {
            reject(new Error(`HTTP ${res.statusCode}`));
          }
        },
        fail: (err) => {
          reject(err);
        }
      });
    });
  }
});