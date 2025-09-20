<template>
  <div class="task-page">
    <!-- 页面头部 -->
    <div class="page-header">
      <h1>任务管理</h1>
      <el-button type="primary" @click="showCreateDialog = true" v-if="canCreateTask">
        <el-icon><Plus /></el-icon>
        创建任务
      </el-button>
    </div>

    <!-- 项目选择器 -->
    <div class="project-selector">
      <el-select v-model="selectedProject" placeholder="选择项目" @change="loadTasks" clearable>
        <el-option
          v-for="project in projects"
          :key="project.id"
          :label="project.name"
          :value="project.id"
        />
      </el-select>
    </div>

    <!-- 任务列表 -->
    <div class="task-list">
      <el-card v-for="task in tasks" :key="task.id" class="task-card" shadow="hover">
        <template #header>
          <div class="task-header">
            <div class="task-title">
              <h3>{{ task.title }}</h3>
              <el-tag :type="getStatusType(task.status)">{{ getStatusText(task.status) }}</el-tag>
            </div>
            <div class="task-actions" v-if="canManageTask(task)">
              <el-dropdown @command="handleTaskAction">
                <el-button type="text">
                  <el-icon><MoreFilled /></el-icon>
                </el-button>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item :command="{action: 'edit', task}">
                      <el-icon><Edit /></el-icon>
                      编辑
                    </el-dropdown-item>
                    <el-dropdown-item :command="{action: 'delete', task}" divided>
                      <el-icon><Delete /></el-icon>
                      删除
                    </el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
            </div>
          </div>
        </template>
        
        <div class="task-content">
          <p class="task-description">{{ task.description }}</p>
          <div class="task-meta">
            <div class="meta-item">
              <el-icon><Calendar /></el-icon>
              <span>截止时间：{{ formatDate(task.dueDate) }}</span>
            </div>
            <div class="meta-item">
              <el-icon><Trophy /></el-icon>
              <span>满分：{{ task.maxScore }}分</span>
            </div>
            <div class="meta-item">
              <el-icon><User /></el-icon>
              <span>创建者：{{ getCreatorName(task.createdBy) }}</span>
            </div>
          </div>
          <div class="task-footer">
            <el-button type="primary" @click="viewSubmissions(task)" v-if="canViewSubmissions(task)">
              查看提交
            </el-button>
            <el-button type="success" @click="submitTask(task)" v-if="canSubmitTask(task)">
              提交作业
            </el-button>
          </div>
        </div>
      </el-card>

      <el-empty v-if="tasks.length === 0" description="暂无任务" />
    </div>

    <!-- 创建/编辑任务对话框 -->
    <el-dialog
      v-model="showCreateDialog"
      :title="editingTask ? '编辑任务' : '创建任务'"
      width="600px"
      @close="resetForm"
    >
      <el-form :model="taskForm" :rules="taskRules" ref="taskFormRef" label-width="100px">
        <el-form-item label="任务标题" prop="title">
          <el-input v-model="taskForm.title" placeholder="请输入任务标题" />
        </el-form-item>
        <el-form-item label="任务描述" prop="description">
          <el-input
            v-model="taskForm.description"
            type="textarea"
            :rows="4"
            placeholder="请输入任务描述"
          />
        </el-form-item>
        <el-form-item label="所属项目" prop="projectId">
          <el-select v-model="taskForm.projectId" placeholder="选择项目">
            <el-option
              v-for="project in projects"
              :key="project.id"
              :label="project.name"
              :value="project.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="截止时间" prop="dueDate">
          <el-date-picker
            v-model="taskForm.dueDate"
            type="datetime"
            placeholder="选择截止时间"
            format="YYYY-MM-DD HH:mm:ss"
            value-format="YYYY-MM-DDTHH:mm:ss.sssZ"
          />
        </el-form-item>
        <el-form-item label="满分" prop="maxScore">
          <el-input-number v-model="taskForm.maxScore" :min="1" :max="1000" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showCreateDialog = false">取消</el-button>
        <el-button type="primary" @click="saveTask" :loading="loading">
          {{ editingTask ? '更新' : '创建' }}
        </el-button>
      </template>
    </el-dialog>

    <!-- 提交作业对话框 -->
    <el-dialog v-model="showSubmitDialog" title="提交作业" width="600px" @close="resetSubmitForm">
      <el-form :model="submitForm" :rules="submitRules" ref="submitFormRef" label-width="100px">
        <el-form-item label="作业内容" prop="content">
          <el-input
            v-model="submitForm.content"
            type="textarea"
            :rows="6"
            placeholder="请输入作业内容或说明"
          />
        </el-form-item>
        <el-form-item label="附件">
          <el-upload
            v-model:file-list="submitForm.attachments"
            action="#"
            :auto-upload="false"
            multiple
          >
            <el-button type="primary">选择文件</el-button>
            <template #tip>
              <div class="el-upload__tip">支持上传多个文件</div>
            </template>
          </el-upload>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showSubmitDialog = false">取消</el-button>
        <el-button type="primary" @click="handleSubmit" :loading="loading">
          提交
        </el-button>
      </template>
    </el-dialog>

    <!-- 提交记录对话框 -->
    <el-dialog v-model="showSubmissionsDialog" title="提交记录" width="800px">
      <el-table :data="submissions" stripe>
        <el-table-column prop="userName" label="学生" width="120" />
        <el-table-column prop="content" label="提交内容" show-overflow-tooltip />
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="getSubmissionStatusType(row.status)">
              {{ getSubmissionStatusText(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="score" label="得分" width="80">
          <template #default="{ row }">
            {{ row.score || '-' }}
          </template>
        </el-table-column>
        <el-table-column prop="submittedAt" label="提交时间" width="160">
          <template #default="{ row }">
            {{ formatDate(row.submittedAt) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120" v-if="canGradeSubmissions">
          <template #default="{ row }">
            <el-button type="primary" size="small" @click="gradeSubmission(row)" v-if="row.status === 'submitted'">
              评分
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-dialog>

    <!-- 评分对话框 -->
    <el-dialog v-model="showGradeDialog" title="评分" width="500px">
      <el-form :model="gradeForm" :rules="gradeRules" ref="gradeFormRef" label-width="80px">
        <el-form-item label="得分" prop="score">
          <el-input-number
            v-model="gradeForm.score"
            :min="0"
            :max="currentTask?.maxScore || 100"
          />
          <span class="score-hint">/ {{ currentTask?.maxScore || 100 }}分</span>
        </el-form-item>
        <el-form-item label="反馈" prop="feedback">
          <el-input
            v-model="gradeForm.feedback"
            type="textarea"
            :rows="4"
            placeholder="请输入评分反馈"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showGradeDialog = false">取消</el-button>
        <el-button type="primary" @click="handleGrade" :loading="loading">
          确定
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, computed } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  Plus,
  Edit,
  Delete,
  MoreFilled,
  Calendar,
  Trophy,
  User
} from '@element-plus/icons-vue'
import axios from 'axios'

// 响应式数据
const projects = ref([])
const tasks = ref([])
const submissions = ref([])
const selectedProject = ref(null)
const showCreateDialog = ref(false)
const showSubmitDialog = ref(false)
const showSubmissionsDialog = ref(false)
const showGradeDialog = ref(false)
const loading = ref(false)
const editingTask = ref(null)
const currentTask = ref(null)
const currentSubmission = ref(null)

// 表单引用
const taskFormRef = ref()
const submitFormRef = ref()
const gradeFormRef = ref()

// 用户信息
const userInfo = computed(() => {
  const user = localStorage.getItem('userInfo')
  return user ? JSON.parse(user) : null
})

// 权限检查
const canCreateTask = computed(() => {
  return userInfo.value && ['super_admin', 'admin'].includes(userInfo.value.role)
})

const canManageTask = (task) => {
  return userInfo.value && (
    userInfo.value.role === 'super_admin' ||
    (userInfo.value.role === 'admin' && task.createdBy === userInfo.value.id)
  )
}

const canViewSubmissions = (task) => {
  return canManageTask(task)
}

const canSubmitTask = (task) => {
  return userInfo.value && userInfo.value.role === 'learner'
}

const canGradeSubmissions = computed(() => {
  return userInfo.value && ['super_admin', 'admin'].includes(userInfo.value.role)
})

// 表单数据
const taskForm = reactive({
  title: '',
  description: '',
  projectId: null,
  dueDate: null,
  maxScore: 100
})

const submitForm = reactive({
  content: '',
  attachments: []
})

const gradeForm = reactive({
  score: 0,
  feedback: ''
})

// 表单验证规则
const taskRules = {
  title: [{ required: true, message: '请输入任务标题', trigger: 'blur' }],
  description: [{ required: true, message: '请输入任务描述', trigger: 'blur' }],
  projectId: [{ required: true, message: '请选择项目', trigger: 'change' }],
  dueDate: [{ required: true, message: '请选择截止时间', trigger: 'change' }],
  maxScore: [{ required: true, message: '请输入满分', trigger: 'blur' }]
}

const submitRules = {
  content: [{ required: true, message: '请输入作业内容', trigger: 'blur' }]
}

const gradeRules = {
  score: [{ required: true, message: '请输入得分', trigger: 'blur' }],
  feedback: [{ required: true, message: '请输入反馈', trigger: 'blur' }]
}

// 方法
const loadProjects = async () => {
  try {
    const response = await axios.get('/api/projects')
    projects.value = response.data.projects || []
  } catch (error) {
    ElMessage.error('加载项目失败')
  }
}

const loadTasks = async () => {
  try {
    const params = selectedProject.value ? { projectId: selectedProject.value } : {}
    const response = await axios.get('/api/tasks', { params })
    tasks.value = response.data
  } catch (error) {
    ElMessage.error('加载任务失败')
  }
}

const saveTask = async () => {
  if (!taskFormRef.value) return
  
  try {
    await taskFormRef.value.validate()
    loading.value = true
    
    if (editingTask.value) {
      await axios.put(`/api/tasks/${editingTask.value.id}`, taskForm)
      ElMessage.success('任务更新成功')
    } else {
      await axios.post('/api/tasks', taskForm)
      ElMessage.success('任务创建成功')
    }
    
    showCreateDialog.value = false
    loadTasks()
  } catch (error) {
    ElMessage.error(editingTask.value ? '任务更新失败' : '任务创建失败')
  } finally {
    loading.value = false
  }
}

const handleTaskAction = async ({ action, task }) => {
  if (action === 'edit') {
    editingTask.value = task
    Object.assign(taskForm, {
      title: task.title,
      description: task.description,
      projectId: task.projectId,
      dueDate: task.dueDate,
      maxScore: task.maxScore
    })
    showCreateDialog.value = true
  } else if (action === 'delete') {
    try {
      await ElMessageBox.confirm('确定要删除这个任务吗？', '确认删除', {
        type: 'warning'
      })
      
      await axios.delete(`/api/tasks/${task.id}`)
      ElMessage.success('任务删除成功')
      loadTasks()
    } catch (error) {
      if (error !== 'cancel') {
        ElMessage.error('任务删除失败')
      }
    }
  }
}

const submitTask = (task) => {
  currentTask.value = task
  showSubmitDialog.value = true
}

const handleSubmit = async () => {
  if (!submitFormRef.value) return
  
  try {
    await submitFormRef.value.validate()
    loading.value = true
    
    await axios.post('/api/submissions', {
      taskId: currentTask.value.id,
      content: submitForm.content,
      attachments: submitForm.attachments.map(file => file.name)
    })
    
    ElMessage.success('作业提交成功')
    showSubmitDialog.value = false
  } catch (error) {
    ElMessage.error('作业提交失败')
  } finally {
    loading.value = false
  }
}

const viewSubmissions = async (task) => {
  try {
    currentTask.value = task
    const response = await axios.get(`/api/submissions?taskId=${task.id}`)
    submissions.value = response.data
    showSubmissionsDialog.value = true
  } catch (error) {
    ElMessage.error('加载提交记录失败')
  }
}

const gradeSubmission = (submission) => {
  currentSubmission.value = submission
  gradeForm.score = 0
  gradeForm.feedback = ''
  showGradeDialog.value = true
}

const handleGrade = async () => {
  if (!gradeFormRef.value) return
  
  try {
    await gradeFormRef.value.validate()
    loading.value = true
    
    await axios.put(`/api/submissions/${currentSubmission.value.id}/grade`, {
      score: gradeForm.score,
      feedback: gradeForm.feedback
    })
    
    ElMessage.success('评分成功')
    showGradeDialog.value = false
    viewSubmissions(currentTask.value)
  } catch (error) {
    ElMessage.error('评分失败')
  } finally {
    loading.value = false
  }
}

const resetForm = () => {
  editingTask.value = null
  Object.assign(taskForm, {
    title: '',
    description: '',
    projectId: null,
    dueDate: null,
    maxScore: 100
  })
  taskFormRef.value?.resetFields()
}

const resetSubmitForm = () => {
  Object.assign(submitForm, {
    content: '',
    attachments: []
  })
  submitFormRef.value?.resetFields()
}

// 辅助方法
const getStatusType = (status) => {
  const types = {
    active: 'success',
    inactive: 'info',
    completed: 'warning'
  }
  return types[status] || 'info'
}

const getStatusText = (status) => {
  const texts = {
    active: '进行中',
    inactive: '未开始',
    completed: '已完成'
  }
  return texts[status] || '未知'
}

const getSubmissionStatusType = (status) => {
  const types = {
    submitted: 'warning',
    graded: 'success'
  }
  return types[status] || 'info'
}

const getSubmissionStatusText = (status) => {
  const texts = {
    submitted: '已提交',
    graded: '已评分'
  }
  return texts[status] || '未知'
}

const getCreatorName = (createdBy) => {
  // 这里应该从用户列表中查找，简化处理
  const userNames = {
    1: 'admin',
    2: 'teacher',
    3: 'student'
  }
  return userNames[createdBy] || '未知用户'
}

const formatDate = (dateString) => {
  if (!dateString) return '-'
  return new Date(dateString).toLocaleString('zh-CN')
}

// 生命周期
onMounted(() => {
  loadProjects()
  loadTasks()
})
</script>

<style scoped>
.task-page {
  padding: 20px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.page-header h1 {
  margin: 0;
  color: #303133;
}

.project-selector {
  margin-bottom: 20px;
}

.project-selector .el-select {
  width: 300px;
}

.task-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(400px, 1fr));
  gap: 20px;
}

.task-card {
  transition: all 0.3s ease;
}

.task-card:hover {
  transform: translateY(-2px);
}

.task-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.task-title {
  flex: 1;
}

.task-title h3 {
  margin: 0 0 8px 0;
  color: #303133;
  font-size: 16px;
}

.task-actions {
  margin-left: 10px;
}

.task-content {
  padding: 0;
}

.task-description {
  color: #606266;
  margin-bottom: 16px;
  line-height: 1.6;
}

.task-meta {
  margin-bottom: 16px;
}

.meta-item {
  display: flex;
  align-items: center;
  margin-bottom: 8px;
  color: #909399;
  font-size: 14px;
}

.meta-item .el-icon {
  margin-right: 8px;
}

.task-footer {
  display: flex;
  gap: 10px;
}

.score-hint {
  margin-left: 8px;
  color: #909399;
  font-size: 14px;
}

.el-empty {
  padding: 60px 0;
}
</style>