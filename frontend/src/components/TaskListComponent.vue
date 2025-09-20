<template>
  <div class="task-list-container">
    <div class="list-header">
      <h3>任务列表</h3>
      <div class="header-actions">
        <el-input
          v-model="searchKeyword"
          placeholder="搜索任务..."
          prefix-icon="Search"
          size="small"
          style="width: 200px;"
          clearable
        />
        <el-select
          v-model="filterStatus"
          placeholder="任务状态"
          size="small"
          style="width: 120px;"
          clearable
        >
          <el-option label="未开始" value="not_started" />
          <el-option label="进行中" value="in_progress" />
          <el-option label="已提交" value="submitted" />
          <el-option label="已评估" value="evaluated" />
        </el-select>
      </div>
    </div>
    
    <div v-if="loading" class="loading-container">
      <el-skeleton :rows="4" animated />
    </div>
    
    <div v-else-if="filteredTasks.length === 0" class="empty-state">
      <el-empty :description="searchKeyword || filterStatus ? '没有找到匹配的任务' : '暂无任务'">
        <template #image>
          <el-icon size="60" color="#ccc"><List /></el-icon>
        </template>
      </el-empty>
    </div>
    
    <div v-else class="task-list">
      <div 
        v-for="task in filteredTasks" 
        :key="task.id" 
        class="task-card"
        @click="handleTaskClick(task)"
      >
        <!-- 任务状态指示器 -->
        <div class="task-status-indicator" :class="getStatusClass(task.status)"></div>
        
        <!-- 任务主要内容 -->
        <div class="task-content">
          <div class="task-header">
            <h4 class="task-title">{{ task.title }}</h4>
            
            <div class="task-meta">
              <el-tag 
                :type="getStatusTagType(task.status)" 
                size="small"
              >
                {{ getStatusText(task.status) }}
              </el-tag>
              
              <span v-if="task.score !== null" class="task-score">
                得分: {{ task.score }}/100
              </span>
            </div>
          </div>
          
          <p class="task-description">{{ task.description }}</p>
          
          <div class="task-info">
            <div class="info-item">
              <el-icon><Calendar /></el-icon>
              <span>创建于 {{ formatDate(task.created_at) }}</span>
            </div>
            
            <div v-if="task.submitted_at" class="info-item">
              <el-icon><Upload /></el-icon>
              <span>提交于 {{ formatDate(task.submitted_at) }}</span>
            </div>
            
            <div v-if="task.evaluated_at" class="info-item">
              <el-icon><CircleCheck /></el-icon>
              <span>评估于 {{ formatDate(task.evaluated_at) }}</span>
            </div>
            
            <div v-if="!isAdmin && task.submission_count" class="info-item">
              <el-icon><Document /></el-icon>
              <span>{{ task.submission_count }} 次提交</span>
            </div>
            
            <div v-if="isAdmin && task.total_submissions" class="info-item">
              <el-icon><User /></el-icon>
              <span>{{ task.total_submissions }} 人提交</span>
            </div>
          </div>
          
          <!-- 评估反馈 -->
          <div v-if="task.feedback" class="task-feedback">
            <h5>评估反馈：</h5>
            <p>{{ task.feedback }}</p>
          </div>
        </div>
        
        <!-- 操作按钮 -->
        <div class="task-actions">
          <template v-if="!isAdmin">
            <!-- 学员操作 -->
            <el-button 
              v-if="task.status === 'not_started' || task.status === 'in_progress'"
              type="primary" 
              size="small"
              @click.stop="submitTask(task)"
            >
              <el-icon><EditPen /></el-icon>
              {{ task.status === 'not_started' ? '开始任务' : '继续任务' }}
            </el-button>
            
            <el-button 
              v-if="task.status === 'submitted' || task.status === 'evaluated'"
              size="small"
              @click.stop="viewSubmission(task)"
            >
              <el-icon><View /></el-icon>
              查看提交
            </el-button>
          </template>
          
          <template v-else>
            <!-- 管理员操作 -->
            <el-button 
              size="small"
              @click.stop="viewSubmissions(task)"
            >
              <el-icon><List /></el-icon>
              查看提交 ({{ task.total_submissions || 0 }})
            </el-button>
            
            <el-button 
              size="small"
              @click.stop="editTask(task)"
            >
              <el-icon><Edit /></el-icon>
              编辑
            </el-button>
            
            <el-button 
              size="small"
              type="danger"
              @click.stop="deleteTask(task)"
            >
              <el-icon><Delete /></el-icon>
              删除
            </el-button>
          </template>
        </div>
      </div>
    </div>
    
    <!-- 编辑任务对话框 -->
    <el-dialog 
      v-model="showEditDialog" 
      title="编辑任务" 
      width="600px"
      @close="resetEditForm"
    >
      <el-form 
        ref="editFormRef" 
        :model="editForm" 
        :rules="editRules" 
        label-width="80px"
      >
        <el-form-item label="标题" prop="title">
          <el-input v-model="editForm.title" placeholder="请输入任务标题" />
        </el-form-item>
        
        <el-form-item label="描述" prop="description">
          <el-input 
            v-model="editForm.description" 
            type="textarea" 
            :rows="4" 
            placeholder="请输入任务描述和要求"
          />
        </el-form-item>
      </el-form>
      
      <template #footer>
        <el-button @click="showEditDialog = false">取消</el-button>
        <el-button type="primary" @click="handleUpdateTask" :loading="submitting">
          更新
        </el-button>
      </template>
    </el-dialog>
    
    <!-- 任务提交对话框 -->
    <el-dialog 
      v-model="showSubmitDialog" 
      title="提交任务" 
      width="600px"
      @close="resetSubmitForm"
    >
      <div v-if="currentTask" class="submit-task-info">
        <h4>{{ currentTask.title }}</h4>
        <p>{{ currentTask.description }}</p>
      </div>
      
      <el-form 
        ref="submitFormRef" 
        :model="submitForm" 
        :rules="submitRules" 
        label-width="80px"
      >
        <el-form-item label="提交内容" prop="content">
          <el-input 
            v-model="submitForm.content" 
            type="textarea" 
            :rows="8" 
            placeholder="请输入您的答案或总结..."
          />
        </el-form-item>
      </el-form>
      
      <template #footer>
        <el-button @click="showSubmitDialog = false">取消</el-button>
        <el-button type="primary" @click="handleSubmitTask" :loading="submitting">
          提交
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import api from '@/utils/api'

