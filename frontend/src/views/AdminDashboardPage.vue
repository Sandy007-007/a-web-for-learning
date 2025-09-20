<template>
  <div class="admin-dashboard">
    <div class="dashboard-header">
      <h1>管理员控制台</h1>
      <div class="header-actions">
        <el-button type="primary" @click="refreshData">
          <el-icon><Refresh /></el-icon>
          刷新数据
        </el-button>
      </div>
    </div>
    
    <!-- 统计概览 -->
    <div class="stats-overview">
      <div class="stat-card">
        <div class="stat-icon users">
          <el-icon><User /></el-icon>
        </div>
        <div class="stat-content">
          <h3>{{ stats.totalUsers }}</h3>
          <p>总用户数</p>
          <span class="stat-change positive">+{{ stats.newUsersThisMonth }}</span>
        </div>
      </div>
      
      <div class="stat-card">
        <div class="stat-icon projects">
          <el-icon><Folder /></el-icon>
        </div>
        <div class="stat-content">
          <h3>{{ stats.totalProjects }}</h3>
          <p>项目总数</p>
          <span class="stat-change positive">+{{ stats.newProjectsThisMonth }}</span>
        </div>
      </div>
      
      <div class="stat-card">
        <div class="stat-icon tasks">
          <el-icon><Document /></el-icon>
        </div>
        <div class="stat-content">
          <h3>{{ stats.totalTasks }}</h3>
          <p>任务总数</p>
          <span class="stat-change neutral">{{ stats.completedTasksRate }}% 完成率</span>
        </div>
      </div>
      
      <div class="stat-card">
        <div class="stat-icon content">
          <el-icon><Reading /></el-icon>
        </div>
        <div class="stat-content">
          <h3>{{ stats.totalContent }}</h3>
          <p>学习内容</p>
          <span class="stat-change positive">+{{ stats.newContentThisMonth }}</span>
        </div>
      </div>
    </div>
    
    <!-- 主要内容区域 -->
    <div class="dashboard-content">
      <div class="left-panel">
        <!-- 用户管理 -->
        <div class="panel-card">
          <div class="card-header">
            <h3>用户管理</h3>
            <el-button size="small" @click="showUserDialog = true">
              <el-icon><Plus /></el-icon>
              添加用户
            </el-button>
          </div>
          
          <div class="user-list">
            <div v-if="loading.users" class="loading">
              <el-skeleton :rows="3" animated />
            </div>
            
            <div v-else>
              <div 
                v-for="user in recentUsers" 
                :key="user.id" 
                class="user-item"
              >
                <el-avatar :size="40" :src="user.avatar">
                  <el-icon><User /></el-icon>
                </el-avatar>
                
                <div class="user-info">
                  <h4>{{ user.name || user.email }}</h4>
                  <p>{{ user.email }}</p>
                  <el-tag 
                    :type="user.role === 'admin' ? 'success' : 'info'" 
                    size="small"
                  >
                    {{ user.role === 'admin' ? '管理员' : '学员' }}
                  </el-tag>
                </div>
                
                <div class="user-actions">
                  <el-dropdown @command="(command) => handleUserAction(command, user)">
                    <el-button size="small" circle>
                      <el-icon><More /></el-icon>
                    </el-button>
                    <template #dropdown>
                      <el-dropdown-menu>
                        <el-dropdown-item command="edit">编辑</el-dropdown-item>
                        <el-dropdown-item command="delete" divided>删除</el-dropdown-item>
                      </el-dropdown-menu>
                    </template>
                  </el-dropdown>
                </div>
              </div>
            </div>
          </div>
          
          <div class="card-footer">
            <el-button text @click="$router.push('/admin/users')">
              查看全部用户 →
            </el-button>
          </div>
        </div>
        
        <!-- 系统日志 -->
        <div class="panel-card">
          <div class="card-header">
            <h3>系统日志</h3>
            <el-button size="small" @click="refreshLogs">
              <el-icon><Refresh /></el-icon>
            </el-button>
          </div>
          
          <div class="log-list">
            <div v-if="loading.logs" class="loading">
              <el-skeleton :rows="4" animated />
            </div>
            
            <div v-else>
              <div 
                v-for="log in recentLogs" 
                :key="log.id" 
                class="log-item"
              >
                <div class="log-time">{{ formatTime(log.created_at) }}</div>
                <div class="log-content">
                  <el-tag 
                    :type="getLogType(log.level)" 
                    size="small"
                  >
                    {{ log.level }}
                  </el-tag>
                  <span>{{ log.message }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      <div class="right-panel">
        <!-- 项目概览 -->
        <div class="panel-card">
          <div class="card-header">
            <h3>项目概览</h3>
            <el-button size="small" @click="$router.push('/admin/projects')">
              管理项目
            </el-button>
          </div>
          
          <div class="project-chart">
            <div v-if="loading.projects" class="loading">
              <el-skeleton :rows="6" animated />
            </div>
            
            <div v-else class="chart-container">
              <!-- 这里可以集成图表库如 ECharts -->
              <div class="simple-chart">
                <div class="chart-title">项目状态分布</div>
                <div class="chart-data">
                  <div class="data-item">
                    <div class="data-label">进行中</div>
                    <div class="data-value">{{ projectStats.active }}</div>
                    <div class="data-bar">
                      <div 
                        class="bar-fill active" 
                        :style="{ width: (projectStats.active / projectStats.total * 100) + '%' }"
                      ></div>
                    </div>
                  </div>
                  
                  <div class="data-item">
                    <div class="data-label">已完成</div>
                    <div class="data-value">{{ projectStats.completed }}</div>
                    <div class="data-bar">
                      <div 
                        class="bar-fill completed" 
                        :style="{ width: (projectStats.completed / projectStats.total * 100) + '%' }"
                      ></div>
                    </div>
                  </div>
                  
                  <div class="data-item">
                    <div class="data-label">已暂停</div>
                    <div class="data-value">{{ projectStats.paused }}</div>
                    <div class="data-bar">
                      <div 
                        class="bar-fill paused" 
                        :style="{ width: (projectStats.paused / projectStats.total * 100) + '%' }"
                      ></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        <!-- 快速操作 -->
        <div class="panel-card">
          <div class="card-header">
            <h3>快速操作</h3>
          </div>
          
          <div class="quick-actions">
            <el-button 
              type="primary" 
              size="large" 
              @click="$router.push('/projects/create')"
            >
              <el-icon><Plus /></el-icon>
              创建项目
            </el-button>
            
            <el-button 
              type="success" 
              size="large" 
              @click="showUserDialog = true"
            >
              <el-icon><UserFilled /></el-icon>
              添加用户
            </el-button>
            
            <el-button 
              type="info" 
              size="large" 
              @click="$router.push('/admin/content')"
            >
              <el-icon><Document /></el-icon>
              管理内容
            </el-button>
            
            <el-button 
              type="warning" 
              size="large" 
              @click="exportData"
            >
              <el-icon><Download /></el-icon>
              导出数据
            </el-button>
          </div>
        </div>
      </div>
    </div>
    
    <!-- 添加用户对话框 -->
    <el-dialog 
      v-model="showUserDialog" 
      title="添加用户" 
      width="500px"
    >
      <el-form 
        ref="userFormRef" 
        :model="userForm" 
        :rules="userRules" 
        label-width="80px"
      >
        <el-form-item label="邮箱" prop="email">
          <el-input v-model="userForm.email" placeholder="请输入邮箱" />
        </el-form-item>
        
        <el-form-item label="姓名" prop="name">
          <el-input v-model="userForm.name" placeholder="请输入姓名" />
        </el-form-item>
        
        <el-form-item label="角色" prop="role">
          <el-select v-model="userForm.role" placeholder="请选择角色">
            <el-option label="学员" value="learner" />
            <el-option label="管理员" value="admin" />
          </el-select>
        </el-form-item>
        
        <el-form-item label="初始密码" prop="password">
          <el-input 
            v-model="userForm.password" 
            type="password" 
            placeholder="请输入初始密码" 
            show-password
          />
        </el-form-item>
      </el-form>
      
      <template #footer>
        <el-button @click="showUserDialog = false">取消</el-button>
        <el-button type="primary" @click="createUser" :loading="loading.createUser">
          创建用户
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, computed } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useRouter } from 'vue-router'
import api from '@/utils/api'

