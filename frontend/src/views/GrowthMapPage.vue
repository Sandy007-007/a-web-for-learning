<template>
  <div class="growth-map-container">
    <div class="map-header">
      <h2>成长地图</h2>
      <p>追踪你的学习进度和成就</p>
    </div>

    <!-- 进度概览 -->
    <div class="progress-overview">
      <el-row :gutter="20">
        <el-col :span="6">
          <el-card class="progress-card">
            <div class="progress-item">
              <div class="progress-icon completed">
                <el-icon><Trophy /></el-icon>
              </div>
              <div class="progress-info">
                <h3>{{ completedTasks }}</h3>
                <p>已完成任务</p>
              </div>
            </div>
          </el-card>
        </el-col>
        <el-col :span="6">
          <el-card class="progress-card">
            <div class="progress-item">
              <div class="progress-icon in-progress">
                <el-icon><Clock /></el-icon>
              </div>
              <div class="progress-info">
                <h3>{{ inProgressTasks }}</h3>
                <p>进行中任务</p>
              </div>
            </div>
          </el-card>
        </el-col>
        <el-col :span="6">
          <el-card class="progress-card">
            <div class="progress-item">
              <div class="progress-icon learning">
                <el-icon><Reading /></el-icon>
              </div>
              <div class="progress-info">
                <h3>{{ studiedContents }}</h3>
                <p>已学习内容</p>
              </div>
            </div>
          </el-card>
        </el-col>
        <el-col :span="6">
          <el-card class="progress-card">
            <div class="progress-item">
              <div class="progress-icon score">
                <el-icon><Star /></el-icon>
              </div>
              <div class="progress-info">
                <h3>{{ averageScore }}%</h3>
                <p>平均得分</p>
              </div>
            </div>
          </el-card>
        </el-col>
      </el-row>
    </div>

    <!-- 学习路径 -->
    <div class="learning-path">
      <h3>学习路径</h3>
      <div class="path-container">
        <div class="path-line"></div>
        <div 
          v-for="(milestone, index) in milestones" 
          :key="milestone.id"
          class="milestone"
          :class="milestone.status"
          :style="{ left: `${(index / (milestones.length - 1)) * 100}%` }"
        >
          <div class="milestone-icon">
            <el-icon v-if="milestone.status === 'completed'"><Check /></el-icon>
            <el-icon v-else-if="milestone.status === 'current'"><ArrowRight /></el-icon>
            <el-icon v-else><Lock /></el-icon>
          </div>
          <div class="milestone-info">
            <h4>{{ milestone.title }}</h4>
            <p>{{ milestone.description }}</p>
            <div class="milestone-progress">
              <el-progress 
                :percentage="milestone.progress" 
                :status="milestone.status === 'completed' ? 'success' : ''"
                :show-text="false"
              />
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 成就徽章 -->
    <div class="achievements">
      <h3>成就徽章</h3>
      <div class="badges-grid">
        <div 
          v-for="badge in badges" 
          :key="badge.id"
          class="badge"
          :class="{ earned: badge.earned }"
        >
          <div class="badge-icon">
            <el-icon><Medal /></el-icon>
          </div>
          <div class="badge-info">
            <h4>{{ badge.name }}</h4>
            <p>{{ badge.description }}</p>
            <div v-if="badge.earned" class="earned-date">
              获得时间: {{ formatDate(badge.earnedDate) }}
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 学习统计 -->
    <div class="learning-stats">
      <h3>学习统计</h3>
      <el-row :gutter="20">
        <el-col :span="12">
          <el-card>
            <div class="chart-container">
              <h4>每日学习时长</h4>
              <div ref="dailyChart" class="chart"></div>
            </div>
          </el-card>
        </el-col>
        <el-col :span="12">
          <el-card>
            <div class="chart-container">
              <h4>知识点掌握情况</h4>
              <div ref="skillChart" class="chart"></div>
            </div>
          </el-card>
        </el-col>
      </el-row>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { 
  Trophy, Clock, Reading, Star, Check, ArrowRight, Lock, Medal 
} from '@element-plus/icons-vue'
import * as echarts from 'echarts'
import api from '@/utils/api'