const router = useRouter()

const props = defineProps({
  projectId: {
    type: [String, Number],
    required: true
  },
  isAdmin: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['task-click', 'refresh'])

// 响应式数据
const loading = ref(true)
const submitting = ref(false)
const tasks = ref([])
const searchKeyword = ref('')
const filterStatus = ref('')
const showEditDialog = ref(false)
const showSubmitDialog = ref(false)
const editingTask = ref(null)
const currentTask = ref(null)

// 表单引用和数据
const editFormRef = ref()
const submitFormRef = ref()

const editForm = reactive({
  title: '',
  description: ''
})

const submitForm = reactive({
  content: ''
})

// 表单验证规则
const editRules = {
  title: [{ required: true, message: '请输入任务标题', trigger: 'blur' }],
  description: [{ required: true, message: '请输入任务描述', trigger: 'blur' }]
}

const submitRules = {
  content: [{ required: true, message: '请输入提交内容', trigger: 'blur' }]
}

// 计算属性 - 过滤后的任务
const filteredTasks = computed(() => {
  let result = tasks.value
  
  // 按关键词搜索
  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase()
    result = result.filter(task => 
      task.title.toLowerCase().includes(keyword) ||
      task.description.toLowerCase().includes(keyword)
    )
  }
  
  // 按状态过滤
  if (filterStatus.value) {
    result = result.filter(task => task.status === filterStatus.value)
  }
  
  return result
})

// 获取任务列表
const fetchTasks = async () => {
  try {
    loading.value = true
    const response = await api.get(`/projects/${props.projectId}/tasks`)
    tasks.value = response.data.tasks || []
  } catch (error) {
    console.error('获取任务列表失败:', error)
    ElMessage.error('获取任务列表失败')
  } finally {
    loading.value = false
  }
}

// 处理任务点击
const handleTaskClick = (task) => {
  emit('task-click', task)
}

// 提交任务
const submitTask = (task) => {
  currentTask.value = task
  
  // 如果已有提交内容，预填充
  if (task.submission_content) {
    submitForm.content = task.submission_content
  } else {
    submitForm.content = ''
  }
  
  showSubmitDialog.value = true
}

// 查看提交
const viewSubmission = (task) => {
  router.push(`/tasks/${task.id}/submission`)
}

// 查看所有提交（管理员）
const viewSubmissions = (task) => {
  router.push(`/tasks/${task.id}/submissions`)
}

// 编辑任务
const editTask = (task) => {
  editingTask.value = task
  Object.assign(editForm, {
    title: task.title,
    description: task.description
  })
  showEditDialog.value = true
}

// 删除任务
const deleteTask = async (task) => {
  try {
    await ElMessageBox.confirm(
      `确定要删除任务"${task.title}"吗？这将同时删除所有相关的提交。`,
      '确认删除',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )
    
    await api.delete(`/projects/${props.projectId}/tasks/${task.id}`)
    ElMessage.success('任务删除成功')
    fetchTasks()
    emit('refresh')
  } catch (error) {
    if (error !== 'cancel') {
      console.error('删除任务失败:', error)
      ElMessage.error('删除任务失败')
    }
  }
}

// 更新任务
const handleUpdateTask = async () => {
  if (!editFormRef.value || !editingTask.value) return
  
  try {
    await editFormRef.value.validate()
    submitting.value = true
    
    await api.put(`/projects/${props.projectId}/tasks/${editingTask.value.id}`, editForm)
    
    ElMessage.success('任务更新成功')
    showEditDialog.value = false
    resetEditForm()
    fetchTasks()
    emit('refresh')
  } catch (error) {
    console.error('更新任务失败:', error)
  } finally {
    submitting.value = false
  }
}