const router = useRouter()

// 响应式数据
const loading = reactive({
  users: true,
  projects: true,
  logs: true,
  createUser: false
})

const stats = reactive({
  totalUsers: 0,
  newUsersThisMonth: 0,
  totalProjects: 0,
  newProjectsThisMonth: 0,
  totalTasks: 0,
  completedTasksRate: 0,
  totalContent: 0,
  newContentThisMonth: 0
})

const recentUsers = ref([])
const recentLogs = ref([])
const projectStats = reactive({
  total: 0,
  active: 0,
  completed: 0,
  paused: 0
})

const showUserDialog = ref(false)
const userFormRef = ref()
const userForm = reactive({
  email: '',
  name: '',
  role: 'learner',
  password: ''
})

const userRules = {
  email: [
    { required: true, message: '请输入邮箱', trigger: 'blur' },
    { type: 'email', message: '请输入正确的邮箱格式', trigger: 'blur' }
  ],
  name: [
    { required: true, message: '请输入姓名', trigger: 'blur' }
  ],
  role: [
    { required: true, message: '请选择角色', trigger: 'change' }
  ],
  password: [
    { required: true, message: '请输入初始密码', trigger: 'blur' },
    { min: 6, message: '密码长度不能少于6位', trigger: 'blur' }
  ]
}

