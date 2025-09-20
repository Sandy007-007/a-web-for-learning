<template>
  <div class="dashboard-container">

    
    <!-- 主要内容区域 -->
    <div class="dashboard-main">
      <!-- 统计卡片 -->
      <div class="stats-grid">
        <div class="stat-card" @click="$router.push('/dashboard')">
          <div class="stat-icon projects">
            <el-icon><Folder /></el-icon>
          </div>
          <div class="stat-content">
            <h3>{{ projects.length }}</h3>
            <p>参与项目</p>
          </div>
        </div>
        
        <div class="stat-card" @click="$router.push('/content')">
          <div class="stat-icon tasks">
            <el-icon><Document /></el-icon>
          </div>
          <div class="stat-content">
            <h3>{{ totalTasks }}</h3>
            <p>总任务数</p>
          </div>
        </div>
        
        <div class="stat-card" @click="$router.push('/tasks')">
          <div class="stat-icon tasks">
            <el-icon><Notebook /></el-icon>
          </div>
          <div class="stat-content">
            <h3>{{ totalTasks }}</h3>
            <p>学习任务</p>
          </div>
        </div>
        
        <div class="stat-card">
          <div class="stat-icon completed">
            <el-icon><CircleCheck /></el-icon>
          </div>
          <div class="stat-content">
            <h3>{{ completedTasks }}</h3>
            <p>已完成</p>
          </div>
        </div>
        
        <div class="stat-card">
          <div class="stat-icon progress">
            <el-icon><TrendCharts /></el-icon>
          </div>
          <div class="stat-content">
            <h3>{{ progressPercentage }}%</h3>
            <p>完成率</p>
          </div>
        </div>
      </div>
      
      <!-- 项目列表 -->
      <div class="projects-section">
        <div class="section-header">
          <h3>我的项目</h3>
          <el-button 
            v-if="authStore.isSuperAdmin" 
            type="primary" 
            @click="showCreateProject"
          >
            <el-icon><Plus /></el-icon>
            创建项目
          </el-button>
        </div>
        
        <div v-if="loading" class="loading-container">
          <el-skeleton :rows="3" animated />
        </div>
        
        <div v-else-if="projects.length === 0" class="empty-state">
          <el-empty description="暂无项目">
            <template #image>
              <el-icon size="60" color="#ccc"><Folder /></el-icon>
            </template>
            <el-button 
              v-if="authStore.isSuperAdmin" 
              type="primary" 
              @click="showCreateProject"
            >
              创建第一个项目
            </el-button>
          </el-empty>
        </div>
        
        <div v-else class="projects-grid">
          <div 
            v-for="project in projects" 
            :key="project.id" 
            class="project-card"
            @click="$router.push(`/projects/${project.id}`)"
          >
            <div class="project-header">
              <h4>{{ project.name }}</h4>
              <div class="project-header-right">
                <el-tag 
                  v-if="project.role" 
                  :type="project.role === 'admin' ? 'success' : 'info'"
                  size="small"
                >
                  {{ project.role === 'admin' ? '管理员' : '学员' }}
                </el-tag>
                <el-dropdown trigger="click" @command="(command) => handleProjectAction(command, project)">
                  <el-button type="text" size="small">
                    <el-icon><MoreFilled /></el-icon>
                  </el-button>
                  <template #dropdown>
                    <el-dropdown-menu>
                      <el-dropdown-item command="view">查看详情</el-dropdown-item>
                      <el-dropdown-item command="edit">编辑项目</el-dropdown-item>
                      <el-dropdown-item command="members">管理成员</el-dropdown-item>
                      <el-dropdown-item command="delete" divided>删除项目</el-dropdown-item>
                    </el-dropdown-menu>
                  </template>
                </el-dropdown>
              </div>
            </div>
            
            <p class="project-description">{{ project.description || '暂无描述' }}</p>
            
            <div class="project-stats">
              <div class="stat-item">
                <el-icon><Document /></el-icon>
                <span>{{ project.content_count || 0 }} 个内容</span>
              </div>
              <div class="stat-item">
                <el-icon><List /></el-icon>
                <span>{{ project.task_count || 0 }} 个任务</span>
              </div>
              <div class="stat-item">
                <el-icon><User /></el-icon>
                <span>{{ project.member_count || 0 }} 名成员</span>
              </div>
            </div>
            
            <div class="project-progress">
              <div class="progress-info">
                <span>学习进度</span>
                <span>{{ project.progress || 0 }}%</span>
              </div>
              <el-progress 
                :percentage="project.progress || 0" 
                :stroke-width="6"
                :show-text="false"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
    
    <!-- 创建项目对话框 -->
    <el-dialog 
      v-model="createProjectDialog" 
      title="创建新项目" 
      width="500px"
      :close-on-click-modal="false"
    >
      <el-form 
        ref="projectFormRef" 
        :model="projectForm" 
        :rules="projectFormRules" 
        label-width="80px"
      >
        <el-form-item label="项目名称" prop="name">
          <el-input 
            v-model="projectForm.name" 
            placeholder="请输入项目名称"
            maxlength="50"
            show-word-limit
          />
        </el-form-item>
        <el-form-item label="项目描述" prop="description">
          <el-input 
            v-model="projectForm.description" 
            type="textarea" 
            placeholder="请输入项目描述"
            :rows="4"
            maxlength="200"
            show-word-limit
          />
        </el-form-item>
      </el-form>
      
      <template #footer>
        <span class="dialog-footer">
          <el-button @click="createProjectDialog = false">取消</el-button>
          <el-button type="primary" @click="createProject">创建</el-button>
        </span>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, MoreFilled, Folder, Document, TrendCharts, CircleCheck, List, Notebook } from '@element-plus/icons-vue'