// 提交任务答案
const handleSubmitTask = async () => {
  if (!submitFormRef.value || !currentTask.value) return
  
  try {
    await submitFormRef.value.validate()
    submitting.value = true
    
    await api.post(`/tasks/${currentTask.value.id}/submit`, submitForm)
    
    ElMessage.success('任务提交成功')
    showSubmitDialog.value = false
    resetSubmitForm()
    fetchTasks()
    emit('refresh')
  } catch (error) {
    console.error('提交任务失败:', error)
  } finally {
    submitting.value = false
  }
}

// 获取状态样式类
const getStatusClass = (status) => {
  const classMap = {
    'not_started': 'not-started',
    'in_progress': 'in-progress',
    'submitted': 'submitted',
    'evaluated': 'evaluated'
  }
  return classMap[status] || 'not-started'
}

// 获取状态标签类型
const getStatusTagType = (status) => {
  const typeMap = {
    'not_started': 'info',
    'in_progress': 'warning',
    'submitted': 'primary',
    'evaluated': 'success'
  }
  return typeMap[status] || 'info'
}

// 获取状态文本
const getStatusText = (status) => {
  const textMap = {
    'not_started': '未开始',
    'in_progress': '进行中',
    'submitted': '已提交',
    'evaluated': '已评估'
  }
  return textMap[status] || '未知状态'
}

// 重置表单
const resetEditForm = () => {
  editingTask.value = null
  Object.assign(editForm, {
    title: '',
    description: ''
  })
  editFormRef.value?.resetFields()
}

const resetSubmitForm = () => {
  currentTask.value = null
  Object.assign(submitForm, {
    content: ''
  })
  submitFormRef.value?.resetFields()
}

// 格式化日期
const formatDate = (dateString) => {
  if (!dateString) return '未知时间'
  return new Date(dateString).toLocaleDateString('zh-CN')
}

// 监听项目ID变化
watch(() => props.projectId, () => {
  if (props.projectId) {
    fetchTasks()
  }
}, { immediate: true })

// 组件挂载时获取数据
onMounted(() => {
  fetchTasks()
})
</script>

<style scoped>
.task-list-container {
  padding: 20px 0;
}

.list-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}

.list-header h3 {
  margin: 0;
  font-size: 18px;
  color: #303133;
}

.header-actions {
  display: flex;
  gap: 12px;
  align-items: center;
}

.loading-container {
  padding: 40px 0;
}

.empty-state {
  padding: 60px 0;
}

.task-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.task-card {
  background: white;
  border: 1px solid #e4e7ed;
  border-radius: 8px;
  padding: 20px;
  cursor: pointer;
  transition: all 0.2s;
  position: relative;
  display: flex;
  gap: 16px;
}

.task-card:hover {
  border-color: #409eff;
  box-shadow: 0 4px 12px rgba(64, 158, 255, 0.15);
  transform: translateY(-2px);
}

.task-status-indicator {
  width: 4px;
  border-radius: 2px;
  flex-shrink: 0;
}

.task-status-indicator.not-started {
  background-color: #c0c4cc;
}

.task-status-indicator.in-progress {
  background-color: #e6a23c;
}

.task-status-indicator.submitted {
  background-color: #409eff;
}

.task-status-indicator.evaluated {
  background-color: #67c23a;
}

.task-content {
  flex: 1;
}

.task-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 12px;
}

.task-title {
  margin: 0;
  font-size: 16px;
  color: #303133;
  line-height: 1.4;
}

.task-meta {
  display: flex;
  align-items: center;
  gap: 12px;
}

.task-score {
  font-size: 14px;
  color: #67c23a;
  font-weight: 600;
}

.task-description {
  margin: 0 0 16px 0;
  color: #606266;
  font-size: 14px;
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.task-info {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 16px;
}

.info-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #909399;
}

.task-feedback {
  background-color: #f5f7fa;
  border-radius: 6px;
  padding: 12px;
  margin-top: 12px;
}

.task-feedback h5 {
  margin: 0 0 8px 0;
  font-size: 14px;
  color: #303133;
}

.task-feedback p {
  margin: 0;
  font-size: 14px;
  color: #606266;
  line-height: 1.5;
}

.task-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: flex-end;
}

.submit-task-info {
  background-color: #f5f7fa;
  border-radius: 6px;
  padding: 16px;
  margin-bottom: 20px;
}

.submit-task-info h4 {
  margin: 0 0 8px 0;
  color: #303133;
}

.submit-task-info p {
  margin: 0;
  color: #606266;
  line-height: 1.5;
}

@media (max-width: 768px) {
  .list-header {
    flex-direction: column;
    gap: 16px;
    align-items: stretch;
  }
  
  .header-actions {
    justify-content: space-between;
  }
  
  .task-card {
    flex-direction: column;
  }
  
  .task-header {
    flex-direction: column;
    gap: 8px;
    align-items: stretch;
  }
  
  .task-actions {
    flex-direction: row;
    align-items: center;
    justify-content: flex-start;
  }
}
</style>