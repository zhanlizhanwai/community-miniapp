// utils/request.js - 网络请求封装

const app = getApp();

// 基础请求方法
function request(options) {
  const defaultOptions = {
    url: '',
    method: 'GET',
    data: {},
    header: {},
    timeout: app.globalData.apiTimeout,
    loading: true,
    loadingText: '加载中...',
    showError: true
  };
  
  const config = { ...defaultOptions, ...options };
  
  // 显示加载提示
  if (config.loading) {
    wx.showLoading({
      title: config.loadingText,
      mask: true
    });
  }
  
  // 获取token
  const token = wx.getStorageSync('token');
  
  // 设置请求头
  const header = {
    'Content-Type': 'application/json',
    'Authorization': token ? `Bearer ${token}` : '',
    ...config.header
  };
  
  // 构建完整URL
  const fullUrl = config.url.startsWith('http') ? config.url : app.globalData.apiBaseUrl + config.url;
  
  return new Promise((resolve, reject) => {
    wx.request({
      url: fullUrl,
      method: config.method,
      data: config.data,
      header: header,
      timeout: config.timeout,
      success: (res) => {
        // 隐藏加载提示
        if (config.loading) {
          wx.hideLoading();
        }
        
        // 处理响应
        handleResponse(res, config, resolve, reject);
      },
      fail: (err) => {
        // 隐藏加载提示
        if (config.loading) {
          wx.hideLoading();
        }
        
        // 网络错误处理
        handleNetworkError(err, config, reject);
      }
    });
  });
}

// 处理响应
function handleResponse(res, config, resolve, reject) {
  const { statusCode, data } = res;
  
  // HTTP状态码检查
  if (statusCode === 200) {
    // 业务状态码检查
    if (data.code === 0 || data.code === 200) {
      // 成功
      resolve(data.data || data);
    } else {
      // 业务错误
      handleBusinessError(data, config, reject);
    }
  } else {
    // HTTP错误
    handleHttpError(statusCode, data, config, reject);
  }
}

// 处理业务错误
function handleBusinessError(data, config, reject) {
  const { code, message } = data;
  
  // 显示错误提示
  if (config.showError) {
    wx.showToast({
      title: message || '请求失败',
      icon: 'none',
      duration: 2000
    });
  }
  
  // 特殊错误码处理
  switch (code) {
    case 401: // 未授权
      handleUnauthorized();
      break;
    case 403: // 禁止访问
      handleForbidden();
      break;
    case 404: // 资源不存在
      handleNotFound();
      break;
    case 500: // 服务器错误
      handleServerError();
      break;
  }
  
  reject(new Error(message || `业务错误: ${code}`));
}

// 处理HTTP错误
function handleHttpError(statusCode, data, config, reject) {
  let errorMessage = '';
  
  switch (statusCode) {
    case 400:
      errorMessage = '请求参数错误';
      break;
    case 401:
      errorMessage = '未授权，请重新登录';
      handleUnauthorized();
      break;
    case 403:
      errorMessage = '禁止访问';
      break;
    case 404:
      errorMessage = '资源不存在';
      break;
    case 500:
      errorMessage = '服务器内部错误';
      break;
    case 502:
      errorMessage = '网关错误';
      break;
    case 503:
      errorMessage = '服务不可用';
      break;
    default:
      errorMessage = `请求失败 (${statusCode})`;
  }
  
  // 显示错误提示
  if (config.showError) {
    wx.showToast({
      title: errorMessage,
      icon: 'none',
      duration: 2000
    });
  }
  
  reject(new Error(errorMessage));
}

// 处理网络错误
function handleNetworkError(err, config, reject) {
  console.error('网络请求失败:', err);
  
  // 显示错误提示
  if (config.showError) {
    wx.showToast({
      title: '网络连接失败，请检查网络',
      icon: 'none',
      duration: 2000
    });
  }
  
  reject(new Error('网络连接失败'));
}

