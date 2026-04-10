// pages/group/group.js - 群详情页

const app = getApp();
const http = require('../../utils/request.js');

Page({
  data: {
    // 群组ID
    groupId: null,
    
    // 群组信息
    group: null,
    
    // 解锁状态
    isUnlocked: false,
    unlockRecord: null,
    
    // 二维码信息
    qrCodeUrl: '',
    token: '',
    tokenExpireAt: null,
    
    // 加载状态
    loading: true,
    
    // 广告相关
    adLoading: false,
    rewardedVideoAd: null,
    
    // 是否显示解锁按钮
    showUnlockButton: true
  },
  
  onLoad(options) {
    console.log('群详情页加载', options);
    
    if (options.id) {
      this.setData({ groupId: options.id });
      this.loadGroupData(options.id);
      
      // 设置页面标题
      if (options.name) {
        wx.setNavigationBarTitle({
          title: decodeURIComponent(options.name)
        });
      }
    } else {
      wx.showToast({
        title: '群组ID不存在',
        icon: 'none',
        duration: 2000
      });
      setTimeout(() => {
        wx.navigateBack();
      }, 2000);
    }
    
    // 初始化激励视频广告
    this.initRewardedVideoAd();
  },
  
  onShow() {
    // 每次显示页面时刷新解锁状态
    if (this.data.groupId) {
      this.checkUnlockStatus();
    }
  },
  
  onUnload() {
    // 销毁广告实例
    if (this.data.rewardedVideoAd) {
      this.data.rewardedVideoAd.destroy();
    }
  },
  
  // 初始化激励视频广告
  initRewardedVideoAd() {
    // 如果已经申请了广告位，使用实际的广告位ID
    // 否则使用测试广告位ID
    const adUnitId = app.globalData.adUnitId || 'adunit-test123456';
    
    const rewardedVideoAd = wx.createRewardedVideoAd({
      adUnitId: adUnitId
    });
    
    rewardedVideoAd.onLoad(() => {
      console.log('激励视频广告加载成功');
    });
    
    rewardedVideoAd.onError((err) => {
      console.error('激励视频广告加载失败:', err);
      this.setData({ adLoading: false });
      
      wx.showToast({
        title: '广告加载失败，请稍后重试',
        icon: 'none',
        duration: 2000
      });
    });
    
    rewardedVideoAd.onClose((res) => {
      // 用户完整观看了广告
      if (res && res.isEnded) {
        console.log('用户完整观看了广告');
        this.onAdWatchComplete();
      } else {
        // 用户未完整观看
        console.log('用户未完整观看广告');
        this.setData({ adLoading: false });
        
        wx.showModal({
          title: '提示',
          content: '观看完整广告才能解锁二维码哦~',
          showCancel: false,
          confirmText: '我知道了'
        });
      }
    });
    
    this.setData({ rewardedVideoAd });
  },
  
  // 加载群组数据
  async loadGroupData(groupId) {
    try {
      this.setData({ loading: true });
      
      // 获取群组详情
      const group = await http.get(`/api/groups/${groupId}`, {}, {
        loading: false
      });
      
      this.setData({
        group: group,
        loading: false
      });
      
      // 检查解锁状态
      await this.checkUnlockStatus();
      
    } catch (error) {
      console.error('加载群组失败:', error);
      this.setData({ loading: false });
      
      wx.showToast({
        title: '加载失败',
        icon: 'none',
        duration: 2000
      });
    }
  },
  
  // 检查解锁状态
  async checkUnlockStatus() {
    try {
      // 检查用户是否登录
      if (!app.globalData.isLoggedIn) {
        this.setData({
          isUnlocked: false,
          showUnlockButton: true
        });
        return;
      }
      
      // 调用API检查解锁状态
      const result = await http.get(`/api/unlock/verify/${this.data.groupId}`, {}, {
        loading: false,
        showError: false
      });
      
      if (result && result.is_unlocked) {
        // 已解锁
        this.setData({
          isUnlocked: true,
          unlockRecord: result.unlock_data,
          token: result.unlock_data?.token || '',
          tokenExpireAt: result.unlock_data?.token_expire_at
        });
        
        // 如果有token，获取二维码
        if (result.unlock_data?.token) {
          this.getQrCode(result.unlock_data.token);
        }
      } else {
        // 未解锁
        this.setData({
          isUnlocked: false,
          showUnlockButton: true
        });
      }
      
    } catch (error) {
      console.error('检查解锁状态失败:', error);
      this.setData({
        isUnlocked: false,
        showUnlockButton: true
      });
    }
  },
  
  // 获取二维码
  async getQrCode(token) {
    try {
      const result = await http.get(
        `/api/unlock/qrcode/${this.data.groupId}`,
        { token: token },
        { loading: false }
      );
      
      if (result && result.qr_code_url) {
        this.setData({
          qrCodeUrl: result.qr_code_url
        });
      }
      
    } catch (error) {
      console.error('获取二维码失败:', error);
      wx.showToast({
        title: '获取二维码失败',
        icon: 'none',
        duration: 2000
      });
    }
  },
  
  // 点击解锁按钮
  onUnlockTap() {
    // 检查用户是否登录
    if (!app.globalData.isLoggedIn) {
      wx.showModal({
        title: '提示',
        content: '请先登录后再解锁二维码',
        confirmText: '去登录',
        success: (res) => {
          if (res.confirm) {
            wx.switchTab({
              url: '/pages/mine/mine'
            });
          }
        }
      });
      return;
    }
    
    // 检查是否已解锁
    if (this.data.isUnlocked) {
      wx.showToast({
        title: '您已解锁该群二维码',
        icon: 'success',
        duration: 2000
      });
      return;
    }
    
    // 显示提示
    wx.showModal({
      title: '解锁二维码',
      content: '观看一段短视频广告即可解锁群二维码，是否继续？',
      confirmText: '观看广告',
      cancelText: '取消',
      success: (res) => {
        if (res.confirm) {
          this.showRewardedVideoAd();
        }
      }
    });
  },
  
  // 显示激励视频广告
  showRewardedVideoAd() {
    const { rewardedVideoAd } = this.data;
    
    if (!rewardedVideoAd) {
      wx.showToast({
        title: '广告加载中，请稍后重试',
        icon: 'none',
        duration: 2000
      });
      return;
    }
    
    this.setData({ adLoading: true });
    
    // 显示广告
    rewardedVideoAd.show()
      .then(() => {
        console.log('广告显示成功');
      })
      .catch((err) => {
        console.error('广告显示失败:', err);
        // 失败重试
        rewardedVideoAd.load()
          .then(() => rewardedVideoAd.show())
          .catch(() => {
            this.setData({ adLoading: false });
            
            wx.showToast({
              title: '广告加载失败，请稍后重试',
              icon: 'none',
              duration: 2000
            });
          });
      });
  },
  
  // 广告观看完成
  async onAdWatchComplete() {
    try {
      // 调用后端API记录广告完成
      const result = await http.post('/api/ads/start-watch', {
        ad_id: 1, // 使用默认广告ID
        group_id: this.data.groupId
      }, {
        loading: true,
        loadingText: '解锁中...'
      });
      
      // 完成观看
      const completeResult = await http.post('/api/ads/complete-watch', {
        watch_id: result.watch_id
      }, {
        loading: true,
        loadingText: '处理中...'
      });
      
      if (completeResult && completeResult.is_completed) {
        // 解锁成功
        this.setData({
          isUnlocked: true,
          token: completeResult.token,
          tokenExpireAt: completeResult.token_expire_at
        });
        
        // 获取二维码
        this.getQrCode(completeResult.token);
        
        wx.showToast({
          title: '解锁成功！',
          icon: 'success',
          duration: 2000
        });
      } else {
        throw new Error('解锁失败');
      }
      
    } catch (error) {
      console.error('解锁失败:', error);
      this.setData({ adLoading: false });
      
      wx.showToast({
        title: error.message || '解锁失败，请重试',
        icon: 'none',
        duration: 2000
      });
    }
  },
  
  // 保存二维码到相册
  saveQrCodeToAlbum() {
    if (!this.data.qrCodeUrl) {
      wx.showToast({
        title: '二维码未加载',
        icon: 'none',
        duration: 2000
      });
      return;
    }
    
    wx.showLoading({ title: '保存中...' });
    
    // 下载图片
    wx.downloadFile({
      url: this.data.qrCodeUrl,
      success: (res) => {
        // 保存到相册
        wx.saveImageToPhotosAlbum({
          filePath: res.tempFilePath,
          success: () => {
            wx.hideLoading();
            wx.showToast({
              title: '保存成功',
              icon: 'success',
              duration: 2000
            });
          },
          fail: (err) => {
            wx.hideLoading();
            
            if (err.errMsg.includes('auth deny')) {
              wx.showModal({
                title: '提示',
                content: '需要您授权保存图片到相册',
                confirmText: '去授权',
                success: (res) => {
                  if (res.confirm) {
                    wx.openSetting();
                  }
                }
              });
            } else {
              wx.showToast({
                title: '保存失败',
                icon: 'none',
                duration: 2000
              });
            }
          }
        });
      },
      fail: () => {
        wx.hideLoading();
        wx.showToast({
          title: '下载失败',
          icon: 'none',
          duration: 2000
        });
      }
    });
  },
  
  // 预览二维码
  previewQrCode() {
    if (!this.data.qrCodeUrl) {
      wx.showToast({
        title: '二维码未加载',
        icon: 'none',
        duration: 2000
      });
      return;
    }
    
    wx.previewImage({
      urls: [this.data.qrCodeUrl],
      current: this.data.qrCodeUrl
    });
  },
  
  // 复制群名称
  copyGroupName() {
    if (this.data.group && this.data.group.name) {
      wx.setClipboardData({
        data: this.data.group.name,
        success: () => {
          wx.showToast({
            title: '复制成功',
            icon: 'success',
            duration: 2000
          });
        }
      });
    }
  },
  
  // 分享
  onShareAppMessage() {
    const { group } = this.data;
    
    return {
      title: `${group?.name || '优质社群'} - 社群汇`,
      path: `/pages/group/group?id=${this.data.groupId}&name=${encodeURIComponent(group?.name || '')}`,
      imageUrl: '/images/share-cover.png'
    };
  }
});