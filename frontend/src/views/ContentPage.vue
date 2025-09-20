<template>
  <div class="content-page">
    <!-- 页面头部 -->
    <div class="page-header">
      <div class="header-left">
        <h2>学习内容</h2>
        <p>管理和查看项目学习内容</p>
      </div>
      <div class="header-right">
        <el-button 
          v-if="authStore.isAdmin || authStore.isSuperAdmin" 
          type="primary" 
          @click="showCreateContent"
        >
          <el-icon><Plus /></el-icon>
          添加内容
        </el-button>
      </div>
    </div>

    <!-- 项目选择器 -->
    <div class="project-selector">
      <el-select 
        v-model="selectedProjectId" 
        placeholder="选择项目" 
        @change="fetchContents"
        style="width: 200px"
      >
        <el-option label="全部项目" :value="null" />
        <el-option 
          v-for="project in projects" 
          :key="project.id" 
          :label="project.name" 
          :value="project.id"
        />
      </el-select>
    </div>

    <!-- 内容列表 -->
    <div class="content-list">
      <el-loading v-if="loading" element-loading-text="加载中..." />
      
      <div v-else-if="contents.length === 0" class="empty-state">
        <el-empty description="暂无学习内容">
          <el-button 
            v-if="authStore.isAdmin || authStore.isSuperAdmin" 
            type="primary" 
            @click="showCreateContent"
          >
            添加第一个内容
          </el-button>
        </el-empty>
      </div>
      
      <div v-else class="content-grid">
        <div 
          v-for="content in contents" 
          :key="content.id" 
          class="content-card"
        >
          <div class="content-header">
            <div class="content-type">
              <el-tag 
                :type="getContentTypeColor(content.type)" 
                size="small"
              >
                {{ getContentTypeName(content.type) }}
              </el-tag>
            </div>
            <el-dropdown 
              v-if="authStore.isAdmin || authStore.isSuperAdmin" 
              trigger="click" 
              @command="(command) => handleContentAction(command, content)"
            >
              <el-button type="text" size="small">
                <el-icon><MoreFilled /></el-icon>
              </el-button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item command="view">查看详情</el-dropdown-item>
                  <el-dropdown-item command="edit">编辑内容</el-dropdown-item>
                  <el-dropdown-item command="delete" divided>删除内容</el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </div>
          
          <div class="content-body" @click="viewContent(content)">
            <h4>{{ content.title }}</h4>
            <p class="content-preview">{{ getContentPreview(content.content) }}</p>
            
            <div class="content-meta">
              <span class="creator">{{ content.creator?.username || '未知' }}</span>
              <span class="date">{{ formatDate(content.createdAt) }}</span>
            </div>
            
            <div class="content-stats">
              <span class="stat-item">
                <el-icon><View /></el-icon>
                {{ content.views || 0 }}
              </span>
              <span class="stat-item">
                <el-icon><Star /></el-icon>
                {{ content.likes || 0 }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 创建/编辑内容对话框 -->
    <el-dialog 
      v-model="contentDialog" 
      :title="editingContent ? '编辑内容' : '添加内容'" 
      width="800px"
      :close-on-click-modal="false"
    >
      <el-form 
        ref="contentFormRef" 
        :model="contentForm" 
        :rules="contentFormRules" 
        label-width="80px"
      >
        <el-form-item label="所属项目" prop="projectId">
          <el-select 
            v-model="contentForm.projectId" 
            placeholder="选择项目"
            style="width: 100%"
          >
            <el-option 
              v-for="project in projects" 
              :key="project.id" 
              :label="project.name" 
              :value="project.id"
            />
          </el-select>
        </el-form-item>
        
        <el-form-item label="内容类型" prop="type">
          <el-select 
            v-model="contentForm.type" 
            placeholder="选择内容类型"
            style="width: 100%"
            @change="handleTypeChange"
          >
            <el-option label="文本内容" value="text" />
            <el-option label="视频内容" value="video" />
            <el-option label="文档资料" value="document" />
            <el-option label="图片内容" value="image" />
            <el-option label="音频内容" value="audio" />
            <el-option label="链接资源" value="link" />
            <el-option label="飞书文档" value="feishu" />
          </el-select>
        </el-form-item>
        
        <!-- 文件上传区域 -->
        <el-form-item 
          v-if="['document', 'image', 'video', 'audio'].includes(contentForm.type)" 
          label="文件上传"
        >
          <el-upload
            ref="uploadRef"
            v-model:file-list="contentForm.fileList"
            :action="uploadAction"
            :headers="uploadHeaders"
            :before-upload="beforeUpload"
            :on-success="handleUploadSuccess"
            :on-error="handleUploadError"
            :on-progress="handleUploadProgress"
            :on-remove="handleFileRemove"
            :accept="getAcceptTypes()"
            :limit="1"
            :auto-upload="false"
            drag
          >
            <el-icon class="el-icon--upload"><upload-filled /></el-icon>
            <div class="el-upload__text">
              拖拽文件到此处或<em>点击上传</em>
            </div>
            <template #tip>
              <div class="el-upload__tip">
                {{ getUploadTip() }}
              </div>
              <!-- 上传进度显示 -->
              <div v-if="isUploading" class="upload-progress">
                <el-progress 
                  :percentage="uploadProgress" 
                  :status="uploadStatus === 'error' ? 'exception' : (uploadStatus === 'success' ? 'success' : '')" 
                  :stroke-width="6"
                  text-inside
                >
                  <template #default="{ percentage }">
                    <span class="progress-text">
                      {{ uploadStatus === 'uploading' ? `上传中 ${percentage}%` : 
                         uploadStatus === 'success' ? '上传完成' : 
                         uploadStatus === 'error' ? '上传失败' : `${percentage}%` }}
                    </span>
                  </template>
                </el-progress>
              </div>
            </template>
          </el-upload>
        </el-form-item>
        
        <!-- 飞书文档链接 -->
        <el-form-item 
          v-if="contentForm.type === 'feishu'" 
          label="飞书文档链接" 
          prop="feishuUrl"
        >
          <el-input 
            v-model="contentForm.feishuUrl" 
            placeholder="请输入飞书文档分享链接"
            prefix-icon="Link"
          />
          <div class="form-tip">
            请确保飞书文档已设置为"获得链接的任何人可查看"
          </div>
        </el-form-item>
        
        <el-form-item label="标题" prop="title">
          <el-input 
            v-model="contentForm.title" 
            placeholder="请输入内容标题"
            maxlength="100"
            show-word-limit
          />
        </el-form-item>
        
        <el-form-item label="内容" prop="content">
          <el-input 
            v-model="contentForm.content" 
            type="textarea" 
            placeholder="请输入学习内容"
            :rows="8"
            maxlength="5000"
            show-word-limit
          />
        </el-form-item>
      </el-form>
      
      <template #footer>
        <span class="dialog-footer">
          <el-button @click="contentDialog = false">取消</el-button>
          <el-button type="primary" @click="saveContent">
            {{ editingContent ? '更新' : '创建' }}
          </el-button>
        </span>
      </template>
    </el-dialog>

    <!-- 内容详情对话框 -->
    <el-dialog 
      v-model="viewDialog" 
      :title="viewingContent?.title" 
      width="900px"
    >
      <div v-if="viewingContent" class="content-detail">
        <div class="detail-header">
          <div class="detail-meta">
            <el-tag 
              :type="getContentTypeColor(viewingContent.type)" 
              size="small"
            >
              {{ getContentTypeName(viewingContent.type) }}
            </el-tag>
            <span class="creator">作者：{{ viewingContent.creator?.username || '未知' }}</span>
            <span class="date">{{ formatDate(viewingContent.createdAt) }}</span>
          </div>
          
          <div class="detail-stats">
            <span class="stat-item">
              <el-icon><View /></el-icon>
              {{ viewingContent.views || 0 }} 次查看
            </span>
            <el-button 
              type="text" 
              @click="likeContent(viewingContent)"
            >
              <el-icon><Star /></el-icon>
              {{ viewingContent.likes || 0 }} 点赞
            </el-button>
          </div>
        </div>
        
        <div class="detail-content">
          <pre>{{ viewingContent.content }}</pre>
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, MoreFilled, View, Star, UploadFilled, Link } from '@element-plus/icons-vue'
import { useAuthStore } from '@/stores/auth'
import api from '@/utils/api'