// 获取统计数据
const fetchStats = async () => {
  try {
    const response = await api.get('/admin/stats')
    Object.assign(stats, response.data)
  } catch (error) {
    console.error('获取统计数据失败:', error)
  }
}

// 获取最近用户
const fetchRecentUsers = async () => {
  try {
    loading.users = true
    const response = await api.get('/admin/users/recent')
    recentUsers.value = response.data.users || []
  } catch (error) {
    console.error('获取用户列表失败:', error)
  } finally {
    loading.users = false
  }
}

// 获取项目统计
const fetchProjectStats = async () => {
  try {
    loading.projects = true
    const response = await api.get('/admin/projects/stats')
    Object.assign(projectStats, response.data)
  } catch (error) {
    console.error('获取项目统计失败:', error)
  } finally {
    loading.projects = false
  }
}

// 获取系统日志
const fetchLogs = async () => {
  try {
    loading.logs = true
    const response = await api.get('/admin/logs/recent')
    recentLogs.value = response.data.logs || []
  } catch (error) {
    console.error('获取系统日志失败:', error)
  } finally {
    loading.logs = false
  }
}

// 刷新所有数据
const refreshData = async () => {
  await Promise.all([
    fetchStats(),
    fetchRecentUsers(),
    fetchProjectStats(),
    fetchLogs()
  ])
  ElMessage.success('数据刷新成功')
}

// 刷新日志
const refreshLogs = () => {
  fetchLogs()
}

// 处理用户操作
const handleUserAction = async (command, user) => {
  switch (command) {
    case 'edit':
      ElMessage.info('编辑用户功能开发中...')
      break
      
    case 'delete':
      try {
        await ElMessageBox.confirm(
          `确定要删除用户 ${user.email} 吗？`,
          '确认删除',
          {
            confirmButtonText: '确定',
            cancelButtonText: '取消',
            type: 'warning'
          }
        )
        
        await api.delete(`/admin/users/${user.id}`)
        ElMessage.success('用户删除成功')
        fetchRecentUsers()
        fetchStats()
      } catch (error) {
        if (error !== 'cancel') {
          console.error('删除用户失败:', error)
          ElMessage.error('删除用户失败')
        }
      }
      break
  }
}

// 创建用户
const createUser = async () => {
  try {
    await userFormRef.value.validate()
    
    loading.createUser = true
    await api.post('/admin/users', userForm)
    
    ElMessage.success('用户创建成功')
    showUserDialog.value = false
    
    // 重置表单
    Object.assign(userForm, {
      email: '',
      name: '',
      role: 'learner',
      password: ''
    })
    
    // 刷新数据
    fetchRecentUsers()
    fetchStats()
  } catch (error) {
    console.error('创建用户失败:', error)
    ElMessage.error('创建用户失败')
  } finally {
    loading.createUser = false
  }
}

// 导出数据
const exportData = () => {
  ElMessage.info('数据导出功能开发中...')
}

// 格式化时间
const formatTime = (dateString) => {
  if (!dateString) return ''
  const date = new Date(dateString)
  return date.toLocaleString('zh-CN')
}

