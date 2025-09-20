<template>
  <div class="content-viewer">
    <div class="viewer-header">
      <div class="breadcrumb">
        <el-breadcrumb separator="/">
          <el-breadcrumb-item :to="{ path: '/dashboard' }">首页</el-breadcrumb-item>
          <el-breadcrumb-item :to="{ path: `/projects/${projectId}` }">
            {{ projectName }}
          </el-breadcrumb-item>
          <el-breadcrumb-item>学习内容</el-breadcrumb-item>
          <el-breadcrumb-item>{{ content.title }}</el-breadcrumb-item>
        </el-breadcrumb>
      </div>
      
      <div class="header-actions">
        <el-button @click="goBack">
          <el-icon><ArrowLeft /></el-icon>
          返回
        </el-button>
        
        <el-button v-if="canEdit" type="primary" @click="editContent">
          <el-icon><Edit /></el-icon>
          编辑
        </el-button>
      </div>
    </div>
    
    <div v-if="loading" class="loading-container">
      <el-skeleton :rows="8" animated />
    </div>
    
    <div v-else-if="error" class="error-container">
      <el-result
        icon="error"
        title="加载失败"
        :sub-title="error"
      >
        <template #extra>
          <el-button type="primary" @click="fetchContent">
            重新加载
          </el-button>
        </template>
      </el-result>
    </div>
    
    <div v-else class="content-container">
      <!-- 内容头部信息 -->
      <div class="content-header">
        <div class="content-meta">
          <h1 class="content-title">{{ content.title }}</h1>
          
          <div class="content-info">
            <div class="info-item">
              <el-icon><User /></el-icon>
              <span>{{ content.author_name || '未知作者' }}</span>
            </div>
            
            <div class="info-item">
              <el-icon><Calendar /></el-icon>
              <span>{{ formatDate(content.created_at) }}</span>
            </div>
            
            <div class="info-item">
              <el-icon><Clock /></el-icon>
              <span>预计 {{ content.estimated_time || 30 }} 分钟</span>
            </div>
            
            <div class="info-item">
              <el-tag :type="getTypeColor(content.type)" size="small">
                {{ getTypeName(content.type) }}
              </el-tag>
            </div>
          </div>
          
          <p v-if="content.description" class="content-description">
            {{ content.description }}
          </p>
        </div>
        
        <!-- 学习进度 -->
        <div class="progress-card">
          <div class="progress-header">
            <span>学习进度</span>
            <span class="progress-text">{{ Math.round(progress) }}%</span>
          </div>
          <el-progress 
            :percentage="progress" 
            :stroke-width="8"
            :show-text="false"
          />
          
          <div class="progress-actions">
            <el-button 
              v-if="progress < 100" 
              type="success" 
              size="small" 
              @click="markAsCompleted"
            >
              标记为已完成
            </el-button>
            
            <el-button 
              v-else 
              type="info" 
              size="small" 
              @click="resetProgress"
            >
              重新学习
            </el-button>
          </div>
        </div>
      </div>
      
      <!-- 内容主体 -->
      <div class="content-body">
        <!-- 文本内容 -->
        <div v-if="content.type === 'text'" class="text-content">
          <div class="content-text" v-html="formatContent(content.content)"></div>
        </div>
        
        <!-- 视频内容 -->
        <div v-else-if="content.type === 'video'" class="video-content">
          <div class="video-player">
            <video 
              ref="videoPlayer"
              :src="content.file_url" 
              controls 
              preload="metadata"
              @timeupdate="updateVideoProgress"
              @ended="onVideoEnded"
            >
              您的浏览器不支持视频播放。
            </video>
          </div>
          
          <div v-if="content.content" class="video-description">
            <h3>视频介绍</h3>
            <div v-html="formatContent(content.content)"></div>
          </div>
        </div>
        
        <!-- 文档内容 -->
        <div v-else-if="content.type === 'document'" class="document-content">
          <div class="document-viewer">
            <iframe 
              v-if="isViewableDocument(content.file_url)"
              :src="getDocumentViewUrl(content.file_url)" 
              frameborder="0"
            ></iframe>
            
            <div v-else class="download-prompt">
              <el-icon size="48"><Document /></el-icon>
              <h3>{{ content.title }}</h3>
              <p>此文档需要下载后查看</p>
              <el-button type="primary" @click="downloadFile(content.file_url)">
                <el-icon><Download /></el-icon>
                下载文档
              </el-button>
            </div>
          </div>
          
          <div v-if="content.content" class="document-description">
            <h3>文档说明</h3>
            <div v-html="formatContent(content.content)"></div>
          </div>
        </div>
        
        <!-- 链接内容 -->
        <div v-else-if="content.type === 'link'" class="link-content">
          <div class="link-preview">
            <el-card>
              <div class="link-info">
                <el-icon size="32"><Link /></el-icon>
                <div class="link-details">
                  <h3>{{ content.title }}</h3>
                  <p>{{ content.description || '点击访问外部链接' }}</p>
                  <el-button type="primary" @click="openLink(content.file_url)">
                    <el-icon><TopRight /></el-icon>
                    访问链接
                  </el-button>
                </div>
              </div>
            </el-card>
          </div>
          
          <div v-if="content.content" class="link-description">
            <h3>链接说明</h3>
            <div v-html="formatContent(content.content)"></div>
          </div>
        </div>
      </div>
      
      <!-- 相关内容推荐 -->
      <div v-if="relatedContent.length > 0" class="related-content">
        <h3>相关内容</h3>
        <div class="related-grid">
          <div 
            v-for="item in relatedContent" 
            :key="item.id" 
            class="related-item"
            @click="viewContent(item.id)"
          >
            <div class="related-icon">
              <el-icon>
                <Document v-if="item.type === 'document'" />
                <VideoPlay v-else-if="item.type === 'video'" />
                <Link v-else-if="item.type === 'link'" />
                <Reading v-else />
              </el-icon>
            </div>
            
            <div class="related-info">
              <h4>{{ item.title }}</h4>
              <p>{{ item.description }}</p>
              <el-tag :type="getTypeColor(item.type)" size="small">
                {{ getTypeName(item.type) }}
              </el-tag>
            </div>
          </div>
        </div>
      </div>
      
      <!-- 学习笔记 -->
      <div class="notes-section">
        <div class="notes-header">
          <h3>学习笔记</h3>
          <el-button size="small" @click="showNoteDialog = true">
            <el-icon><Plus /></el-icon>
            添加笔记
          </el-button>
        </div>
        
        <div v-if="notes.length === 0" class="empty-notes">
          <el-empty description="暂无学习笔记">
            <el-button type="primary" @click="showNoteDialog = true">
              添加第一条笔记
            </el-button>
          </el-empty>
        </div>
        
        <div v-else class="notes-list">
          <div 
            v-for="note in notes" 
            :key="note.id" 
            class="note-item"
          >
            <div class="note-header">
              <span class="note-time">{{ formatDate(note.created_at) }}</span>
              <el-dropdown @command="(command) => handleNoteAction(command, note)">
                <el-button size="small" text>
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
            <div class="note-content">{{ note.content }}</div>
          </div>
        </div>
      </div>
    </div>
    
    <!-- 添加笔记对话框 -->
    <el-dialog 
      v-model="showNoteDialog" 
      title="添加学习笔记" 
      width="600px"
    >
      <el-form :model="noteForm" label-width="80px">
        <el-form-item label="笔记内容">
          <el-input 
            v-model="noteForm.content" 
            type="textarea" 
            :rows="6" 
            placeholder="请输入学习笔记..."
          />
        </el-form-item>
      </el-form>
      
      <template #footer>
        <el-button @click="showNoteDialog = false">取消</el-button>
        <el-button type="primary" @click="saveNote" :loading="saving">
          保存笔记
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import api from '@/utils/api'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