import { useAuthStore } from '@/stores/auth'
import api from '@/utils/api'

const router = useRouter()
const authStore = useAuthStore()

// 响应式数据
const loading = ref(true)
const projects = ref([])
const userAvatar = ref('')

// 计算属性
const totalTasks = ref(0)

const completedTasks = computed(() => {
  return projects.value.reduce((total, project) => total + (project.completed_tasks || 0), 0)
})

const progressPercentage = computed(() => {
  if (totalTasks.value === 0) return 0
  return Math.round((completedTasks.value / totalTasks.value) * 100)
})



// 获取项目列表
const fetchProjects = async () => {
  try {
    loading.value = true
    const response = await api.get('/projects')
    projects.value = response.data.projects || []
  } catch (error) {
    console.error('获取项目列表失败:', error)
    ElMessage.error('获取项目列表失败')
  } finally {
    loading.value = false
  }
}

const loadTasks = async () => {
  try {
    const response = await api.get('/tasks')
    totalTasks.value = response.data.length
  } catch (error) {
    console.error('Failed to load tasks:', error)
  }
}

// 创建项目对话框
const createProjectDialog = ref(false)
const projectForm = ref({
  name: '',
  description: ''
})
const projectFormRef = ref(null)
const projectFormRules = {
  name: [{ required: true, message: '请输入项目名称', trigger: 'blur' }],
  description: [{ required: true, message: '请输入项目描述', trigger: 'blur' }]
}

// 创建项目
const showCreateProject = () => {
  createProjectDialog.value = true
  projectForm.value = { name: '', description: '' }
}

