import axios from 'axios'
import { ElMessage } from 'element-plus'

// 创建axios实例
const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json'
  }
})

// Token刷新状态
let isRefreshing = false
let failedQueue = []

const processQueue = (error, token = null) => {
  failedQueue.forEach(prom => {
    if (error) {
      prom.reject(error)
    } else {
      prom.resolve(token)
    }
  })
  
  failedQueue = []
}

// 请求拦截器
api.interceptors.request.use(
  (config) => {
    // 从localStorage获取token
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// 响应拦截器
api.interceptors.response.use(
  (response) => {
    return response
  },
  async (error) => {
    const originalRequest = error.config
    
    // 处理错误响应
    if (error.response) {
      const { status, data } = error.response
      
      // 处理401错误（token过期或无效）
      if (status === 401 && !originalRequest._retry) {
        if (isRefreshing) {
          // 如果正在刷新token，将请求加入队列
          return new Promise((resolve, reject) => {
            failedQueue.push({ resolve, reject })
          }).then(token => {
            originalRequest.headers.Authorization = `Bearer ${token}`
            return api(originalRequest)
          }).catch(err => {
            return Promise.reject(err)
          })
        }

        originalRequest._retry = true
        isRefreshing = true

        try {
          // 尝试刷新token（这里使用验证当前token的方式）
          const token = localStorage.getItem('token')
          if (token) {
            const response = await axios.get('/api/auth/me', {
              headers: { Authorization: `Bearer ${token}` }
            })
            
            if (response.data.user) {
              // Token仍然有效，重试原请求
              processQueue(null, token)
              originalRequest.headers.Authorization = `Bearer ${token}`
              return api(originalRequest)
            }
          }
          
          // Token无效，清除认证信息
          throw new Error('Token invalid')
          
        } catch (refreshError) {
          // 刷新失败，清除认证信息
          processQueue(refreshError, null)
          localStorage.removeItem('token')
          localStorage.removeItem('user')
          delete api.defaults.headers.common['Authorization']
          
          ElMessage({
            message: '登录已过期，请重新登录',
            type: 'warning',
            duration: 3000,
            showClose: true
          })
          
          setTimeout(() => {
            window.location.href = '/auth'
          }, 1500)
          
          return Promise.reject(refreshError)
        } finally {
          isRefreshing = false
        }
      }
      
      // 处理403错误
      if (status === 403) {
        const errorMsg = data.error || '权限不足'
        if (errorMsg.includes('访问令牌无效')) {
          ElMessage({
            message: '访问令牌无效，请重新登录',
            type: 'error',
            duration: 4000,
            showClose: true
          })
          // 清除无效token
          localStorage.removeItem('token')
          localStorage.removeItem('user')
          delete api.defaults.headers.common['Authorization']
          setTimeout(() => {
            window.location.href = '/auth'
          }, 2000)
        } else {
          ElMessage.error(errorMsg)
        }
      } else if (status === 404) {
        ElMessage.error(data.error || '请求的资源不存在')
      } else if (status === 500) {
        ElMessage.error(data.error || '服务器内部错误')
      } else {
        ElMessage.error(data.error || '请求失败')
      }
    } else if (error.request) {
      // 网络错误
      ElMessage.error('网络连接失败，请检查网络设置')
    } else {
      // 其他错误
      ElMessage.error('请求失败，请重试')
    }
    
    return Promise.reject(error)
  }
)

export default api