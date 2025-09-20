<template>
  <div class="growth-map-container">
    <div class="map-header">
      <h3>学习成长地图</h3>
      <el-button 
        v-if="isAdmin" 
        type="primary" 
        size="small" 
        @click="showAddNodeDialog = true"
      >
        <el-icon><Plus /></el-icon>
        添加节点
      </el-button>
    </div>
    
    <div v-if="loading" class="loading-container">
      <el-skeleton :rows="3" animated />
    </div>
    
    <div v-else-if="nodes.length === 0" class="empty-state">
      <el-empty description="暂无学习节点">
        <template #image>
          <el-icon size="60" color="#ccc"><Guide /></el-icon>
        </template>
        <el-button 
          v-if="isAdmin" 
          type="primary" 
          @click="showAddNodeDialog = true"
        >
          创建第一个节点
        </el-button>
      </el-empty>
    </div>
    
    <div v-else class="growth-map">
      <!-- 进度概览 -->
      <div class="progress-overview">
        <div class="progress-stats">
          <div class="stat-item">
            <span class="label">总节点数</span>
            <span class="value">{{ nodes.length }}</span>
          </div>
          <div class="stat-item">
            <span class="label">已完成</span>
            <span class="value completed">{{ completedNodes }}</span>
          </div>
          <div class="stat-item">
            <span class="label">完成率</span>
            <span class="value">{{ progressPercentage }}%</span>
          </div>
        </div>
        
        <el-progress 
          :percentage="progressPercentage" 
          :stroke-width="8"
          :show-text="false"
          class="overall-progress"
        />
      </div>
      
      <!-- 节点地图 -->
      <div class="map-nodes">
        <div 
          v-for="(node, index) in nodes" 
          :key="node.id" 
          class="node-item"
          :class="{
            'completed': node.completed,
            'current': node.current,
            'locked': node.locked
          }"
          @click="handleNodeClick(node)"
        >
          <!-- 连接线 -->
          <div v-if="index > 0" class="connection-line" :class="{ 'active': nodes[index - 1].completed }"></div>
          
          <!-- 节点圆圈 -->
          <div class="node-circle">
            <div class="node-icon">
              <el-icon v-if="node.completed">
                <CircleCheck />
              </el-icon>
              <el-icon v-else-if="node.current">
                <VideoPlay />
              </el-icon>
              <el-icon v-else-if="node.locked">
                <Lock />
              </el-icon>
              <span v-else class="node-number">{{ index + 1 }}</span>
            </div>
          </div>
          
          <!-- 节点信息 -->
          <div class="node-info">
            <h4 class="node-title">{{ node.title }}</h4>
            <p class="node-description">{{ node.description }}</p>
            
            <div class="node-meta">
              <el-tag 
                v-if="node.type" 
                :type="getNodeTypeColor(node.type)" 
                size="small"
              >
                {{ getNodeTypeText(node.type) }}
              </el-tag>
              
              <span v-if="node.completed_at" class="completion-date">
                完成于 {{ formatDate(node.completed_at) }}
              </span>
            </div>
            
            <!-- 管理员操作 -->
            <div v-if="isAdmin" class="node-actions">
              <el-button 
                size="small" 
                @click.stop="editNode(node)"
              >
                编辑
              </el-button>
              <el-button 
                size="small" 
                type="danger" 
                @click.stop="deleteNode(node)"
              >
                删除
              </el-button>
            </div>
          </div>
        </div>
      </div>
    </div>
    
    <!-- 添加/编辑节点对话框 -->
    <el-dialog 
      v-model="showAddNodeDialog" 
      :title="editingNode ? '编辑节点' : '添加节点'" 
      width="500px"
      @close="resetNodeForm"
    >
      <el-form 
        ref="nodeFormRef" 
        :model="nodeForm" 
        :rules="nodeRules" 
        label-width="80px"
      >
        <el-form-item label="标题" prop="title">
          <el-input v-model="nodeForm.title" placeholder="请输入节点标题" />
        </el-form-item>
        
        <el-form-item label="描述" prop="description">
          <el-input 
            v-model="nodeForm.description" 
            type="textarea" 
            :rows="3" 
            placeholder="请输入节点描述"
          />
        </el-form-item>
        
        <el-form-item label="类型" prop="type">
          <el-select v-model="nodeForm.type" placeholder="请选择节点类型">
            <el-option label="欢迎介绍" value="welcome" />
            <el-option label="基础理论" value="theory" />
            <el-option label="实战演练" value="practice" />
            <el-option label="项目实践" value="project" />
            <el-option label="总结评估" value="assessment" />
          </el-select>
        </el-form-item>
        
        <el-form-item label="关联内容" prop="content_id">
          <el-select 
            v-model="nodeForm.content_id" 
            placeholder="选择关联的学习内容（可选）"
            clearable
          >
            <el-option 
              v-for="content in availableContent" 
              :key="content.id" 
              :label="content.title" 
              :value="content.id"
            />
          </el-select>
        </el-form-item>
        
        <el-form-item label="关联任务" prop="task_id">
          <el-select 
            v-model="nodeForm.task_id" 
            placeholder="选择关联的任务（可选）"
            clearable
          >
            <el-option 
              v-for="task in availableTasks" 
              :key="task.id" 
              :label="task.title" 
              :value="task.id"
            />
          </el-select>
        </el-form-item>
      </el-form>
      
      <template #footer>
        <el-button @click="showAddNodeDialog = false">取消</el-button>
        <el-button type="primary" @click="handleSaveNode" :loading="submitting">
          {{ editingNode ? '更新' : '添加' }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import api from '@/utils/api'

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

const emit = defineEmits(['node-click'])

// 响应式数据
const loading = ref(true)
const submitting = ref(false)
const nodes = ref([])
const availableContent = ref([])
const availableTasks = ref([])
const showAddNodeDialog = ref(false)
const editingNode = ref(null)

// 表单引用和数据
const nodeFormRef = ref()
const nodeForm = reactive({
  title: '',
  description: '',
  type: '',
  content_id: null,
  task_id: null
})

// 表单验证规则
const nodeRules = {
  title: [{ required: true, message: '请输入节点标题', trigger: 'blur' }],
  description: [{ required: true, message: '请输入节点描述', trigger: 'blur' }],
  type: [{ required: true, message: '请选择节点类型', trigger: 'change' }]
}

// 计算属性
const completedNodes = computed(() => {
  return nodes.value.filter(node => node.completed).length
})

const progressPercentage = computed(() => {
  if (nodes.value.length === 0) return 0
  return Math.round((completedNodes.value / nodes.value.length) * 100)
})

// 获取节点数据
const fetchNodes = async () => {
  try {
    loading.value = true
    const response = await api.get(`/projects/${props.projectId}/growth-map`)
    nodes.value = response.data.nodes || []
  } catch (error) {
    console.error('获取节点数据失败:', error)
    ElMessage.error('获取节点数据失败')
  } finally {
    loading.value = false
  }
}

// 获取可用的内容和任务数据
const fetchAvailableData = async () => {
  try {
    // 获取项目内容
     const contentsResponse = await api.get(`/contents?project_id=${props.projectId}`)
     availableContents.value = contentsResponse.data.contents || []
    
    // 获取项目任务
    const tasksResponse = await api.get(`/tasks?project_id=${props.projectId}`)
    availableTasks.value = tasksResponse.data.tasks || []
  } catch (error) {
    console.error('获取可用数据失败:', error)
  }
}

// 处理节点点击
const handleNodeClick = (node) => {
  if (node.locked) {
    ElMessage.warning('请先完成前面的节点')
    return
  }
  
  emit('node-click', node)
  
  // 如果有关联内容或任务，可以直接跳转
  if (node.content_id) {
    // 跳转到内容页面
  } else if (node.task_id) {
    // 跳转到任务页面
  }
}

// 编辑节点
const editNode = (node) => {
  editingNode.value = node
  Object.assign(nodeForm, {
    title: node.title,
    description: node.description,
    type: node.type,
    content_id: node.content_id,
    task_id: node.task_id
  })
  showAddNodeDialog.value = true
}

// 删除节点
const deleteNode = async (node) => {
  try {
    await ElMessageBox.confirm(
      `确定要删除节点"${node.title}"吗？`,
      '确认删除',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )
    
    await api.delete(`/projects/${props.projectId}/growth-map/${node.id}`)
    ElMessage.success('节点删除成功')
    fetchNodes()
  } catch (error) {
    if (error !== 'cancel') {
      console.error('删除节点失败:', error)
      ElMessage.error('删除节点失败')
    }
  }
}

// 保存节点
const handleSaveNode = async () => {
  if (!nodeFormRef.value) return
  
  try {
    await nodeFormRef.value.validate()
    submitting.value = true
    
    if (editingNode.value) {
      // 更新节点
      await api.put(`/projects/${props.projectId}/growth-map/${editingNode.value.id}`, nodeForm)
      ElMessage.success('节点更新成功')
    } else {
      // 添加节点
      await api.post(`/projects/${props.projectId}/growth-map`, nodeForm)
      ElMessage.success('节点添加成功')
    }
    
    showAddNodeDialog.value = false
    resetNodeForm()
    fetchNodes()
  } catch (error) {
    console.error('保存节点失败:', error)
  } finally {
    submitting.value = false
  }
}

// 重置表单
const resetNodeForm = () => {
  editingNode.value = null
  Object.assign(nodeForm, {
    title: '',
    description: '',
    type: '',
    content_id: null,
    task_id: null
  })
  nodeFormRef.value?.resetFields()
}

// 获取节点类型颜色
const getNodeTypeColor = (type) => {
  const colorMap = {
    'welcome': 'success',
    'theory': 'primary',
    'practice': 'warning',
    'project': 'danger',
    'assessment': 'info'
  }
  return colorMap[type] || 'info'
}

// 获取节点类型文本
const getNodeTypeText = (type) => {
  const textMap = {
    'welcome': '欢迎介绍',
    'theory': '基础理论',
    'practice': '实战演练',
    'project': '项目实践',
    'assessment': '总结评估'
  }
  return textMap[type] || '未知类型'
}

// 格式化日期
const formatDate = (dateString) => {
  if (!dateString) return ''
  return new Date(dateString).toLocaleDateString('zh-CN')
}

// 组件挂载时获取数据
onMounted(() => {
  fetchNodes()
  if (props.isAdmin) {
    fetchAvailableData()
  }
})
</script>

<style scoped>
.growth-map-container {
  padding: 20px 0;
}

.map-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}