const createProject = async () => {
  if (!projectFormRef.value) return
  
  try {
    // 检查认证状态
    if (!authStore.isAuthenticated) {
      ElMessage({
        message: '请先登录后再创建项目',
        type: 'warning',
        duration: 3000,
        showClose: true
      })
      setTimeout(() => {
        router.push('/auth')
      }, 1500)
      return
    }
    
    await projectFormRef.value.validate()
    const response = await api.post('/projects', projectForm.value)
    
    if (response.data.success) {
      ElMessage.success(response.data.message || '项目创建成功')
      createProjectDialog.value = false
      await fetchProjects() // 刷新项目列表
    }
  } catch (error) {
    console.error('创建项目失败:', error)
    
    // 特殊处理认证相关错误
    if (error.response?.status === 401 || error.response?.status === 403) {
      ElMessage({
        message: '认证失败，请重新登录',
        type: 'error',
        duration: 3000,
        showClose: true
      })
      // 清除认证信息
      authStore.clearAuth()
      setTimeout(() => {
        router.push('/auth')
      }, 1500)
    } else {
      ElMessage.error(error.response?.data?.error || '创建项目失败')
    }
  }
}

// 项目操作
const handleProjectAction = async (action, project) => {
  switch (action) {
    case 'view':
      ElMessage.info(`查看项目: ${project.name}`)
      break
    case 'edit':
      ElMessage.info(`编辑项目: ${project.name}`)
      break
    case 'delete':
      try {
        await ElMessageBox.confirm(
          `确定要删除项目 "${project.name}" 吗？此操作不可恢复。`,
          '确认删除',
          {
            confirmButtonText: '确定',
            cancelButtonText: '取消',
            type: 'warning'
          }
        )
        
        const response = await api.delete(`/projects/${project.id}`)
        if (response.data.success) {
          ElMessage.success(response.data.message || '项目删除成功')
          await fetchProjects() // 刷新项目列表
        }
      } catch (error) {
        if (error !== 'cancel') {
          console.error('删除项目失败:', error)
          ElMessage.error(error.response?.data?.error || '删除项目失败')
        }
      }
      break
    case 'members':
      ElMessage.info(`管理成员: ${project.name}`)
      break
  }
}



// 组件挂载时获取数据
onMounted(() => {
  fetchProjects()
  loadTasks()
})
</script>

<style scoped>
.dashboard-container {
  padding: 0;
}

.dashboard-main {
  max-width: 1200px;
  margin: 0 auto;
  padding: 30px 20px;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 20px;
  margin-bottom: 40px;
}

.stat-card {
  background: white;
  border-radius: 8px;
  padding: 24px;
  display: flex;
  align-items: center;
  gap: 16px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  transition: all 0.3s ease;
  cursor: pointer;
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.stat-icon {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  color: white;
}

.stat-icon.projects {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.stat-icon.tasks {
  background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
}

.stat-icon.completed {
  background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
}

.stat-icon.progress {
  background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%);
}

.stat-content h3 {
  margin: 0 0 4px 0;
  font-size: 24px;
  font-weight: 600;
  color: #303133;
}

.stat-content p {
  margin: 0;
  color: #909399;
  font-size: 14px;
}

.projects-section {
  background: white;
  border-radius: 8px;
  padding: 24px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}

.section-header h3 {
  margin: 0;
  font-size: 18px;
  color: #303133;
}

.loading-container {
  padding: 20px 0;
}

.empty-state {
  padding: 40px 0;
}

.projects-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 20px;
}

.project-card {
  border: 1px solid #e4e7ed;
  border-radius: 8px;
  padding: 20px;
  cursor: pointer;
  transition: all 0.2s;
}

.project-card:hover {
  border-color: #409eff;
  box-shadow: 0 4px 12px rgba(64, 158, 255, 0.15);
  transform: translateY(-2px);
}

.project-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.project-header-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.project-header h4 {
  margin: 0;
  font-size: 16px;
  color: #303133;
}

.project-description {
  color: #606266;
  font-size: 14px;
  line-height: 1.5;
  margin-bottom: 16px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.project-stats {
  display: flex;
  gap: 16px;
  margin-bottom: 16px;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #909399;
}

.project-progress {
  margin-top: 16px;
}

.progress-info {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 12px;
  color: #606266;
}

@media (max-width: 768px) {
  .stats-grid {
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  }
  
  .stat-card {
    padding: 16px;
  }
  
  .projects-grid {
    grid-template-columns: 1fr;
  }
}
</style>