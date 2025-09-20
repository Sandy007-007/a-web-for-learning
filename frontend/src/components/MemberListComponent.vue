<template>
  <div class="member-list-container">
    <div class="list-header">
      <h3>项目成员</h3>
      <div class="header-actions">
        <el-input
          v-model="searchKeyword"
          placeholder="搜索成员..."
          prefix-icon="Search"
          size="small"
          style="width: 200px;"
          clearable
        />
        <el-select
          v-model="filterRole"
          placeholder="成员角色"
          size="small"
          style="width: 120px;"
          clearable
        >
          <el-option label="管理员" value="admin" />
          <el-option label="学员" value="learner" />
        </el-select>
      </div>
    </div>
    
    <div v-if="loading" class="loading-container">
      <el-skeleton :rows="4" animated />
    </div>
    
    <div v-else-if="filteredMembers.length === 0" class="empty-state">
      <el-empty :description="searchKeyword || filterRole ? '没有找到匹配的成员' : '暂无项目成员'">
        <template #image>
          <el-icon size="60" color="#ccc"><User /></el-icon>
        </template>
      </el-empty>
    </div>
    
    <div v-else class="member-grid">
      <div 
        v-for="member in filteredMembers" 
        :key="member.id" 
        class="member-card"
      >
        <!-- 成员头像 -->
        <div class="member-avatar">
          <el-avatar :size="60" :src="member.avatar">
            <el-icon><User /></el-icon>
          </el-avatar>
          
          <!-- 在线状态指示器 -->
          <div 
            v-if="member.is_online" 
            class="online-indicator"
            title="在线"
          ></div>
        </div>
        
        <!-- 成员信息 -->
        <div class="member-info">
          <h4 class="member-name">{{ member.name || member.email }}</h4>
          <p class="member-email">{{ member.email }}</p>
          
          <div class="member-meta">
            <el-tag 
              :type="member.role === 'admin' ? 'success' : 'info'" 
              size="small"
            >
              {{ member.role === 'admin' ? '管理员' : '学员' }}
            </el-tag>
            
            <span class="join-date">
              加入于 {{ formatDate(member.joined_at) }}
            </span>
          </div>
          
          <!-- 学习统计（仅学员显示） -->
          <div v-if="member.role === 'learner'" class="member-stats">
            <div class="stat-item">
              <span class="stat-label">完成任务</span>
              <span class="stat-value">{{ member.completed_tasks || 0 }}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">学习进度</span>
              <span class="stat-value">{{ member.progress || 0 }}%</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">平均分数</span>
              <span class="stat-value">{{ member.average_score || 0 }}</span>
            </div>
          </div>
          
          <!-- 最近活动 -->
          <div v-if="member.last_activity" class="last-activity">
            <el-icon><Clock /></el-icon>
            <span>最近活动: {{ formatDate(member.last_activity) }}</span>
          </div>
        </div>
        
        <!-- 操作按钮 -->
        <div class="member-actions">
          <el-dropdown @command="(command) => handleMemberAction(command, member)">
            <el-button size="small" circle>
              <el-icon><More /></el-icon>
            </el-button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="view-profile">
                  <el-icon><User /></el-icon>
                  查看资料
                </el-dropdown-item>
                
                <el-dropdown-item command="view-progress">
                  <el-icon><TrendCharts /></el-icon>
                  学习进度
                </el-dropdown-item>
                
                <el-dropdown-item 
                  v-if="member.role === 'learner'" 
                  command="change-role" 
                  divided
                >
                  <el-icon><Promotion /></el-icon>
                  提升为管理员
                </el-dropdown-item>
                
                <el-dropdown-item 
                  v-if="member.role === 'admin'" 
                  command="change-role" 
                  divided
                >
                  <el-icon><SemiSelect /></el-icon>
                  降为学员
                </el-dropdown-item>
                
                <el-dropdown-item command="remove" divided>
                  <el-icon><Delete /></el-icon>
                  移除成员
                </el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </div>
    </div>
    
    <!-- 成员统计概览 -->
    <div class="member-summary">
      <div class="summary-card">
        <div class="summary-icon admin">
          <el-icon><UserFilled /></el-icon>
        </div>
        <div class="summary-content">
          <h4>{{ adminCount }}</h4>
          <p>管理员</p>
        </div>
      </div>
      
      <div class="summary-card">
        <div class="summary-icon learner">
          <el-icon><User /></el-icon>
        </div>
        <div class="summary-content">
          <h4>{{ learnerCount }}</h4>
          <p>学员</p>
        </div>
      </div>
      
      <div class="summary-card">
        <div class="summary-icon active">
          <el-icon><Connection /></el-icon>
        </div>
        <div class="summary-content">
          <h4>{{ activeCount }}</h4>
          <p>活跃成员</p>
        </div>
      </div>
      
      <div class="summary-card">
        <div class="summary-icon progress">
          <el-icon><TrendCharts /></el-icon>
        </div>
        <div class="summary-content">
          <h4>{{ averageProgress }}%</h4>
          <p>平均进度</p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import api from '@/utils/api'

const props = defineProps({
  projectId: {
    type: [String, Number],
    required: true
  }
})

const emit = defineEmits(['refresh'])

// 响应式数据
const loading = ref(true)
const members = ref([])
const searchKeyword = ref('')
const filterRole = ref('')

// 计算属性 - 过滤后的成员
const filteredMembers = computed(() => {
  let result = members.value
  
  // 按关键词搜索
  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase()
    result = result.filter(member => 
      (member.name && member.name.toLowerCase().includes(keyword)) ||
      member.email.toLowerCase().includes(keyword)
    )
  }
  
  // 按角色过滤
  if (filterRole.value) {
    result = result.filter(member => member.role === filterRole.value)
  }
  
  return result
})