const authStore = useAuthStore()

// 响应式数据
const loading = ref(false)
const projects = ref([])
const contents = ref([])
const selectedProjectId = ref(null)

// 对话框状态
const contentDialog = ref(false)
const viewDialog = ref(false)
const editingContent = ref(null)
const viewingContent = ref(null)

// 表单数据
const contentForm = ref({
  projectId: null,
  type: 'text',
  title: '',
  content: '',
  fileList: [],
  feishuUrl: '',
  uploadedFileUrl: ''
})
const contentFormRef = ref(null)
const uploadRef = ref(null)

// 上传配置
const uploadAction = ref('http://localhost:5000/api/upload')
const uploadHeaders = ref({
  'Authorization': `Bearer ${localStorage.getItem('token')}`
})

// 上传进度和状态
const uploadProgress = ref(0)
const isUploading = ref(false)
const uploadStatus = ref('ready') // ready, uploading, success, error
const currentUploadSession = ref(null)

// 检查是否需要分片上传（大于50MB）
const CHUNK_SIZE = 50 * 1024 * 1024 // 50MB
const shouldUseChunkedUpload = (fileSize) => fileSize > CHUNK_SIZE

// 分片上传函数
const uploadFileInChunks = async (file) => {
  try {
    isUploading.value = true
    uploadStatus.value = 'uploading'
    uploadProgress.value = 0
    
    // 1. 初始化分片上传
     const initResponse = await fetch('http://localhost:3000/api/upload/chunked/init', {
       method: 'POST',
       headers: {
         'Content-Type': 'application/json',
         'Authorization': `Bearer ${localStorage.getItem('token')}`
       },
       body: JSON.stringify({
         fileName: file.name,
         fileSize: file.size,
         mimeType: file.type,
         projectId: contentForm.value.projectId
       })
     })
    
    const initResult = await initResponse.json()
    if (!initResult.success) {
      throw new Error(initResult.error)
    }
    
    currentUploadSession.value = initResult.data
    const { sessionId, chunkSize } = initResult.data
    
    // 2. 分片上传
    const totalChunks = Math.ceil(file.size / chunkSize)
    
    for (let i = 0; i < totalChunks; i++) {
      const start = i * chunkSize
      const end = Math.min(start + chunkSize, file.size)
      const chunk = file.slice(start, end)
      
      const formData = new FormData()
      formData.append('chunk', chunk)
      formData.append('chunkHash', await calculateMD5(chunk))
      
      const chunkResponse = await fetch(`http://localhost:3000/api/upload/chunked/${sessionId}/${i}`, {
         method: 'POST',
         headers: {
           'Authorization': `Bearer ${localStorage.getItem('token')}`
         },
         body: formData
       })
      
      const chunkResult = await chunkResponse.json()
      if (!chunkResult.success) {
        throw new Error(`分片 ${i} 上传失败: ${chunkResult.error}`)
      }
      
      // 更新进度
      uploadProgress.value = Math.round(((i + 1) / totalChunks) * 90) // 90%用于上传，10%用于合并
    }
    
    // 3. 完成上传
     const completeResponse = await fetch(`http://localhost:3000/api/upload/chunked/${sessionId}/complete`, {
       method: 'POST',
       headers: {
         'Content-Type': 'application/json',
         'Authorization': `Bearer ${localStorage.getItem('token')}`
       },
       body: JSON.stringify({
         projectId: contentForm.value.projectId
       })
     })
    
    const completeResult = await completeResponse.json()
    if (!completeResult.success) {
      throw new Error(completeResult.error)
    }
    
    uploadProgress.value = 100
    uploadStatus.value = 'success'
    contentForm.value.uploadedFileUrl = completeResult.data.url
    ElMessage.success('大文件上传成功！')
    
    console.log('分片上传成功:', completeResult.data)
    
  } catch (error) {
    console.error('分片上传失败:', error)
    uploadStatus.value = 'error'
    ElMessage.error(`上传失败: ${error.message}`)
  } finally {
    isUploading.value = false
    currentUploadSession.value = null
  }
}