// 响应式数据
const loading = ref(true)
const error = ref('')
const content = ref({})
const progress = ref(0)
const relatedContent = ref([])
const notes = ref([])
const showNoteDialog = ref(false)
const saving = ref(false)
const videoPlayer = ref()

const noteForm = reactive({
  content: ''
})

// 计算属性
const contentId = computed(() => route.params.id)
const projectId = computed(() => route.params.projectId || route.query.projectId)
const projectName = computed(() => route.query.projectName || '项目')

const canEdit = computed(() => {
  return authStore.isAdmin || content.value.author_id === authStore.user?.id
})

// 获取内容详情
const fetchContent = async () => {
  try {
    loading.value = true
    error.value = ''
    
    const response = await api.get(`/content/${contentId.value}`)
    content.value = response.data.content
    progress.value = response.data.progress || 0
    
    // 获取相关内容
    fetchRelatedContent()
    
    // 获取学习笔记
    fetchNotes()
  } catch (err) {
    console.error('获取内容失败:', err)
    error.value = '获取内容失败，请稍后重试'
  } finally {
    loading.value = false
  }
}

// 获取相关内容
const fetchRelatedContent = async () => {
  try {
    const response = await api.get(`/content/${contentId.value}/related`)
    relatedContent.value = response.data.content || []
  } catch (err) {
    console.error('获取相关内容失败:', err)
  }
}

