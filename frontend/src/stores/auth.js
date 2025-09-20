import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import api from '@/utils/api'

export const useAuthStore = defineStore('auth', () => {
  // 状态
  const token = ref(localStorage.getItem('token') || '')
  const user = ref(JSON.parse(localStorage.getItem('user') || 'null'))
  const loading = ref(false)

  // 计算属性
  const isAuthenticated = computed(() => !!token.value && !!user.value)
  const isAdmin = computed(() => user.value?.role === 'admin' || user.value?.role === 'super_admin')
  const isSuperAdmin = computed(() => user.value?.role === 'super_admin')

  // 方法
  const setAuth = (authData) => {
    token.value = authData.access_token
    user.value = authData.user
    
    // 保存到本地存储
    localStorage.setItem('token', authData.access_token)
    localStorage.setItem('user', JSON.stringify(authData.user))
    
    // 设置API默认请求头
    api.defaults.headers.common['Authorization'] = `Bearer ${authData.access_token}`
  }

  const clearAuth = () => {
    token.value = ''
    user.value = null
    
    // 清除本地存储
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    
    // 清除API请求头
    delete api.defaults.headers.common['Authorization']
  }

  const login = async (credentials) => {
    try {
      loading.value = true
      const response = await api.post('/auth/login', credentials)
      
      if (response.data.access_token) {
        setAuth(response.data)
        return { success: true, message: response.data.message }
      } else {
        throw new Error('登录响应格式错误')
      }
    } catch (error) {
      const message = error.response?.data?.error || '登录失败，请重试'
      return { success: false, message }
    } finally {
      loading.value = false
    }
  }

  const register = async (userData) => {
    try {
      loading.value = true
      const response = await api.post('/auth/register', userData)
      
      if (response.data.access_token) {
        setAuth(response.data)
        return { success: true, message: response.data.message }
      } else {
        throw new Error('注册响应格式错误')
      }
    } catch (error) {
      const message = error.response?.data?.error || '注册失败，请重试'
      return { success: false, message }
    } finally {
      loading.value = false
    }
  }

  const logout = () => {
    clearAuth()
  }

  const refreshProfile = async () => {
    try {
      const response = await api.get('/auth/me')
      user.value = response.data.user
      localStorage.setItem('user', JSON.stringify(response.data.user))
      return true
    } catch (error) {
      console.error('刷新用户信息失败:', error)
      // 如果刷新失败，清除认证信息
      if (error.response?.status === 401 || error.response?.status === 403) {
        clearAuth()
      }
      return false
    }
  }

  // 检查token有效性
  const validateToken = async () => {
    if (!token.value) {
      return false
    }
    
    try {
      const response = await api.get('/auth/me')
      if (response.data.user) {
        user.value = response.data.user
        localStorage.setItem('user', JSON.stringify(response.data.user))
        return true
      }
      return false
    } catch (error) {
      console.error('Token验证失败:', error)
      clearAuth()
      return false
    }
  }

  // 初始化时设置API请求头
  if (token.value) {
    api.defaults.headers.common['Authorization'] = `Bearer ${token.value}`
  }

  return {
    // 状态
    token,
    user,
    loading,

    // 计算属性
    isAuthenticated,
    isAdmin,
    isSuperAdmin,

    // 方法
    login,
    register,
    logout,
    refreshProfile,
    validateToken,
    setAuth,
    clearAuth
  }
})