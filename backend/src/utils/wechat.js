// src/utils/wechat.js - 微信工具

const axios = require('axios');
const config = require('../config/config');
const logger = require('./logger');

class WeChatService {
  /**
   * 获取微信access_token
   * @returns {Promise<string>} access_token
   */
  static async getAccessToken() {
    try {
      const url = `https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential&appid=${config.wechat.appId}&secret=${config.wechat.appSecret}`;
      
      const response = await axios.get(url);
      const data = response.data;
      
      if (data.errcode) {
        logger.error('获取微信access_token失败:', data);
        throw new Error(`微信API错误: ${data.errmsg}`);
      }
      
      logger.debug('获取微信access_token成功');
      return data.access_token;
    } catch (error) {
      logger.error('获取微信access_token异常:', error);
      throw new Error('微信服务暂时不可用');
    }
  }
  
  /**
   * 微信登录 - code2session
   * @param {string} code - 微信登录code
   * @returns {Promise<Object>} 会话信息
   */
  static async code2Session(code) {
    try {
      const url = `${config.wechat.loginUrl}?appid=${config.wechat.appId}&secret=${config.wechat.appSecret}&js_code=${code}&grant_type=authorization_code`;
      
      const response = await axios.get(url);
      const data = response.data;
      
      if (data.errcode) {
        logger.error('微信登录失败:', data);
        throw new Error(`微信登录失败: ${data.errmsg} (${data.errcode})`);
      }
      
      logger.debug('微信登录成功', { openid: data.openid });
      return data;
    } catch (error) {
      logger.error('微信登录异常:', error);
      throw new Error('微信登录服务暂时不可用');
    }
  }
  
  /**
   * 获取微信用户信息
   * @param {string} accessToken - access_token
   * @param {string} openid - 用户openid
   * @returns {Promise<Object>} 用户信息
   */
  static async getUserInfo(accessToken, openid) {
    try {
      const url = `https://api.weixin.qq.com/cgi-bin/user/info?access_token=${accessToken}&openid=${openid}&lang=zh_CN`;
      
      const response = await axios.get(url);
      const data = response.data;
      
      if (data.errcode) {
        logger.error('获取微信用户信息失败:', data);
        throw new Error(`获取用户信息失败: ${data.errmsg}`);
      }
      
      logger.debug('获取微信用户信息成功', { openid });
      return data;
    } catch (error) {
      logger.error('获取微信用户信息异常:', error);
      throw new Error('获取用户信息失败');
    }
  }
  
  /**
   * 发送模板消息
   * @param {Object} params - 参数
   * @returns {Promise<boolean>} 是否成功
   */
  static async sendTemplateMessage(params) {
    try {
      const { accessToken, openid, templateId, data, page = null, miniprogramState = 'formal' } = params;
      
      const url = `https://api.weixin.qq.com/cgi-bin/message/subscribe/send?access_token=${accessToken}`;
      
      const requestData = {
        touser: openid,
        template_id: templateId,
        page: page,
        miniprogram_state: miniprogramState,
        data: data,
        lang: 'zh_CN'
      };
      
      const response = await axios.post(url, requestData);
      const result = response.data;
      
      if (result.errcode !== 0) {
        logger.error('发送模板消息失败:', result);
        return false;
      }
      
      logger.debug('发送模板消息成功', { openid, templateId });
      return true;
    } catch (error) {
      logger.error('发送模板消息异常:', error);
      return false;
    }
  }
  
  /**
   * 生成小程序码
   * @param {string} accessToken - access_token
   * @param {Object} params - 参数
   * @returns {Promise<Buffer>} 小程序码图片Buffer
   */
  static async createWXACode(accessToken, params) {
    try {
      const url = `https://api.weixin.qq.com/wxa/getwxacode?access_token=${accessToken}`;
      
      const response = await axios.post(url, params, {
        responseType: 'arraybuffer'
      });
      
      // 检查是否返回错误
      const contentType = response.headers['content-type'];
      if (contentType && contentType.includes('application/json')) {
        const errorData = JSON.parse(response.data.toString());
        logger.error('生成小程序码失败:', errorData);
        throw new Error(`生成小程序码失败: ${errorData.errmsg}`);
      }
      
      logger.debug('生成小程序码成功');
      return response.data;
    } catch (error) {
      logger.error('生成小程序码异常:', error);
      throw new Error('生成小程序码失败');
    }
  }
  
  /**
   * 验证消息签名
   * @param {Object} params - 参数
   * @returns {boolean} 签名是否有效
   */
  static verifyMessageSignature(params) {
    const { signature, timestamp, nonce, token } = params;
    
    // 按字典序排序
    const arr = [token, timestamp, nonce].sort();
    const str = arr.join('');
    
    // 创建hash
    const crypto = require('crypto');
    const sha1 = crypto.createHash('sha1');
    sha1.update(str);
    const hash = sha1.digest('hex');
    
    return hash === signature;
  }
  
  /**
   * 解密用户信息
   * @param {string} sessionKey - 会话密钥
   * @param {string} encryptedData - 加密数据
   * @param {string} iv - 初始向量
   * @returns {Object} 解密后的用户信息
   */
  static decryptUserInfo(sessionKey, encryptedData, iv) {
    try {
      const crypto = require('crypto');
      
      // base64解码
      const sessionKeyBuffer = Buffer.from(sessionKey, 'base64');
      const encryptedDataBuffer = Buffer.from(encryptedData, 'base64');
      const ivBuffer = Buffer.from(iv, 'base64');
      
      // 解密
      const decipher = crypto.createDecipheriv('aes-128-cbc', sessionKeyBuffer, ivBuffer);
      decipher.setAutoPadding(true);
      
      let decoded = decipher.update(encryptedDataBuffer, 'binary', 'utf8');
      decoded += decipher.final('utf8');
      
      const userInfo = JSON.parse(decoded);
      
      logger.debug('解密用户信息成功', { openid: userInfo.openId });
      return userInfo;
    } catch (error) {
      logger.error('解密用户信息失败:', error);
      throw new Error('解密用户信息失败');
    }
  }
  
  /**
   * 验证广告观看有效性（模拟）
   * 实际生产环境需要接入微信广告验证API
   * @param {Object} params - 广告参数
   * @returns {Promise<boolean>} 是否有效
   */
  static async verifyAdWatch(params) {
    // 这里模拟广告验证
    // 实际应该调用微信广告验证API
    logger.debug('广告验证（模拟）', params);
    
    // 模拟验证成功
    return true;
  }
}

module.exports = WeChatService;