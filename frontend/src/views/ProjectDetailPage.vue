<template>
  <div class="project-detail-container">
    <!-- 项目头部 -->
    <div class="project-header">
      <div class="header-content">
        <div class="project-info">
          <div class="breadcrumb">
            <el-breadcrumb separator=">">
              <el-breadcrumb-item :to="{ path: '/dashboard' }">仪表板</el-breadcrumb-item>
              <el-breadcrumb-item>{{ project.name }}</el-breadcrumb-item>
            </el-breadcrumb>
          </div>
          
          <h1>{{ project.name }}</h1>
          <p class="project-description">{{ project.description || '暂无描述' }}</p>
          
          <div class="project-meta">
            <el-tag 
              v-if="userRole" 
              :type="userRole === 'admin' ? 'success' : 'info'"
              size="large"
            >
              {{ userRole === 'admin' ? '管理员' : '学员' }}
            </el-tag>
            
            <div class="meta-item">
              <el-icon><User /></el-icon>
              <span>{{ project.member_count || 0 }} 名成员</span>
            </div>
            
            <div class="meta-item">
              <el-icon><Calendar /></el-icon>
              <span>创建于 {{ formatDate(project.created_at) }}</span>
            </div>
          </div>
        </div>
        
        <div class="header-actions" v-if="isAdmin">
          <el-button type="primary" @click="showAddContentDialog = true">
            <el-icon><Plus /></el-icon>
            添加内容
          </el-button>
          
          <el-button type="success" @click="showAddTaskDialog = true">
            <el-icon><EditPen /></el-icon>
            创建任务
          </el-button>
          
          <el-button @click="showAddMemberDialog = true">
            <el-icon><UserFilled /></el-icon>
            添加成员
          </el-button>
        </div>
      </div>
    </div>
    
    <!-- 主要内容区域 -->
    <div class="project-main">
      <el-tabs v-model="activeTab" class="project-tabs">
        <!-- 成长地图 -->
        <el-tab-pane label="成长地图" name="growth-map">
          <GrowthMapComponent 
            :project-id="projectId" 
            :is-admin="isAdmin"
            @node-click="handleNodeClick"
          />
        </el-tab-pane>
        
        <!-- 学习内容 -->
        <el-tab-pane label="学习内容" name="content">
          <ContentListComponent 
            :project-id="projectId" 
            :is-admin="isAdmin"
            @content-click="handleContentClick"
            @refresh="fetchProjectData"
          />
        </el-tab-pane>
        
        <!-- 任务列表 -->
        <el-tab-pane label="任务列表" name="tasks">
          <TaskListComponent 
            :project-id="projectId" 
            :is-admin="isAdmin"
            @task-click="handleTaskClick"
            @refresh="fetchProjectData"
          />
        </el-tab-pane>
        
        <!-- 成员管理 -->
        <el-tab-pane v-if="isAdmin" label="成员管理" name="members">
          <MemberListComponent 
            :project-id="projectId"
            @refresh="fetchProjectData"
          />
        </el-tab-pane>
      </el-tabs>
    </div>
    
    <!-- 添加内容对话框 -->
    <el-dialog 
      v-model="showAddContentDialog" 
      title="添加学习内容" 
      width="600px"
      @close="resetContentForm"
    >
      <el-form 
        ref="contentFormRef" 
        :model="contentForm" 
        :rules="contentRules" 
        label-width="80px"
      >
        <el-form-item label="标题" prop="title">
          <el-input v-model="contentForm.title" placeholder="请输入内容标题" />
        </el-form-item>
        
        <el-form-item label="类型" prop="type">
          <el-radio-group v-model="contentForm.type">
            <el-radio label="video">视频</el-radio>
            <el-radio label="document">文档</el-radio>
          </el-radio-group>
        </el-form-item>
        
        <el-form-item label="链接" prop="source_url">
          <el-input 
            v-model="contentForm.source_url" 
            :placeholder="contentForm.type === 'video' ? '请输入视频链接（如YouTube、Bilibili）' : '请输入文档链接或上传文档'"
          />
        </el-form-item>
      </el-form>
      
      <template #footer>
        <el-button @click="showAddContentDialog = false">取消</el-button>
        <el-button type="primary" @click="handleAddContent" :loading="submitting">
          添加
        </el-button>
      </template>
    </el-dialog>
    
    <!-- 创建任务对话框 -->
    <el-dialog 
      v-model="showAddTaskDialog" 
      title="创建任务" 
      width="600px"
      @close="resetTaskForm"
    >
      <el-form 
        ref="taskFormRef" 
        :model="taskForm" 
        :rules="taskRules" 
        label-width="80px"
      >
        <el-form-item label="标题" prop="title">
          <el-input v-model="taskForm.title" placeholder="请输入任务标题" />
        </el-form-item>
        
        <el-form-item label="描述" prop="description">
          <el-input 
            v-model="taskForm.description" 
            type="textarea" 
            :rows="4" 
            placeholder="请输入任务描述和要求"
          />
        </el-form-item>
      </el-form>
      
      <template #footer>
        <el-button @click="showAddTaskDialog = false">取消</el-button>
        <el-button type="primary" @click="handleAddTask" :loading="submitting">
          创建
        </el-button>
      </template>
    </el-dialog>
    
    <!-- 添加成员对话框 -->
    <el-dialog 
      v-model="showAddMemberDialog" 
      title="添加项目成员" 
      width="500px"
      @close="resetMemberForm"
    >
      <el-form 
        ref="memberFormRef" 
        :model="memberForm" 
        :rules="memberRules" 
        label-width="80px"
      >
        <el-form-item label="用户邮箱" prop="email">
          <el-input 
            v-model="memberForm.email" 
            placeholder="请输入要添加的用户邮箱"
          />
        </el-form-item>
      </el-form>
      
      <template #footer>
        <el-button @click="showAddMemberDialog = false">取消</el-button>
        <el-button type="primary" @click="handleAddMember" :loading="submitting">
          添加
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import api from '@/utils/api'
import GrowthMapComponent from '@/components/GrowthMapComponent.vue'
import ContentListComponent from '@/components/ContentListComponent.vue'
import TaskListComponent from '@/components/TaskListComponent.vue'
import MemberListComponent from '@/components/MemberListComponent.vue'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