// 响应式数据
const completedTasks = ref(0)
const inProgressTasks = ref(0)
const studiedContents = ref(0)
const averageScore = ref(0)

// 学习里程碑
const milestones = ref([
  {
    id: 1,
    title: '基础入门',
    description: '完成基础知识学习',
    status: 'completed',
    progress: 100
  },
  {
    id: 2,
    title: '进阶学习',
    description: '掌握核心技能',
    status: 'current',
    progress: 65
  },
  {
    id: 3,
    title: '实战项目',
    description: '完成实际项目',
    status: 'locked',
    progress: 0
  },
  {
    id: 4,
    title: '专家认证',
    description: '获得专业认证',
    status: 'locked',
    progress: 0
  }
])

// 成就徽章
const badges = ref([
  {
    id: 1,
    name: '初学者',
    description: '完成第一个任务',
    earned: true,
    earnedDate: new Date('2024-01-15')
  },
  {
    id: 2,
    name: '勤奋学习者',
    description: '连续学习7天',
    earned: true,
    earnedDate: new Date('2024-01-22')
  },
  {
    id: 3,
    name: '完美主义者',
    description: '获得满分成绩',
    earned: false,
    earnedDate: null
  },
  {
    id: 4,
    name: '团队合作者',
    description: '参与团队项目',
    earned: false,
    earnedDate: null
  }
])

const dailyChart = ref(null)
const skillChart = ref(null)
const weeklyStudyData = ref([2.5, 3.2, 1.8, 4.1, 2.9, 3.5, 2.2])
const skillData = ref([
  { name: '已掌握', value: 35 },
  { name: '学习中', value: 25 },
  { name: '待学习', value: 15 }
])

// 方法
const loadGrowthData = async () => {
  try {
    const response = await api.get('/growth/stats')
    const stats = response.data.stats
    
    completedTasks.value = stats.completedTasks
    inProgressTasks.value = stats.inProgressTasks
    studiedContents.value = stats.studiedContents
    averageScore.value = stats.averageScore
    
    // 更新里程碑和徽章数据
    milestones.value = stats.milestones
    badges.value = stats.badges
    
    // 更新图表数据
    weeklyStudyData.value = stats.weeklyStudyTime
    skillData.value = stats.skillDistribution
  } catch (error) {
    console.error('加载成长数据失败:', error)
  }
}

const formatDate = (date) => {
  return date ? date.toLocaleDateString('zh-CN') : ''
}

const initCharts = () => {
  // 每日学习时长图表
  if (dailyChart.value) {
    const dailyChartInstance = echarts.init(dailyChart.value)
    const dailyOption = {
      tooltip: {
        trigger: 'axis'
      },
      xAxis: {
        type: 'category',
        data: ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
      },
      yAxis: {
        type: 'value',
        name: '小时'
      },
      series: [{
        data: weeklyStudyData.value,
        type: 'line',
        smooth: true,
        itemStyle: {
          color: '#409EFF'
        }
      }]
    }
    dailyChartInstance.setOption(dailyOption)
  }

  // 知识点掌握情况图表
  if (skillChart.value) {
    const skillChartInstance = echarts.init(skillChart.value)
    const skillOption = {
      tooltip: {
        trigger: 'item'
      },
      series: [{
        type: 'pie',
        radius: '60%',
        data: skillData.value,
        emphasis: {
          itemStyle: {
            shadowBlur: 10,
            shadowOffsetX: 0,
            shadowColor: 'rgba(0, 0, 0, 0.5)'
          }
        }
      }]
    }
    skillChartInstance.setOption(skillOption)
  }
}

