<template>
  <div class="project-create-page">
    <div class="page-header">
      <h1>创建新项目</h1>
      <button @click="$router.go(-1)" class="back-btn">
        <i class="fas fa-arrow-left"></i>
        返回
      </button>
    </div>

    <div class="create-form-container">
      <form @submit.prevent="createProject" class="project-form">
        <div class="form-group">
          <label for="name">项目名称 *</label>
          <input
            id="name"
            v-model="form.name"
            type="text"
            required
            placeholder="请输入项目名称"
            maxlength="50"
          />
          <span class="char-count">{{ form.name.length }}/50</span>
        </div>

        <div class="form-group">
          <label for="description">项目描述 *</label>
          <textarea
            id="description"
            v-model="form.description"
            required
            placeholder="请输入项目描述"
            rows="4"
            maxlength="200"
          ></textarea>
          <span class="char-count">{{ form.description.length }}/200</span>
        </div>

        <div class="form-group">
          <label for="category">项目类别</label>
          <select id="category" v-model="form.category">
            <option value="">请选择类别</option>
            <option value="web-development">Web开发</option>
            <option value="mobile-development">移动开发</option>
            <option value="data-science">数据科学</option>
            <option value="ai-ml">人工智能/机器学习</option>
            <option value="design">设计</option>
            <option value="other">其他</option>
          </select>
        </div>

        <div class="form-group">
          <label for="difficulty">难度等级</label>
          <select id="difficulty" v-model="form.difficulty">
            <option value="beginner">初级</option>
            <option value="intermediate">中级</option>
            <option value="advanced">高级</option>
          </select>
        </div>

        <div class="form-group">
          <label for="duration">预计时长（小时）</label>
          <input
            id="duration"
            v-model.number="form.duration"
            type="number"
            min="1"
            max="1000"
            placeholder="请输入预计时长"
          />
        </div>

        <div class="form-actions">
          <button type="button" @click="$router.go(-1)" class="cancel-btn">
            取消
          </button>
          <button type="submit" class="submit-btn" :disabled="loading">
            <i v-if="loading" class="fas fa-spinner fa-spin"></i>
            {{ loading ? '创建中...' : '创建项目' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<script>
import { ref, reactive } from 'vue'
import { useRouter } from 'vue-router'
import api from '@/utils/api'

export default {
  name: 'ProjectCreatePage',
  setup() {
    const router = useRouter()
    const loading = ref(false)
    
    const form = reactive({
      name: '',
      description: '',
      category: '',
      difficulty: 'beginner',
      duration: null
    })

    const createProject = async () => {
      if (loading.value) return
      
      try {
        loading.value = true
        
        const projectData = {
          name: form.name.trim(),
          description: form.description.trim(),
          category: form.category || null,
          difficulty: form.difficulty,
          duration: form.duration || null
        }
        
        const response = await api.post('/projects', projectData)
        
        if (response.data.success) {
          // 创建成功，跳转到项目详情页
          router.push(`/project/${response.data.project.id}`)
        } else {
          alert('创建项目失败：' + (response.data.message || '未知错误'))
        }
      } catch (error) {
        console.error('创建项目失败:', error)
        alert('创建项目失败：' + (error.response?.data?.message || '网络错误'))
      } finally {
        loading.value = false
      }
    }

    return {
      form,
      loading,
      createProject
    }
  }
}
</script>

<style scoped>
.project-create-page {
  max-width: 800px;
  margin: 0 auto;
  padding: 20px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 30px;
  padding-bottom: 20px;
  border-bottom: 1px solid #e0e0e0;
}

.page-header h1 {
  margin: 0;
  color: #333;
  font-size: 28px;
}

.back-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  background: #f5f5f5;
  border: 1px solid #ddd;
  border-radius: 6px;
  color: #666;
  cursor: pointer;
  transition: all 0.2s;
}

.back-btn:hover {
  background: #e9e9e9;
  color: #333;
}

.create-form-container {
  background: white;
  border-radius: 8px;
  padding: 30px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
}

.project-form {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-group {
  position: relative;
}

.form-group label {
  display: block;
  margin-bottom: 8px;
  font-weight: 500;
  color: #333;
}

.form-group input,
.form-group textarea,
.form-group select {
  width: 100%;
  padding: 12px;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 14px;
  transition: border-color 0.2s;
}

.form-group input:focus,
.form-group textarea:focus,
.form-group select:focus {
  outline: none;
  border-color: #007bff;
  box-shadow: 0 0 0 2px rgba(0, 123, 255, 0.25);
}

.char-count {
  position: absolute;
  right: 8px;
  bottom: 8px;
  font-size: 12px;
  color: #999;
  background: white;
  padding: 2px 4px;
}

.form-actions {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
  margin-top: 30px;
  padding-top: 20px;
  border-top: 1px solid #e0e0e0;
}

.cancel-btn,
.submit-btn {
  padding: 12px 24px;
  border-radius: 6px;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  gap: 8px;
}

.cancel-btn {
  background: #f8f9fa;
  border: 1px solid #ddd;
  color: #666;
}

.cancel-btn:hover {
  background: #e9ecef;
  color: #333;
}

.submit-btn {
  background: #007bff;
  border: 1px solid #007bff;
  color: white;
}

.submit-btn:hover:not(:disabled) {
  background: #0056b3;
  border-color: #0056b3;
}

.submit-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

@media (max-width: 768px) {
  .project-create-page {
    padding: 10px;
  }
  
  .create-form-container {
    padding: 20px;
  }
  
  .page-header {
    flex-direction: column;
    gap: 15px;
    align-items: flex-start;
  }
  
  .form-actions {
    flex-direction: column;
  }
}
</style>