// 计算文件MD5
const calculateMD5 = async (file) => {
  // 简化版MD5计算，实际项目中建议使用crypto-js
  return `md5_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
}

const contentFormRules = {
  projectId: [{ required: true, message: '请选择项目', trigger: 'change' }],
  type: [{ required: true, message: '请选择内容类型', trigger: 'change' }],
  title: [{ required: true, message: '请输入标题', trigger: 'blur' }],
  content: [
    { 
      validator: (rule, value, callback) => {
        if (contentForm.value.type === 'text' && !value) {
          callback(new Error('请输入内容'))
        } else if (['document', 'image', 'video', 'audio'].includes(contentForm.value.type) && 
                   contentForm.value.fileList.length === 0 && !contentForm.value.uploadedFileUrl) {
          callback(new Error('请上传文件'))
        } else if (contentForm.value.type === 'feishu' && !contentForm.value.feishuUrl) {
          callback(new Error('请输入飞书文档链接'))
        } else {
          callback()
        }
      }, 
      trigger: 'blur' 
    }
  ],
  feishuUrl: [
    { 
      validator: (rule, value, callback) => {
        if (contentForm.value.type === 'feishu') {
          if (!value) {
            callback(new Error('请输入飞书文档链接'))
          } else if (!value.includes('feishu.cn') && !value.includes('larksuite.com')) {
            callback(new Error('请输入有效的飞书文档链接'))
          } else {
            callback()
          }
        } else {
          callback()
        }
      }, 
      trigger: 'blur' 
    }
  ]
}

// 获取项目列表
const fetchProjects = async () => {
  try {
    const response = await api.get('/projects')
    projects.value = response.data.projects || []
  } catch (error) {
    console.error('获取项目列表失败:', error)
    ElMessage.error('获取项目列表失败')
  }
}

// 获取内容列表
const fetchContents = async () => {
  loading.value = true
  try {
    const params = selectedProjectId.value ? { projectId: selectedProjectId.value } : {}
    const response = await api.get('/contents', { params })
    contents.value = response.data.contents || []
  } catch (error) {
    console.error('获取内容列表失败:', error)
    ElMessage.error('获取内容列表失败')
  } finally {
    loading.value = false
  }
}

// 显示创建内容对话框
const showCreateContent = () => {
  editingContent.value = null
  contentForm.value = {
    projectId: selectedProjectId.value,
    type: 'text',
    title: '',
    content: '',
    fileList: [],
    feishuUrl: '',
    uploadedFileUrl: ''
  }
  contentDialog.value = true
}

// 处理内容类型变化
const handleTypeChange = (type) => {
  // 清空之前的文件和链接
  contentForm.value.fileList = []
  contentForm.value.feishuUrl = ''
  contentForm.value.uploadedFileUrl = ''
  
  // 如果切换到文本类型，清空content以外的字段
  if (type === 'text') {
    contentForm.value.content = contentForm.value.content || ''
  } else if (type === 'link') {
    // 链接类型保持content字段用于输入URL
    contentForm.value.content = contentForm.value.content || ''
  } else {
    // 其他类型清空content，因为内容将通过文件或链接提供
    contentForm.value.content = ''
  }
}

// 获取上传文件类型限制
const getAcceptTypes = () => {
  const typeMap = {
    document: '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt',
    image: '.jpg,.jpeg,.png,.gif,.bmp,.webp',
    video: '.mp4,.avi,.mov,.wmv,.flv,.webm',
    audio: '.mp3,.wav,.flac,.aac,.ogg'
  }
  return typeMap[contentForm.value.type] || '*'
}

// 获取上传提示文本
const getUploadTip = () => {
  const tipMap = {
    document: '支持 PDF、Word、PPT、Excel、TXT 等文档格式，单个文件不超过 50MB',
    image: '支持 JPG、PNG、GIF 等图片格式，单个文件不超过 10MB',
    video: '支持 MP4、AVI、MOV 等视频格式，单个文件不超过 200MB',
    audio: '支持 MP3、WAV、FLAC 等音频格式，单个文件不超过 50MB'
  }
  return tipMap[contentForm.value.type] || '请选择要上传的文件'
}

// 文件上传前验证
const beforeUpload = (file) => {
  const sizeMap = {
    document: 50 * 1024 * 1024, // 50MB
    image: 10 * 1024 * 1024,    // 10MB
    video: 200 * 1024 * 1024,   // 200MB
    audio: 50 * 1024 * 1024     // 50MB
  }
  
  const maxSize = sizeMap[contentForm.value.type] || 50 * 1024 * 1024
  
  if (file.size > maxSize) {
    ElMessage.error(`文件大小不能超过 ${Math.round(maxSize / 1024 / 1024)}MB`)
    return false
  }
  
  // 检查是否需要分片上传
  if (shouldUseChunkedUpload(file.size)) {
    uploadFileInChunks(file)
    return false // 阻止默认上传
  }
  
  isUploading.value = true
  uploadStatus.value = 'uploading'
  uploadProgress.value = 0
  
  return true
}

// 文件上传成功处理
const handleUploadSuccess = (response, file) => {
  isUploading.value = false
  uploadProgress.value = 100
  
  if (response.success) {
    uploadStatus.value = 'success'
    contentForm.value.uploadedFileUrl = response.data.url
    ElMessage.success('文件上传成功')
  } else {
    uploadStatus.value = 'error'
    ElMessage.error(response.message || '文件上传失败')
  }
}

// 文件上传失败处理
const handleUploadError = (error) => {
  isUploading.value = false
  uploadStatus.value = 'error'
  uploadProgress.value = 0
  console.error('文件上传失败:', error)
  ElMessage.error('文件上传失败，请重试')
}

// 文件上传进度处理
const handleUploadProgress = (event) => {
  if (!shouldUseChunkedUpload(event.total)) {
    uploadProgress.value = Math.round(event.percent || 0)
  }
}

// 文件移除处理
const handleFileRemove = () => {
  contentForm.value.uploadedFileUrl = ''
  uploadProgress.value = 0
  uploadStatus.value = 'ready'
  isUploading.value = false
}

// 保存内容
const saveContent = async () => {
  if (!contentFormRef.value) return
  
  try {
    await contentFormRef.value.validate()
    
    // 如果有文件需要上传，先上传文件
    if (['document', 'image', 'video', 'audio'].includes(contentForm.value.type) && 
        contentForm.value.fileList.length > 0 && !contentForm.value.uploadedFileUrl) {
      
      // 手动触发文件上传
      if (uploadRef.value) {
        await uploadRef.value.submit()
        
        // 等待上传完成
        if (!contentForm.value.uploadedFileUrl) {
          ElMessage.error('请等待文件上传完成')
          return
        }
      }
    }
    
    // 准备提交的数据
    const submitData = {
      projectId: contentForm.value.projectId,
      type: contentForm.value.type,
      title: contentForm.value.title
    }
    
    // 根据内容类型设置content字段
    if (contentForm.value.type === 'text' || contentForm.value.type === 'link') {
      submitData.content = contentForm.value.content
    } else if (contentForm.value.type === 'feishu') {
      submitData.content = contentForm.value.feishuUrl
    } else if (['document', 'image', 'video', 'audio'].includes(contentForm.value.type)) {
      submitData.content = contentForm.value.uploadedFileUrl || ''
      submitData.fileUrl = contentForm.value.uploadedFileUrl
    }
    
    if (editingContent.value) {
      // 更新内容
      const response = await api.put(`/contents/${editingContent.value.id}`, submitData)
      if (response.data.success) {
        ElMessage.success(response.data.message || '内容更新成功')
      }
    } else {
      // 创建内容
      const response = await api.post('/contents', submitData)
      if (response.data.success) {
        ElMessage.success(response.data.message || '内容创建成功')
      }
    }
    
    contentDialog.value = false
    await fetchContents()
  } catch (error) {
    console.error('保存内容失败:', error)
    ElMessage.error(error.response?.data?.error || '保存内容失败')
  }
}

// 内容操作
const handleContentAction = async (action, content) => {
  switch (action) {
    case 'view':
      viewContent(content)
      break
    case 'edit':
      editingContent.value = content
      contentForm.value = {
        projectId: content.projectId,
        type: content.type,
        title: content.title,
        content: content.content
      }
      contentDialog.value = true
      break
    case 'delete':
      try {
        await ElMessageBox.confirm(
          `确定要删除内容 "${content.title}" 吗？此操作不可恢复。`,
          '确认删除',
          {
            confirmButtonText: '确定',
            cancelButtonText: '取消',
            type: 'warning'
          }
        )
        
        const response = await api.delete(`/contents/${content.id}`)
        if (response.data.success) {
          ElMessage.success(response.data.message || '内容删除成功')
          await fetchContents()
        }
      } catch (error) {
        if (error !== 'cancel') {
          console.error('删除内容失败:', error)
          ElMessage.error(error.response?.data?.error || '删除内容失败')
        }
      }
      break
  }
}

// 查看内容详情
const viewContent = async (content) => {
  try {
    // 记录查看次数
    await api.post(`/contents/${content.id}/view`)
    
    // 获取完整内容信息
    const response = await api.get(`/contents/${content.id}`)
    viewingContent.value = response.data.data
    viewDialog.value = true
  } catch (error) {
    console.error('获取内容详情失败:', error)
    ElMessage.error('获取内容详情失败')
  }
}

// 点赞内容
const likeContent = async (content) => {
  try {
    const response = await api.post(`/contents/${content.id}/like`)
    if (response.data.success) {
      content.likes = response.data.likes
      ElMessage.success(response.data.message || '点赞成功')
    }
  } catch (error) {
    console.error('点赞失败:', error)
    ElMessage.error('点赞失败')
  }
}

// 工具函数
const getContentTypeName = (type) => {
  const typeMap = {
    text: '文本',
    video: '视频',
    document: '文档',
    link: '链接'
  }
  return typeMap[type] || '未知'
}

const getContentTypeColor = (type) => {
  const colorMap = {
    text: 'primary',
    video: 'success',
    document: 'warning',
    link: 'info'
  }
  return colorMap[type] || 'info'
}

const getContentPreview = (content) => {
  return content.length > 100 ? content.substring(0, 100) + '...' : content
}

const formatDate = (dateString) => {
  return new Date(dateString).toLocaleDateString('zh-CN')
}

// 组件挂载时获取数据
onMounted(async () => {
  await fetchProjects()
  await fetchContents()
})
</script>

<style scoped>
.form-tip {
  font-size: 12px;
  color: #909399;
  margin-top: 5px;
  line-height: 1.4;
}

.el-upload {
  width: 100%;
}

.el-upload__tip {
  font-size: 12px;
  color: #606266;
  margin-top: 7px;
}

.el-icon--upload {
  font-size: 67px;
  color: #C0C4CC;
  margin: 40px 0 16px;
  line-height: 50px;
}

.el-upload__text {
  color: #606266;
  font-size: 14px;
  text-align: center;
}

.el-upload__text em {
  color: #409EFF;
  font-style: normal;
}

:deep(.el-upload-dragger) {
  width: 100%;
  height: 180px;
  background-color: #fafafa;
  border: 1px dashed #d9d9d9;
  border-radius: 6px;
  box-sizing: border-box;
  text-align: center;
  cursor: pointer;
  position: relative;
  overflow: hidden;
  transition: border-color 0.2s cubic-bezier(0.645, 0.045, 0.355, 1);
}

:deep(.el-upload-dragger:hover) {
  border-color: #409EFF;
}

:deep(.el-upload-dragger.is-dragover) {
  background-color: rgba(64, 158, 255, 0.06);
  border: 2px dashed #409EFF;
}
.content-page {
  padding: 20px;
  max-width: 1200px;
  margin: 0 auto;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  padding-bottom: 16px;
  border-bottom: 1px solid #ebeef5;
}

.header-left h2 {
  margin: 0 0 4px 0;
  color: #303133;
}

.header-left p {
  margin: 0;
  color: #909399;
  font-size: 14px;
}

.project-selector {
  margin-bottom: 20px;
}

.content-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
  gap: 20px;
}

.content-card {
  background: white;
  border-radius: 8px;
  border: 1px solid #ebeef5;
  overflow: hidden;
  transition: all 0.3s ease;
}

.content-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  transform: translateY(-2px);
}

.content-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: #f8f9fa;
  border-bottom: 1px solid #ebeef5;
}

.content-body {
  padding: 16px;
  cursor: pointer;
}

.content-body h4 {
  margin: 0 0 8px 0;
  color: #303133;
  font-size: 16px;
  line-height: 1.4;
}

.content-preview {
  margin: 0 0 12px 0;
  color: #606266;
  font-size: 14px;
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.content-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  font-size: 12px;
  color: #909399;
}

.content-stats {
  display: flex;
  gap: 16px;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #909399;
}

.empty-state {
  text-align: center;
  padding: 60px 20px;
}

.content-detail {
  max-height: 600px;
  overflow-y: auto;
}

.detail-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  padding-bottom: 12px;
  border-bottom: 1px solid #ebeef5;
}

.detail-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 14px;
  color: #606266;
}

.detail-stats {
  display: flex;
  align-items: center;
  gap: 16px;
}

.detail-content {
  line-height: 1.6;
  color: #303133;
}

.detail-content pre {
  white-space: pre-wrap;
  word-wrap: break-word;
  font-family: inherit;
  margin: 0;
}

@media (max-width: 768px) {
  .content-page {
    padding: 16px;
  }
  
  .page-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 16px;
  }
  
  .content-grid {
    grid-template-columns: 1fr;
  }
}
</style>