// 响应式数据
const projectId = ref(route.params.id)
const project = ref({})
const userRole = ref('')
const activeTab = ref('growth-map')
const loading = ref(true)
const submitting = ref(false)

// 对话框显示状态
const showAddContentDialog = ref(false)
const showAddTaskDialog = ref(false)
const showAddMemberDialog = ref(false)

// 表单引用
const contentFormRef = ref()
const taskFormRef = ref()
const memberFormRef = ref()

// 表单数据
const contentForm = reactive({
  title: '',
  type: 'video',
  source_url: ''
})

const taskForm = reactive({
  title: '',
  description: ''
})

const memberForm = reactive({
  email: ''
})

// 表单验证规则
const contentRules = {
  title: [{ required: true, message: '请输入内容标题', trigger: 'blur' }],
  type: [{ required: true, message: '请选择内容类型', trigger: 'change' }],
  source_url: [{ required: true, message: '请输入内容链接', trigger: 'blur' }]
}

const taskRules = {
  title: [{ required: true, message: '请输入任务标题', trigger: 'blur' }],
  description: [{ required: true, message: '请输入任务描述', trigger: 'blur' }]
}

const memberRules = {
  email: [
    { required: true, message: '请输入用户邮箱', trigger: 'blur' },
    { type: 'email', message: '请输入正确的邮箱格式', trigger: 'blur' }
  ]
}

// 计算属性
const isAdmin = computed(() => {
  return userRole.value === 'admin' || authStore.isSuperAdmin
})

// 获取项目数据
const fetchProjectData = async () => {
  try {
    loading.value = true
    const response = await api.get(`/projects/${projectId.value}`)
    project.value = response.data.project
    userRole.value = response.data.user_role
  } catch (error) {
    console.error('获取项目数据失败:', error)
    ElMessage.error('获取项目数据失败')
    router.push('/dashboard')
  } finally {
    loading.value = false
  }
}