// 获取学习笔记
const fetchNotes = async () => {
  try {
    const response = await api.get(`/content/${contentId.value}/notes`)
    notes.value = response.data.notes || []
  } catch (err) {
    console.error('获取学习笔记失败:', err)
  }
}

// 更新学习进度
const updateProgress = async (newProgress) => {
  try {
    await api.put(`/content/${contentId.value}/progress`, {
      progress: newProgress
    })
    progress.value = newProgress
  } catch (err) {
    console.error('更新进度失败:', err)
  }
}

// 标记为已完成
const markAsCompleted = async () => {
  await updateProgress(100)
  ElMessage.success('已标记为完成')
}

// 重置进度
const resetProgress = async () => {
  await updateProgress(0)
  ElMessage.success('进度已重置')
}

// 视频进度更新
const updateVideoProgress = () => {
  if (videoPlayer.value) {
    const video = videoPlayer.value
    const currentProgress = (video.currentTime / video.duration) * 100
    if (currentProgress > progress.value) {
      updateProgress(Math.min(currentProgress, 100))
    }
  }
}

// 视频播放结束
const onVideoEnded = () => {
  updateProgress(100)
  ElMessage.success('视频学习完成！')
}

// 保存学习笔记
const saveNote = async () => {
  if (!noteForm.content.trim()) {
    ElMessage.warning('请输入笔记内容')
    return
  }
  
  try {
    saving.value = true
    await api.post(`/content/${contentId.value}/notes`, {
      content: noteForm.content
    })
    
    ElMessage.success('笔记保存成功')
    showNoteDialog.value = false
    noteForm.content = ''
    fetchNotes()
  } catch (err) {
    console.error('保存笔记失败:', err)
    ElMessage.error('保存笔记失败')
  } finally {
    saving.value = false
  }
}

// 处理笔记操作
const handleNoteAction = async (command, note) => {
  switch (command) {
    case 'edit':
      ElMessage.info('编辑笔记功能开发中...')
      break
      
    case 'delete':
      try {
        await ElMessageBox.confirm(
          '确定要删除这条笔记吗？',
          '确认删除',
          {
            confirmButtonText: '确定',
            cancelButtonText: '取消',
            type: 'warning'
          }
        )
        
        await api.delete(`/content/${contentId.value}/notes/${note.id}`)
        ElMessage.success('笔记删除成功')
        fetchNotes()
      } catch (err) {
        if (err !== 'cancel') {
          console.error('删除笔记失败:', err)
          ElMessage.error('删除笔记失败')
        }
      }
      break
  }
}

// 工具函数
const formatDate = (dateString) => {
  if (!dateString) return ''
  return new Date(dateString).toLocaleString('zh-CN')
}

const formatContent = (content) => {
  if (!content) return ''
  // 简单的 Markdown 转换
  return content
    .replace(/\n/g, '<br>')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
}

const getTypeName = (type) => {
  const typeMap = {
    text: '文本',
    video: '视频',
    document: '文档',
    link: '链接'
  }
  return typeMap[type] || '未知'
}

const getTypeColor = (type) => {
  const colorMap = {
    text: 'info',
    video: 'success',
    document: 'warning',
    link: 'primary'
  }
  return colorMap[type] || ''
}

const isViewableDocument = (url) => {
  if (!url) return false
  const ext = url.split('.').pop().toLowerCase()
  return ['pdf', 'txt'].includes(ext)
}

const getDocumentViewUrl = (url) => {
  const ext = url.split('.').pop().toLowerCase()
  if (ext === 'pdf') {
    return url
  }
  return url
}

const downloadFile = (url) => {
  window.open(url, '_blank')
}

const openLink = (url) => {
  window.open(url, '_blank')
  // 标记为已查看
  if (progress.value < 100) {
    updateProgress(100)
  }
}

const viewContent = (id) => {
  router.push({
    name: 'ContentViewer',
    params: { id },
    query: { projectId: projectId.value, projectName: projectName.value }
  })
}

