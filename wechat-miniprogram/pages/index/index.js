// pages/index/index.js - 首页

const app = getApp();
const http = require('../../utils/request.js');

Page({
  data: {
    // 分类数据
    categories: [],
    
    // 热门群组
    hotGroups: [],
    
    // 加载状态
    loading: true,
    refreshing: false,
    
    // 搜索关键词
    searchKeyword: '',
    
    // 当前选中的分类
    currentCategoryId: null,
    
    // 分页信息
    pageInfo: {
      current: 1,
      pageSize: 10,
      total: 0,
      hasMore: true
    }
  },
  
  onLoad(options) {
    console.log('首页加载', options);
    this.loadData();
  },
  
  onShow() {
    console.log('首页显示');
  },
  
  onPullDownRefresh() {
    console.log('下拉刷新');
    this.refreshData();
  },
  
  onReachBottom() {
    console.log('上拉加载更多');
    this.loadMoreData();
  },
  
  // 加载数据
  async loadData() {
    try {
      this.setData({ loading: true });
      
      // 并发请求分类和热门群组
      const [categories, hotGroups] = await Promise.all([
        this.fetchCategories(),
        this.fetchHotGroups()
      ]);
      
      this.setData({
        categories: categories || [],
        hotGroups: hotGroups || [],
        loading: false
      });
    } catch (error) {
      console.error('加载数据失败:', error);
      this.setData({ loading: false });
      wx.showToast({
        title: '加载失败',
        icon: 'none',
        duration: 2000
      });
    }
  },
  
  // 刷新数据
  async refreshData() {
    try {
      this.setData({ refreshing: true });
      
      // 重置分页
      this.setData({
        'pageInfo.current': 1,
        'pageInfo.hasMore': true
      });
      
      // 重新加载数据
      await this.loadData();
      
      this.setData({ refreshing: false });
      wx.stopPullDownRefresh();
      wx.showToast({
        title: '刷新成功',
        icon: 'success',
        duration: 1500
      });
    } catch (error) {
      console.error('刷新失败:', error);
      this.setData({ refreshing: false });
      wx.stopPullDownRefresh();
      wx.showToast({
        title: '刷新失败',
        icon: 'none',
        duration: 2000
      });
    }
  },
  
  // 加载更多数据
  async loadMoreData() {
    const { pageInfo, currentCategoryId } = this.data;
    
    if (!pageInfo.hasMore || this.data.loadingMore) {
      return;
    }
    
    try {
      this.setData({ loadingMore: true });
      
      const nextPage = pageInfo.current + 1;
      const groups = await this.fetchGroupsByCategory(currentCategoryId, nextPage);
      
      if (groups && groups.length > 0) {
        this.setData({
          hotGroups: [...this.data.hotGroups, ...groups],
          'pageInfo.current': nextPage,
          'pageInfo.hasMore': groups.length === pageInfo.pageSize
        });
      } else {
        this.setData({ 'pageInfo.hasMore': false });
      }
      
      this.setData({ loadingMore: false });
    } catch (error) {
      console.error('加载更多失败:', error);
      this.setData({ loadingMore: false });
      wx.showToast({
        title: '加载失败',
        icon: 'none',
        duration: 2000
      });
    }
  },
  
  // 获取分类数据
  async fetchCategories() {
    try {
      const data = await http.get('/api/categories', {
        is_active: 1
      }, {
        loading: false,
        showError: false
      });
      
      // 添加默认的"全部"分类
      const categories = [
        { id: null, name: '全部', icon: '/images/category-all.png' },
        ...(data || [])
      ];
      
      return categories;
    } catch (error) {
      console.error('获取分类失败:', error);
      return [];
    }
  },
  
  // 获取热门群组
  async fetchHotGroups() {
    try {
      const data = await http.get('/api/groups/hot', {
        limit: 10
      }, {
        loading: false,
        showError: false
      });
      
      return data || [];
    } catch (error) {
      console.error('获取热门群组失败:', error);
      return [];
    }
  },
  
  // 按分类获取群组
  async fetchGroupsByCategory(categoryId, page = 1) {
    try {
      const params = {
        page: page,
        pageSize: this.data.pageInfo.pageSize
      };
      
      if (categoryId) {
        params.category_id = categoryId;
      }
      
      const data = await http.get('/api/groups', params, {
        loading: false,
        showError: false
      });
      
      return data?.list || [];
    } catch (error) {
      console.error('获取群组失败:', error);
      return [];
    }
  },
  
  // 搜索群组
  async searchGroups(keyword) {
    try {
      const data = await http.get('/api/groups/search', {
        keyword: keyword,
        limit: 20
      }, {
        loading: false,
        showError: false
      });
      
      return data || [];
    } catch (error) {
      console.error('搜索失败:', error);
      return [];
    }
  },
  
  // 事件处理函数
  
  // 点击分类
  onCategoryTap(e) {
    const categoryId = e.currentTarget.dataset.id;
    const categoryName = e.currentTarget.dataset.name;
    
    console.log('点击分类:', categoryId, categoryName);
    
    // 更新当前选中的分类
    this.setData({ currentCategoryId: categoryId });
    
    // 跳转到分类页面
    if (categoryId) {
      wx.navigateTo({
        url: `/pages/category/category?id=${categoryId}&name=${encodeURIComponent(categoryName)}`
      });
    } else {
      // 如果是"全部"，在首页显示所有群组
      this.loadData();
    }
  },
  
  // 点击群组
  onGroupTap(e) {
    const groupId = e.currentTarget.dataset.id;
    const groupName = e.currentTarget.dataset.name;
    
    console.log('点击群组:', groupId, groupName);
    
    // 跳转到群详情页面
    wx.navigateTo({
      url: `/pages/group/group?id=${groupId}&name=${encodeURIComponent(groupName)}`
    });
  },
  
  // 搜索输入
  onSearchInput(e) {
    this.setData({ searchKeyword: e.detail.value });
  },
  
  // 搜索确认
  onSearchConfirm(e) {
    const keyword = e.detail.value.trim();
    
    if (!keyword) {
      wx.showToast({
        title: '请输入搜索关键词',
        icon: 'none',
        duration: 2000
      });
      return;
    }
    
    console.log('搜索关键词:', keyword);
    
    // 跳转到搜索页面或显示搜索结果
    wx.navigateTo({
      url: `/pages/category/category?search=${encodeURIComponent(keyword)}`
    });
  },
  
  // 跳转到个人中心
  goToMine() {
    wx.switchTab({
      url: '/pages/mine/mine'
    });
  },
  
  // 分享功能
  onShareAppMessage() {
    return {
      title: '社群汇 - 发现优质社群，扫码加入',
      path: '/pages/index/index',
      imageUrl: '/images/share-cover.png'
    };
  },
  
  onShareTimeline() {
    return {
      title: '社群汇 - 发现优质社群，扫码加入',
      query: '',
      imageUrl: '/images/share-cover.png'
    };
  }
});