// pages/category/category.js - 分类详情页

const app = getApp();
const http = require('../../utils/request.js');

Page({
  data: {
    // 分类信息
    category: null,
    
    // 群组列表
    groups: [],
    
    // 加载状态
    loading: true,
    loadingMore: false,
    
    // 分页信息
    pageInfo: {
      current: 1,
      pageSize: 20,
      total: 0,
      hasMore: true
    },
    
    // 排序选项
    sortOptions: [
      { value: 'created_at', label: '最新' },
      { value: 'member_count', label: '人气' },
      { value: 'sort_order', label: '推荐' }
    ],
    currentSort: 'created_at',
    
    // 筛选条件
    filterRegion: '',
    
    // 是否搜索模式
    isSearchMode: false,
    searchKeyword: ''
  },
  
  onLoad(options) {
    console.log('分类页加载', options);
    
    // 判断是搜索模式还是分类模式
    if (options.search) {
      // 搜索模式
      this.setData({
        isSearchMode: true,
        searchKeyword: decodeURIComponent(options.search)
      });
      this.searchGroups(decodeURIComponent(options.search));
    } else if (options.id) {
      // 分类模式
      const categoryName = options.name ? decodeURIComponent(options.name) : '';
      wx.setNavigationBarTitle({
        title: categoryName || '社群列表'
      });
      this.loadCategoryData(options.id);
    } else {
      // 全部社群
      wx.setNavigationBarTitle({
        title: '全部社群'
      });
      this.loadGroups();
    }
  },
  
  onPullDownRefresh() {
    this.refreshData();
  },
  
  onReachBottom() {
    this.loadMoreData();
  },
  
  // 加载分类数据
  async loadCategoryData(categoryId) {
    try {
      this.setData({ loading: true });
      
      // 并发请求分类信息和群组列表
      const [category, groups] = await Promise.all([
        this.fetchCategoryDetail(categoryId),
        this.fetchGroupsByCategory(categoryId, 1)
      ]);
      
      this.setData({
        category: category,
        groups: groups || [],
        loading: false,
        'pageInfo.current': 1,
        'pageInfo.hasMore': (groups || []).length === this.data.pageInfo.pageSize
      });
      
    } catch (error) {
      console.error('加载分类数据失败:', error);
      this.setData({ loading: false });
      wx.showToast({
        title: '加载失败',
        icon: 'none',
        duration: 2000
      });
    }
  },
  
  // 加载全部群组
  async loadGroups() {
    try {
      this.setData({ loading: true });
      
      const groups = await this.fetchAllGroups(1);
      
      this.setData({
        groups: groups || [],
        loading: false,
        'pageInfo.current': 1,
        'pageInfo.hasMore': (groups || []).length === this.data.pageInfo.pageSize
      });
      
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
  
  // 搜索群组
  async searchGroups(keyword) {
    try {
      this.setData({ loading: true });
      
      wx.setNavigationBarTitle({
        title: `搜索: ${keyword}`
      });
      
      const groups = await this.fetchSearchGroups(keyword, 1);
      
      this.setData({
        groups: groups || [],
        loading: false,
        'pageInfo.current': 1,
        'pageInfo.hasMore': (groups || []).length === this.data.pageInfo.pageSize
      });
      
    } catch (error) {
      console.error('搜索失败:', error);
      this.setData({ loading: false });
      wx.showToast({
        title: '搜索失败',
        icon: 'none',
        duration: 2000
      });
    }
  },
  
  // 刷新数据
  async refreshData() {
    this.setData({
      'pageInfo.current': 1,
      'pageInfo.hasMore': true
    });
    
    if (this.data.isSearchMode) {
      await this.searchGroups(this.data.searchKeyword);
    } else if (this.data.category) {
      await this.loadCategoryData(this.data.category.id);
    } else {
      await this.loadGroups();
    }
    
    wx.stopPullDownRefresh();
  },
  
  // 加载更多
  async loadMoreData() {
    const { pageInfo, groups, category, isSearchMode, searchKeyword } = this.data;
    
    if (!pageInfo.hasMore || this.data.loadingMore) {
      return;
    }
    
    try {
      this.setData({ loadingMore: true });
      
      const nextPage = pageInfo.current + 1;
      let newGroups = [];
      
      if (isSearchMode) {
        newGroups = await this.fetchSearchGroups(searchKeyword, nextPage);
      } else if (category) {
        newGroups = await this.fetchGroupsByCategory(category.id, nextPage);
      } else {
        newGroups = await this.fetchAllGroups(nextPage);
      }
      
      if (newGroups && newGroups.length > 0) {
        this.setData({
          groups: [...groups, ...newGroups],
          'pageInfo.current': nextPage,
          'pageInfo.hasMore': newGroups.length === pageInfo.pageSize
        });
      } else {
        this.setData({ 'pageInfo.hasMore': false });
      }
      
      this.setData({ loadingMore: false });
    } catch (error) {
      console.error('加载更多失败:', error);
      this.setData({ loadingMore: false });
    }
  },
  
  // 获取分类详情
  async fetchCategoryDetail(categoryId) {
    try {
      return await http.get(`/api/categories/${categoryId}`, {}, {
        loading: false,
        showError: false
      });
    } catch (error) {
      console.error('获取分类详情失败:', error);
      return null;
    }
  },
  
  // 获取分类下的群组
  async fetchGroupsByCategory(categoryId, page) {
    try {
      const params = {
        page: page,
        pageSize: this.data.pageInfo.pageSize,
        sort_by: this.data.currentSort
      };
      
      const data = await http.get(`/api/categories/${categoryId}/groups`, params, {
        loading: false,
        showError: false
      });
      
      return data?.groups || [];
    } catch (error) {
      console.error('获取群组失败:', error);
      return [];
    }
  },
  
  // 获取全部群组
  async fetchAllGroups(page) {
    try {
      const params = {
        page: page,
        pageSize: this.data.pageInfo.pageSize,
        sort_by: this.data.currentSort
      };
      
      const data = await http.get('/api/groups', params, {
        loading: false,
        showError: false
      });
      
      return data?.groups || [];
    } catch (error) {
      console.error('获取群组失败:', error);
      return [];
    }
  },
  
  // 搜索群组
  async fetchSearchGroups(keyword, page) {
    try {
      const params = {
        keyword: keyword,
        page: page,
        pageSize: this.data.pageInfo.pageSize
      };
      
      const data = await http.get('/api/groups/search', params, {
        loading: false,
        showError: false
      });
      
      return data?.groups || [];
    } catch (error) {
      console.error('搜索失败:', error);
      return [];
    }
  },
  
  // 事件处理
  
  // 点击群组
  onGroupTap(e) {
    const groupId = e.currentTarget.dataset.id;
    const groupName = e.currentTarget.dataset.name;
    
    wx.navigateTo({
      url: `/pages/group/group?id=${groupId}&name=${encodeURIComponent(groupName)}`
    });
  },
  
  // 切换排序
  onSortChange(e) {
    const sort = e.currentTarget.dataset.sort;
    this.setData({ currentSort: sort });
    this.refreshData();
  },
  
  // 分享
  onShareAppMessage() {
    const { category, isSearchMode, searchKeyword } = this.data;
    
    return {
      title: isSearchMode 
        ? `搜索: ${searchKeyword} - 社群汇` 
        : `${category?.name || '全部社群'} - 社群汇`,
      path: isSearchMode 
        ? `/pages/category/category?search=${encodeURIComponent(searchKeyword)}`
        : `/pages/category/category?id=${category?.id}&name=${encodeURIComponent(category?.name)}`,
      imageUrl: '/images/share-cover.png'
    };
  }
});