// 获取日志类型
const getLogType = (level) => {
  switch (level) {
    case 'ERROR': return 'danger'
    case 'WARN': return 'warning'
    case 'INFO': return 'info'
    default: return ''
  }
}

// 组件挂载时获取数据
onMounted(() => {
  refreshData()
})
</script>

<style scoped>
.admin-dashboard {
  padding: 24px;
  background-color: #f5f7fa;
  min-height: 100vh;
}

.dashboard-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}

.dashboard-header h1 {
  margin: 0;
  color: #303133;
  font-size: 28px;
  font-weight: 600;
}

.stats-overview {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 20px;
  margin-bottom: 24px;
}

.stat-card {
  background: white;
  border-radius: 12px;
  padding: 24px;
  display: flex;
  align-items: center;
  gap: 16px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  transition: transform 0.2s;
}

.stat-card:hover {
  transform: translateY(-2px);
}

.stat-icon {
  width: 60px;
  height: 60px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  color: white;
}

.stat-icon.users {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.stat-icon.projects {
  background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
}

.stat-icon.tasks {
  background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
}

.stat-icon.content {
  background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%);
}

.stat-content h3 {
  margin: 0 0 4px 0;
  font-size: 32px;
  font-weight: 700;
  color: #303133;
}

.stat-content p {
  margin: 0 0 8px 0;
  color: #909399;
  font-size: 14px;
}

.stat-change {
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 12px;
}

.stat-change.positive {
  background-color: #f0f9ff;
  color: #67c23a;
}

.stat-change.neutral {
  background-color: #f5f7fa;
  color: #909399;
}

.dashboard-content {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24px;
}

.panel-card {
  background: white;
  border-radius: 12px;
  padding: 24px;
  margin-bottom: 24px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  padding-bottom: 16px;
  border-bottom: 1px solid #e4e7ed;
}

.card-header h3 {
  margin: 0;
  color: #303133;
  font-size: 18px;
  font-weight: 600;
}

.user-list {
  max-height: 400px;
  overflow-y: auto;
}

.user-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid #f0f2f5;
}

.user-item:last-child {
  border-bottom: none;
}

.user-info {
  flex: 1;
}

.user-info h4 {
  margin: 0 0 4px 0;
  font-size: 14px;
  color: #303133;
}

.user-info p {
  margin: 0 0 8px 0;
  font-size: 12px;
  color: #909399;
}

.card-footer {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid #e4e7ed;
  text-align: center;
}

.log-list {
  max-height: 300px;
  overflow-y: auto;
}

.log-item {
  padding: 8px 0;
  border-bottom: 1px solid #f0f2f5;
}

.log-item:last-child {
  border-bottom: none;
}

.log-time {
  font-size: 12px;
  color: #c0c4cc;
  margin-bottom: 4px;
}

.log-content {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.chart-container {
  padding: 20px 0;
}

.simple-chart {
  text-align: center;
}

.chart-title {
  font-size: 16px;
  color: #303133;
  margin-bottom: 20px;
}

.chart-data {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.data-item {
  display: flex;
  align-items: center;
  gap: 12px;
}

.data-label {
  width: 60px;
  text-align: left;
  font-size: 14px;
  color: #606266;
}

.data-value {
  width: 30px;
  text-align: right;
  font-weight: 600;
  color: #303133;
}

.data-bar {
  flex: 1;
  height: 8px;
  background-color: #f0f2f5;
  border-radius: 4px;
  overflow: hidden;
}

.bar-fill {
  height: 100%;
  border-radius: 4px;
  transition: width 0.3s;
}

.bar-fill.active {
  background-color: #409eff;
}

.bar-fill.completed {
  background-color: #67c23a;
}

.bar-fill.paused {
  background-color: #e6a23c;
}

.quick-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.loading {
  padding: 20px 0;
}

@media (max-width: 1200px) {
  .dashboard-content {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 768px) {
  .admin-dashboard {
    padding: 16px;
  }
  
  .stats-overview {
    grid-template-columns: 1fr;
  }
  
  .dashboard-header {
    flex-direction: column;
    gap: 16px;
    align-items: stretch;
  }
  
  .quick-actions {
    grid-template-columns: 1fr;
  }
}
</style>