.map-header h3 {
  margin: 0;
  font-size: 18px;
  color: #303133;
}

.loading-container {
  padding: 40px 0;
}

.empty-state {
  padding: 60px 0;
}

.progress-overview {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 12px;
  padding: 24px;
  color: white;
  margin-bottom: 32px;
}

.progress-stats {
  display: flex;
  justify-content: space-around;
  margin-bottom: 20px;
}

.stat-item {
  text-align: center;
}

.stat-item .label {
  display: block;
  font-size: 14px;
  opacity: 0.9;
  margin-bottom: 4px;
}

.stat-item .value {
  display: block;
  font-size: 24px;
  font-weight: 600;
}

.stat-item .value.completed {
  color: #67c23a;
}

.overall-progress {
  margin-top: 16px;
}

.map-nodes {
  position: relative;
}

.node-item {
  display: flex;
  align-items: flex-start;
  margin-bottom: 32px;
  position: relative;
  cursor: pointer;
  transition: all 0.3s;
}

.node-item:hover {
  transform: translateX(8px);
}

.node-item.locked {
  opacity: 0.5;
  cursor: not-allowed;
}

.node-item.locked:hover {
  transform: none;
}

.connection-line {
  position: absolute;
  left: 25px;
  top: -32px;
  width: 2px;
  height: 32px;
  background-color: #e4e7ed;
  transition: background-color 0.3s;
}

