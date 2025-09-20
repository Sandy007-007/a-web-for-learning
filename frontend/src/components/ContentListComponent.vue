<template>
  <div class="content-list-container">
    <div class="list-header">
      <h3>学习内容</h3>
      <div class="header-actions">
        <el-input
          v-model="searchKeyword"
          placeholder="搜索内容..."
          prefix-icon="Search"
          size="small"
          style="width: 200px;"
          clearable
        />
        <el-select
          v-model="filterType"
          placeholder="内容类型"
          size="small"
          style="width: 120px;"
          clearable
        >
          <el-option label="视频" value="video" />
          <el-option label="文档" value="document" />
        </el-select>
      </div>
    </div>
    
    <div v-if="loading" class="loading-container">
      <el-skeleton :rows="4" animated />
    </div>
    
    <div v-else-if="filteredContent.length === 0" class="empty-state">
      <el-empty :description="searchKeyword || filterType ? '没有找到匹配的内容' : '暂无学习内容'">
        <template #image>
          <el-icon size="60" color="#ccc"><Document /></el-icon>
        </template>
      </el-empty>
    </div>
    
    <div v-else class="content-grid">
      <div 
        v-for="content in filteredContent" 
        :key="content.id" 
        class="content-card"
        @click="handleContentClick(content)"
      >
        <!-- 内容类型图标 -->
        <div class="content-icon" :class="content.type">
          <el-icon v-if="content.type === 'video'">
            <VideoPlay />
          </el-icon>
          <el-icon v-else>
            <Document />
          </el-icon>
        </div>
        
        <!-- 内容信息 -->
        <div class="content-info">
          <h4 class="content-title">{{ content.title }}</h4>
          
          <div class="content-meta">
            <el-tag 
              :type="content.type === 'video' ? 'success' : 'primary'" 
              size="small"
            >
              {{ content.type === 'video' ? '视频' : '文档' }}
            </el-tag>
            
            <span class="upload-date">
              {{ formatDate(content.created_at) }}
            </span>
          </div>
          
          <!-- 学习进度 -->
          <div v-if="!isAdmin" class="learning-progress">
            <div class="progress-info">
              <span>学习进度</span>
              <span>{{ content.progress || 0 }}%</span>
            </div>
            <el-progress 
              :percentage="content.progress || 0" 
              :stroke-width="4"
              :show-text="false"
            />
          </div>
          
          <!-- 内容描述 -->
          <p v-if="content.description" class="content-description">
            {{ content.description }}
          </p>
          
          <!-- 操作按钮 -->
          <div class="content-actions">
            <el-button 
              type="primary" 
              size="small" 
              @click.stop="viewContent(content)"
            >
              <el-icon><View /></el-icon>
              {{ content.type === 'video' ? '观看' : '阅读' }}
            </el-button>
            
            <el-button 
              v-if="content.source_url" 
              size="small" 
              @click.stop="openExternalLink(content.source_url)"
            >
              <el-icon><Link /></el-icon>
              外部链接
            </el-button>
            
            <template v-if="isAdmin">
              <el-button 
                size="small" 
                @click.stop="editContent(content)"
              >
                <el-icon><Edit /></el-icon>
                编辑
              </el-button>
              
              <el-button 
                size="small" 
                type="danger" 
                @click.stop="deleteContent(content)"
              >
                <el-icon><Delete /></el-icon>
                删除
              </el-button>
            </template>
          </div>
        </div>
        
        <!-- 学习状态标识 -->
        <div v-if="!isAdmin" class="learning-status">
          <el-icon v-if="content.completed" class="status-icon completed">
            <CircleCheck />
          </el-icon>
          <el-icon v-else-if="content.progress > 0" class="status-icon in-progress">
            <VideoPlay />
          </el-icon>
          <el-icon v-else class="status-icon not-started">
            <CirclePlus />
          </el-icon>
        </div>
      </div>
    </div>
    
    <!-- 编辑内容对话框 -->
    <el-dialog 
      v-model="showEditDialog" 
      title="编辑内容" 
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
          <el-input v-model="editForm.title" placeholder="请输入内容标题" />
        </el-form-item>
        
        <el-form-item label="类型" prop="type">
          <el-radio-group v-model="editForm.type">
            <el-radio label="video">视频</el-radio>
            <el-radio label="document">文档</el-radio>
          </el-radio-group>
        </el-form-item>
        
        <el-form-item label="链接" prop="source_url">
          <el-input 
            v-model="editForm.source_url" 
            :placeholder="editForm.type === 'video' ? '请输入视频链接' : '请输入文档链接'"
          />
        </el-form-item>
        
        <el-form-item label="描述">
          <el-input 
            v-model="editForm.description" 
            type="textarea" 
            :rows="3" 
            placeholder="请输入内容描述（可选）"
          />
        </el-form-item>
      </el-form>
      
      <template #footer>
        <el-button @click="showEditDialog = false">取消</el-button>
        <el-button type="primary" @click="handleUpdateContent" :loading="submitting">
          更新
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, watch } from 'vue'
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

const emit = defineEmits(['content-click', 'refresh'])

// 响应式数据
const loading = ref(true)
const submitting = ref(false)
const content = ref([])
const searchKeyword = ref('')
const filterType = ref('')
const showEditDialog = ref(false)
const editingContent = ref(null)

// 表单引用和数据
const editFormRef = ref()
const editForm = reactive({
  title: '',
  type: 'video',
  source_url: '',
  description: ''
})