onMounted(() => {
  loadGrowthData()
  setTimeout(() => {
    initCharts()
  }, 100)
})
</script>

<style scoped>
.growth-map-container {
  padding: 20px;
}

.map-header {
  text-align: center;
  margin-bottom: 30px;
}

.map-header h2 {
  color: #303133;
  margin-bottom: 10px;
}

.map-header p {
  color: #909399;
  font-size: 14px;
}

.progress-overview {
  margin-bottom: 40px;
}

.progress-card {
  border: none;
  box-shadow: 0 2px 12px 0 rgba(0, 0, 0, 0.1);
}

.progress-item {
  display: flex;
  align-items: center;
  gap: 15px;
}

.progress-icon {
  width: 50px;
  height: 50px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  color: white;
}

.progress-icon.completed {
  background: linear-gradient(135deg, #67C23A, #85CE61);
}

.progress-icon.in-progress {
  background: linear-gradient(135deg, #E6A23C, #F0A020);
}

.progress-icon.learning {
  background: linear-gradient(135deg, #409EFF, #66B1FF);
}

.progress-icon.score {
  background: linear-gradient(135deg, #F56C6C, #F78989);
}

.progress-info h3 {
  margin: 0;
  font-size: 24px;
  font-weight: bold;
  color: #303133;
}

.progress-info p {
  margin: 5px 0 0 0;
  color: #909399;
  font-size: 14px;
}

.learning-path {
  margin-bottom: 40px;
}

.learning-path h3 {
  color: #303133;
  margin-bottom: 20px;
}

.path-container {
  position: relative;
  height: 200px;
  margin: 20px 0;
}

.path-line {
  position: absolute;
  top: 50%;
  left: 0;
  right: 0;
  height: 2px;
  background: #DCDFE6;
  transform: translateY(-50%);
}

.milestone {
  position: absolute;
  top: 50%;
  transform: translate(-50%, -50%);
  text-align: center;
}

.milestone-icon {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 10px;
  font-size: 20px;
  color: white;
}

.milestone.completed .milestone-icon {
  background: #67C23A;
}

.milestone.current .milestone-icon {
  background: #409EFF;
}

.milestone.locked .milestone-icon {
  background: #C0C4CC;
}

.milestone-info {
  background: white;
  padding: 15px;
  border-radius: 8px;
  box-shadow: 0 2px 12px 0 rgba(0, 0, 0, 0.1);
  min-width: 150px;
}

.milestone-info h4 {
  margin: 0 0 5px 0;
  color: #303133;
  font-size: 14px;
}

.milestone-info p {
  margin: 0 0 10px 0;
  color: #909399;
  font-size: 12px;
}

.milestone-progress {
  width: 100%;
}

.achievements {
  margin-bottom: 40px;
}

.achievements h3 {
  color: #303133;
  margin-bottom: 20px;
}

.badges-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 20px;
}

.badge {
  display: flex;
  align-items: center;
  gap: 15px;
  padding: 20px;
  border-radius: 8px;
  background: #F5F7FA;
  transition: all 0.3s;
}

.badge.earned {
  background: linear-gradient(135deg, #FFF7E6, #FFF2CC);
  border: 1px solid #E6A23C;
}

.badge-icon {
  width: 50px;
  height: 50px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  background: #C0C4CC;
  color: white;
}

.badge.earned .badge-icon {
  background: linear-gradient(135deg, #E6A23C, #F0A020);
}

.badge-info h4 {
  margin: 0 0 5px 0;
  color: #303133;
}

.badge-info p {
  margin: 0 0 5px 0;
  color: #909399;
  font-size: 14px;
}

.earned-date {
  font-size: 12px;
  color: #67C23A;
}

.learning-stats h3 {
  color: #303133;
  margin-bottom: 20px;
}

.chart-container h4 {
  text-align: center;
  color: #303133;
  margin-bottom: 20px;
}

.chart {
  width: 100%;
  height: 300px;
}
</style>