.connection-line.active {
  background-color: #67c23a;
}

.node-circle {
  width: 50px;
  height: 50px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 20px;
  flex-shrink: 0;
  transition: all 0.3s;
}

.node-item.completed .node-circle {
  background: linear-gradient(135deg, #67c23a 0%, #85ce61 100%);
  color: white;
  box-shadow: 0 4px 12px rgba(103, 194, 58, 0.3);
}

.node-item.current .node-circle {
  background: linear-gradient(135deg, #409eff 0%, #66b1ff 100%);
  color: white;
  box-shadow: 0 4px 12px rgba(64, 158, 255, 0.3);
  animation: pulse 2s infinite;
}

.node-item.locked .node-circle {
  background-color: #f5f7fa;
  border: 2px solid #e4e7ed;
  color: #c0c4cc;
}

.node-item:not(.completed):not(.current):not(.locked) .node-circle {
  background-color: white;
  border: 2px solid #409eff;
  color: #409eff;
}

.node-icon {
  font-size: 20px;
}

.node-number {
  font-size: 16px;
  font-weight: 600;
}

.node-info {
  flex: 1;
  background: white;
  border-radius: 8px;
  padding: 20px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  border-left: 4px solid transparent;
  transition: all 0.3s;
}

.node-item.completed .node-info {
  border-left-color: #67c23a;
}

.node-item.current .node-info {
  border-left-color: #409eff;
  box-shadow: 0 4px 16px rgba(64, 158, 255, 0.15);
}

.node-title {
  margin: 0 0 8px 0;
  font-size: 16px;
  color: #303133;
}

.node-description {
  margin: 0 0 16px 0;
  color: #606266;
  font-size: 14px;
  line-height: 1.5;
}

.node-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.completion-date {
  font-size: 12px;
  color: #909399;
}

.node-actions {
  display: flex;
  gap: 8px;
}

@keyframes pulse {
  0% {
    box-shadow: 0 4px 12px rgba(64, 158, 255, 0.3);
  }
  50% {
    box-shadow: 0 4px 20px rgba(64, 158, 255, 0.5);
  }
  100% {
    box-shadow: 0 4px 12px rgba(64, 158, 255, 0.3);
  }
}

@media (max-width: 768px) {
  .progress-stats {
    flex-direction: column;
    gap: 16px;
  }
  
  .node-item {
    flex-direction: column;
    align-items: stretch;
  }
  
  .node-circle {
    align-self: flex-start;
    margin-right: 0;
    margin-bottom: 12px;
  }
  
  .connection-line {
    display: none;
  }
}
</style>