// 表单验证规则
const editRules = {
  title: [{ required: true, message: '请输入内容标题', trigger: 'blur' }],
  type: [{ required: true, message: '请选择内容类型', trigger: 'change' }],
  source_url: [{ required: true, message: '请输入内容链接', trigger: 'blur' }]
}

// 计算属性 - 过滤后的内容
const filteredContent = computed(() => {
  let result = content.value
  
  // 按关键词搜索
  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase()
    result = result.filter(item => 
      item.title.toLowerCase().includes(keyword) ||
      (item.description && item.description.toLowerCase().includes(keyword))
    )
  }
  
  // 按类型过滤
  if (filterType.value) {
    result = result.filter(item => item.type === filterType.value)
  }
  
  return result
})

// 获取内容列表
const fetchContent = async () => {
  try {
    loading.value = true
    const response = await api.get(`/projects/${props.projectId}/content`)
    content.value = response.data.content || []
  } catch (error) {
    console.error('获取内容列表失败:', error)
    ElMessage.error('获取内容列表失败')
  } finally {
    loading.value = false
  }
}

// 处理内容点击
const handleContentClick = (contentItem) => {
  emit('content-click', contentItem)
}

// 查看内容
const viewContent = (contentItem) => {
  // 记录学习进度
  if (!props.isAdmin) {
    recordProgress(contentItem.id)
  }
  
  // 跳转到内容查看页面或直接打开链接
  if (contentItem.source_url) {
    window.open(contentItem.source_url, '_blank')
  }
}

// 打开外部链接
const openExternalLink = (url) => {
  window.open(url, '_blank')
}

// 编辑内容
const editContent = (contentItem) => {
  editingContent.value = contentItem
  Object.assign(editForm, {
    title: contentItem.title,
    type: contentItem.type,
    source_url: contentItem.source_url,
    description: contentItem.description || ''
  })
  showEditDialog.value = true
}

// 删除内容
const deleteContent = async (contentItem) => {
  try {
    await ElMessageBox.confirm(
      `确定要删除内容"${contentItem.title}"吗？`,
      '确认删除',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )
    
    await api.delete(`/projects/${props.projectId}/content/${contentItem.id}`)
    ElMessage.success('内容删除成功')
    fetchContent()
    emit('refresh')
  } catch (error) {
    if (error !== 'cancel') {
      console.error('删除内容失败:', error)
      ElMessage.error('删除内容失败')
    }
  }
}

// 更新内容
const handleUpdateContent = async () => {
  if (!editFormRef.value || !editingContent.value) return
  
  try {
    await editFormRef.value.validate()
    submitting.value = true
    
    await api.put(`/projects/${props.projectId}/content/${editingContent.value.id}`, editForm)
    
    ElMessage.success('内容更新成功')
    showEditDialog.value = false
    resetEditForm()
    fetchContent()
    emit('refresh')
  } catch (error) {
    console.error('更新内容失败:', error)
  } finally {
    submitting.value = false
  }
}

// 记录学习进度
const recordProgress = async (contentId) => {
  try {
    await api.post(`/projects/${props.projectId}/content/${contentId}/progress`, {
      progress: 100 // 简化处理，点击即视为完成
    })
  } catch (error) {
    console.error('记录学习进度失败:', error)
  }
}

// 重置编辑表单
const resetEditForm = () => {
  editingContent.value = null
  Object.assign(editForm, {
    title: '',
    type: 'video',
    source_url: '',
    description: ''
  })
  editFormRef.value?.resetFields()
}

// 格式化日期
const formatDate = (dateString) => {
  if (!dateString) return '未知时间'
  return new Date(dateString).toLocaleDateString('zh-CN')
}

// 监听项目ID变化
watch(() => props.projectId, () => {
  if (props.projectId) {
    fetchContent()
  }
}, { immediate: true })

// 组件挂载时获取数据
onMounted(() => {
  fetchContent()
})
</script>

<style scoped>
.content-list-container {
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

.content-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 20px;
}

.content-card {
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

.content-card:hover {
  border-color: #409eff;
  box-shadow: 0 4px 12px rgba(64, 158, 255, 0.15);
  transform: translateY(-2px);
}

.content-icon {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  color: white;
  flex-shrink: 0;
}

.content-icon.video {
  background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
}

.content-icon.document {
  background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
}

.content-info {
  flex: 1;
}

.content-title {
  margin: 0 0 12px 0;
  font-size: 16px;
  color: #303133;
  line-height: 1.4;
}

.content-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.upload-date {
  font-size: 12px;
  color: #909399;
}

.learning-progress {
  margin-bottom: 12px;
}

.progress-info {
  display: flex;
  justify-content: space-between;
  margin-bottom: 6px;
  font-size: 12px;
  color: #606266;
}

.content-description {
  margin: 0 0 16px 0;
  color: #606266;
  font-size: 14px;
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.content-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.learning-status {
  position: absolute;
  top: 12px;
  right: 12px;
}

.status-icon {
  font-size: 20px;
}

.status-icon.completed {
  color: #67c23a;
}

.status-icon.in-progress {
  color: #409eff;
}

.status-icon.not-started {
  color: #c0c4cc;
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
  
  .content-grid {
    grid-template-columns: 1fr;
  }
  
  .content-card {
    flex-direction: column;
  }
  
  .content-icon {
    align-self: flex-start;
  }
}
</style>