// 处理未授权
function handleUnauthorized() {
  // 清除登录状态
  wx.removeStorageSync('token');
  wx.removeStorageSync('userInfo');
  
  // 更新全局状态
  const app = getApp();
  app.globalData.isLoggedIn = false;
  app.globalData.userInfo = null;
  
  // 跳转到登录页面或显示登录弹窗
  wx.showModal({
    title: '登录已过期',
    content: '请重新登录',
    showCancel: false,
    success: () => {
      // 可以根据需要跳转到登录页面
      // wx.reLaunch({ url: '/pages/login/login' });
    }
  });
}

// 处理禁止访问
function handleForbidden() {
  wx.showToast({
    title: '无权限访问',
    icon: 'none',
    duration: 2000
  });
}

// 处理资源不存在
function handleNotFound() {
  wx.showToast({
    title: '资源不存在',
    icon: 'none',
    duration: 2000
  });
}

// 处理服务器错误
function handleServerError() {
  wx.showToast({
    title: '服务器错误，请稍后重试',
    icon: 'none',
    duration: 2000
  });
}

// 便捷请求方法
const http = {
  // GET请求
  get(url, data = {}, options = {}) {
    return request({
      url,
      method: 'GET',
      data,
      ...options
    });
  },
  
  // POST请求
  post(url, data = {}, options = {}) {
    return request({
      url,
      method: 'POST',
      data,
      ...options
    });
  },
  
  // PUT请求
  put(url, data = {}, options = {}) {
    return request({
      url,
      method: 'PUT',
      data,
      ...options
    });
  },
  
  // DELETE请求
  delete(url, data = {}, options = {}) {
    return request({
      url,
      method: 'DELETE',
      data,
      ...options
    });
  },
  
  // 上传文件
  upload(url, filePath, name = 'file', formData = {}, options = {}) {
    return new Promise((resolve, reject) => {
      const token = wx.getStorageSync('token');
      const fullUrl = url.startsWith('http') ? url : app.globalData.apiBaseUrl + url;
      
      wx.uploadFile({
        url: fullUrl,
        filePath: filePath,
        name: name,
        formData: formData,
        header: {
          'Authorization': token ? `Bearer ${token}` : ''
        },
        success: (res) => {
          if (res.statusCode === 200) {
            try {
              const data = JSON.parse(res.data);
              if (data.code === 0 || data.code === 200) {
                resolve(data.data || data);
              } else {
                if (options.showError !== false) {
                  wx.showToast({
                    title: data.message || '上传失败',
                    icon: 'none',
                    duration: 2000
                  });
                }
                reject(new Error(data.message || '上传失败'));
              }
            } catch (err) {
              reject(new Error('解析响应数据失败'));
            }
          } else {
            if (options.showError !== false) {
              wx.showToast({
                title: `上传失败 (${res.statusCode})`,
                icon: 'none',
                duration: 2000
              });
            }
            reject(new Error(`上传失败 (${res.statusCode})`));
          }
        },
        fail: (err) => {
          if (options.showError !== false) {
            wx.showToast({
              title: '上传失败，请检查网络',
              icon: 'none',
              duration: 2000
            });
          }
          reject(err);
        }
      });
    });
  },
  
  // 下载文件
  download(url, options = {}) {
    return new Promise((resolve, reject) => {
      const token = wx.getStorageSync('token');
      const fullUrl = url.startsWith('http') ? url : app.globalData.apiBaseUrl + url;
      
      wx.downloadFile({
        url: fullUrl,
        header: {
          'Authorization': token ? `Bearer ${token}` : ''
        },
        success: (res) => {
          if (res.statusCode === 200) {
            resolve(res.tempFilePath);
          } else {
            if (options.showError !== false) {
              wx.showToast({
                title: `下载失败 (${res.statusCode})`,
                icon: 'none',
                duration: 2000
              });
            }
            reject(new Error(`下载失败 (${res.statusCode})`));
          }
        },
        fail: (err) => {
          if (options.showError !== false) {
            wx.showToast({
              title: '下载失败，请检查网络',
              icon: 'none',
              duration: 2000
            });
          }
          reject(err);
        }
      });
    });
  }
};

// 导出
module.exports = http;