const goBack = () => {
  if (projectId.value) {
    router.push(`/projects/${projectId.value}`)
  } else {
    router.push('/dashboard')
  }
}

const editContent = () => {
  ElMessage.info('编辑内容功能开发中...')
}

// 组件挂载时获取数据
onMounted(() => {
  fetchContent()
})
</script>

<style scoped>
.content-viewer {
  padding: 24px;
  max-width: 1200px;
  margin: 0 auto;
}

.viewer-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  padding-bottom: 16px;
  border-bottom: 1px solid #e4e7ed;
}

.header-actions {
  display: flex;
  gap: 12px;
}

.loading-container,
.error-container {
  padding: 60px 0;
}

.content-container {
  display: flex;
  flex-direction: column;
  gap: 32px;
}

.content-header {
  display: grid;
  grid-template-columns: 1fr 300px;
  gap: 32px;
  align-items: start;
}

.content-title {
  margin: 0 0 16px 0;
  font-size: 32px;
  font-weight: 700;
  color: #303133;
  line-height: 1.2;
}

.content-info {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 16px;
}

.info-item {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #606266;
  font-size: 14px;
}

.content-description {
  margin: 0;
  color: #606266;
  font-size: 16px;
  line-height: 1.6;
}

.progress-card {
  background: white;
  border: 1px solid #e4e7ed;
  border-radius: 12px;
  padding: 24px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.progress-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.progress-text {
  font-size: 18px;
  font-weight: 600;
  color: #409eff;
}

.progress-actions {
  margin-top: 16px;
  text-align: center;
}

.content-body {
  background: white;
  border-radius: 12px;
  padding: 32px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.text-content .content-text {
  font-size: 16px;
  line-height: 1.8;
  color: #303133;
}

.video-content .video-player {
  margin-bottom: 24px;
}

.video-content video {
  width: 100%;
  max-height: 500px;
  border-radius: 8px;
}

.video-description,
.document-description,
.link-description {
  margin-top: 24px;
  padding-top: 24px;
  border-top: 1px solid #e4e7ed;
}

.document-viewer {
  height: 600px;
  border: 1px solid #e4e7ed;
  border-radius: 8px;
  overflow: hidden;
}

.document-viewer iframe {
  width: 100%;
  height: 100%;
}

.download-prompt {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  gap: 16px;
  color: #606266;
}

.link-preview .link-info {
  display: flex;
  align-items: center;
  gap: 16px;
}

.link-details h3 {
  margin: 0 0 8px 0;
  color: #303133;
}

.link-details p {
  margin: 0 0 16px 0;
  color: #606266;
}

.related-content {
  background: white;
  border-radius: 12px;
  padding: 24px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.related-content h3 {
  margin: 0 0 20px 0;
  color: #303133;
}

.related-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}

.related-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  border: 1px solid #e4e7ed;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
}

.related-item:hover {
  border-color: #409eff;
  box-shadow: 0 2px 8px rgba(64, 158, 255, 0.15);
}

.related-icon {
  width: 40px;
  height: 40px;
  background-color: #f5f7fa;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #606266;
}

.related-info {
  flex: 1;
}

.related-info h4 {
  margin: 0 0 4px 0;
  font-size: 14px;
  color: #303133;
}

.related-info p {
  margin: 0 0 8px 0;
  font-size: 12px;
  color: #909399;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.notes-section {
  background: white;
  border-radius: 12px;
  padding: 24px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.notes-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.notes-header h3 {
  margin: 0;
  color: #303133;
}

.empty-notes {
  padding: 40px 0;
}

.notes-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.note-item {
  padding: 16px;
  background-color: #f8f9fa;
  border-radius: 8px;
  border-left: 4px solid #409eff;
}

.note-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.note-time {
  font-size: 12px;
  color: #909399;
}

.note-content {
  color: #303133;
  line-height: 1.6;
}

@media (max-width: 768px) {
  .content-viewer {
    padding: 16px;
  }
  
  .viewer-header {
    flex-direction: column;
    gap: 16px;
    align-items: stretch;
  }
  
  .content-header {
    grid-template-columns: 1fr;
    gap: 24px;
  }
  
  .content-title {
    font-size: 24px;
  }
  
  .content-body {
    padding: 20px;
  }
  
  .related-grid {
    grid-template-columns: 1fr;
  }
}
</style>