// 统计数据
const adminCount = computed(() => {
  return members.value.filter(member => member.role === 'admin').length
})

const learnerCount = computed(() => {
  return members.value.filter(member => member.role === 'learner').length
})

const activeCount = computed(() => {
  // 定义活跃成员：最近7天有活动
  const sevenDaysAgo = new Date()
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
  
  return members.value.filter(member => {
    if (!member.last_activity) return false
    return new Date(member.last_activity) > sevenDaysAgo
  }).length
})

const averageProgress = computed(() => {
  const learners = members.value.filter(member => member.role === 'learner')
  if (learners.length === 0) return 0
  
  const totalProgress = learners.reduce((sum, member) => sum + (member.progress || 0), 0)
  return Math.round(totalProgress / learners.length)
})

// 获取成员列表
const fetchMembers = async () => {
  try {
    loading.value = true
    const response = await api.get(`/projects/${props.projectId}/members`)
    members.value = response.data.members || []
  } catch (error) {
    console.error('获取成员列表失败:', error)
    ElMessage.error('获取成员列表失败')
  } finally {
    loading.value = false
  }
}

// 处理成员操作
const handleMemberAction = async (command, member) => {
  switch (command) {
    case 'view-profile':
      ElMessage.info('查看资料功能开发中...')
      break
      
    case 'view-progress':
      ElMessage.info('学习进度功能开发中...')
      break
      
    case 'change-role':
      await changeRole(member)
      break
      
    case 'remove':
      await removeMember(member)
      break
  }
}

// 更改成员角色
const changeRole = async (member) => {
  const newRole = member.role === 'admin' ? 'learner' : 'admin'
  const actionText = newRole === 'admin' ? '提升为管理员' : '降为学员'
  
  try {
    await ElMessageBox.confirm(
      `确定要将 ${member.email} ${actionText}吗？`,
      '确认操作',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )
    
    await api.put(`/projects/${props.projectId}/members/${member.id}/role`, {
      role: newRole
    })
    
    ElMessage.success(`已成功${actionText}`)
    fetchMembers()
    emit('refresh')
  } catch (error) {
    if (error !== 'cancel') {
      console.error('更改角色失败:', error)
      ElMessage.error('更改角色失败')
    }
  }
}

// 移除成员
const removeMember = async (member) => {
  try {
    await ElMessageBox.confirm(
      `确定要将 ${member.email} 从项目中移除吗？`,
      '确认移除',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )
    
    await api.delete(`/projects/${props.projectId}/members/${member.id}`)
    
    ElMessage.success('成员移除成功')
    fetchMembers()
    emit('refresh')
  } catch (error) {
    if (error !== 'cancel') {
      console.error('移除成员失败:', error)
      ElMessage.error('移除成员失败')
    }
  }
}

// 格式化日期
const formatDate = (dateString) => {
  if (!dateString) return '未知时间'
  return new Date(dateString).toLocaleDateString('zh-CN')
}

// 监听项目ID变化
watch(() => props.projectId, () => {
  if (props.projectId) {
    fetchMembers()
  }
}, { immediate: true })

// 组件挂载时获取数据
onMounted(() => {
  fetchMembers()
})
</script>

<style scoped>
.member-list-container {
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

.member-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 20px;
  margin-bottom: 40px;
}

.member-card {
  background: white;
  border: 1px solid #e4e7ed;
  border-radius: 8px;
  padding: 20px;
  transition: all 0.2s;
  position: relative;
}

.member-card:hover {
  border-color: #409eff;
  box-shadow: 0 4px 12px rgba(64, 158, 255, 0.15);
  transform: translateY(-2px);
}

.member-avatar {
  position: relative;
  display: flex;
  justify-content: center;
  margin-bottom: 16px;
}

.online-indicator {
  position: absolute;
  bottom: 4px;
  right: 4px;
  width: 12px;
  height: 12px;
  background-color: #67c23a;
  border: 2px solid white;
  border-radius: 50%;
}

.member-info {
  text-align: center;
}

.member-name {
  margin: 0 0 4px 0;
  font-size: 16px;
  color: #303133;
}

.member-email {
  margin: 0 0 12px 0;
  color: #909399;
  font-size: 14px;
}

.member-meta {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.join-date {
  font-size: 12px;
  color: #c0c4cc;
}

.member-stats {
  display: flex;
  justify-content: space-around;
  margin-bottom: 16px;
  padding: 12px;
  background-color: #f5f7fa;
  border-radius: 6px;
}

.stat-item {
  text-align: center;
}

.stat-label {
  display: block;
  font-size: 12px;
  color: #909399;
  margin-bottom: 4px;
}

.stat-value {
  display: block;
  font-size: 16px;
  font-weight: 600;
  color: #303133;
}

.last-activity {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-size: 12px;
  color: #909399;
  margin-bottom: 12px;
}

.member-actions {
  position: absolute;
  top: 12px;
  right: 12px;
}

.member-summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 20px;
}

.summary-card {
  background: white;
  border-radius: 8px;
  padding: 20px;
  display: flex;
  align-items: center;
  gap: 16px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.summary-icon {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  color: white;
}

.summary-icon.admin {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.summary-icon.learner {
  background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
}

.summary-icon.active {
  background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%);
}

.summary-icon.progress {
  background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
}

.summary-content h4 {
  margin: 0 0 4px 0;
  font-size: 24px;
  font-weight: 600;
  color: #303133;
}

.summary-content p {
  margin: 0;
  color: #909399;
  font-size: 14px;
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
  
  .member-grid {
    grid-template-columns: 1fr;
  }
  
  .member-summary {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>