// 格式化日期
const formatDate = (dateString) => {
  if (!dateString) return '未知'
  return new Date(dateString).toLocaleDateString('zh-CN')
}

// 处理节点点击
const handleNodeClick = (node) => {
  console.log('节点点击:', node)
  // 可以根据节点类型跳转到对应的内容或任务
}

// 处理内容点击
const handleContentClick = (content) => {
  router.push(`/content/${content.id}`)
}

// 处理任务点击
const handleTaskClick = (task) => {
  router.push(`/tasks/${task.id}`)
}

// 添加内容
const handleAddContent = async () => {
  if (!contentFormRef.value) return
  
  try {
    await contentFormRef.value.validate()
    submitting.value = true
    
    await api.post(`/projects/${projectId.value}/content`, contentForm)
    
    ElMessage.success('内容添加成功')
    showAddContentDialog.value = false
    resetContentForm()
    fetchProjectData()
  } catch (error) {
    console.error('添加内容失败:', error)
  } finally {
    submitting.value = false
  }
}

// 创建任务
const handleAddTask = async () => {
  if (!taskFormRef.value) return
  
  try {
    await taskFormRef.value.validate()
    submitting.value = true
    
    await api.post(`/projects/${projectId.value}/tasks`, taskForm)
    
    ElMessage.success('任务创建成功')
    showAddTaskDialog.value = false
    resetTaskForm()
    fetchProjectData()
  } catch (error) {
    console.error('创建任务失败:', error)
  } finally {
    submitting.value = false
  }
}

// 添加成员
const handleAddMember = async () => {
  if (!memberFormRef.value) return
  
  try {
    await memberFormRef.value.validate()
    submitting.value = true
    
    await api.post(`/projects/${projectId.value}/members`, memberForm)
    
    ElMessage.success('成员添加成功')
    showAddMemberDialog.value = false
    resetMemberForm()
    fetchProjectData()
  } catch (error) {
    console.error('添加成员失败:', error)
  } finally {
    submitting.value = false
  }
}

// 重置表单
const resetContentForm = () => {
  Object.assign(contentForm, {
    title: '',
    type: 'video',
    source_url: ''
  })
  contentFormRef.value?.resetFields()
}

const resetTaskForm = () => {
  Object.assign(taskForm, {
    title: '',
    description: ''
  })
  taskFormRef.value?.resetFields()
}

const resetMemberForm = () => {
  Object.assign(memberForm, {
    email: ''
  })
  memberFormRef.value?.resetFields()
}

// 组件挂载时获取数据
onMounted(() => {
  fetchProjectData()
})
</script>

<style scoped>
.project-detail-container {
  min-height: 100vh;
  background-color: #f5f7fa;
}

.project-header {
  background: white;
  border-bottom: 1px solid #e4e7ed;
  padding: 20px 0;
}

.header-content {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 20px;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.breadcrumb {
  margin-bottom: 12px;
}

.project-info h1 {
  margin: 0 0 8px 0;
  font-size: 28px;
  color: #303133;
}

.project-description {
  margin: 0 0 16px 0;
  color: #606266;
  font-size: 16px;
  line-height: 1.5;
}

.project-meta {
  display: flex;
  align-items: center;
  gap: 20px;
  flex-wrap: wrap;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #909399;
  font-size: 14px;
}

.header-actions {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.project-main {
  max-width: 1200px;
  margin: 0 auto;
  padding: 30px 20px;
}

.project-tabs {
  background: white;
  border-radius: 8px;
  padding: 24px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.project-tabs :deep(.el-tabs__header) {
  margin-bottom: 24px;
}

.project-tabs :deep(.el-tabs__nav-wrap::after) {
  display: none;
}

@media (max-width: 768px) {
  .header-content {
    flex-direction: column;
    gap: 20px;
    align-items: stretch;
  }
  
  .project-meta {
    gap: 12px;
  }
  
  .header-actions {
    justify-content: flex-start;
  }
  
  .project-main {
    padding: 20px 10px;
  }
  
  .project-tabs {
    padding: 16px;
  }
}
</style>