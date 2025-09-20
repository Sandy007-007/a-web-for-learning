import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

// 路由组件
const Layout = () => import('@/components/Layout.vue')
const AuthPage = () => import('@/views/AuthPage.vue')
const DashboardPage = () => import('@/views/DashboardPage.vue')
const ContentPage = () => import('@/views/ContentPage.vue')
const TaskPage = () => import('@/views/TaskPage.vue')
const ProjectDetailPage = () => import('@/views/ProjectDetailPage.vue')
const GrowthMapPage = () => import('@/views/GrowthMapPage.vue')
const ContentViewerPage = () => import('@/views/ContentViewerPage.vue')
const TaskSubmitPage = () => import('@/views/TaskSubmitPage.vue')
const AdminDashboardPage = () => import('@/views/AdminDashboardPage.vue')
const SuperAdminDashboardPage = () => import('@/views/SuperAdminDashboardPage.vue')
const ProjectCreatePage = () => import('@/views/ProjectCreatePage.vue')

const routes = [
  {
    path: '/',
    redirect: '/dashboard'
  },
  {
    path: '/auth',
    name: 'Auth',
    component: AuthPage,
    meta: { requiresGuest: true }
  },
  {
    path: '/',
    component: Layout,
    meta: { requiresAuth: true },
    children: [
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: DashboardPage
      },
      {
        path: 'content',
        name: 'Content',
        component: ContentPage
      },
      {
        path: 'tasks',
        name: 'Tasks',
        component: TaskPage
      },
      {
          path: 'growth',
          name: 'Growth',
          component: GrowthMapPage
        },
      {
        path: 'projects/create',
        name: 'ProjectCreate',
        component: ProjectCreatePage,
        meta: { requiresAdmin: true }
      },
      {
        path: 'project/:id',
        name: 'ProjectDetail',
        component: ProjectDetailPage
      },
      {
        path: 'content/:id',
        name: 'ContentViewer',
        component: ContentViewerPage
      },
       {
         path: 'task/:id',
         name: 'TaskSubmit',
         component: TaskSubmitPage
       },
       {
         path: 'admin',
         name: 'AdminDashboard',
         component: AdminDashboardPage,
         meta: { requiresAdmin: true }
       },
       {
         path: 'super-admin',
         name: 'SuperAdminDashboard',
         component: SuperAdminDashboardPage,
         meta: { requiresSuperAdmin: true }
       }
     ]
   }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

// 路由守卫
router.beforeEach(async (to, from, next) => {
  const authStore = useAuthStore()
  
  // 如果有token但用户信息为空，尝试验证token
  if (authStore.token && !authStore.user) {
    const isValid = await authStore.validateToken()
    if (!isValid) {
      // Token无效，清除认证信息
      authStore.clearAuth()
    }
  }
  
  // 检查是否需要登录
  if (to.meta.requiresAuth && !authStore.isAuthenticated) {
    next('/auth')
    return
  }
  
  // 检查是否需要游客状态（已登录用户不能访问登录页）
  if (to.meta.requiresGuest && authStore.isAuthenticated) {
    next('/dashboard')
    return
  }
  
  // 检查管理员权限
  if (to.meta.requiresAdmin && !authStore.isAdmin) {
    next('/dashboard')
    return
  }
  
  // 检查超级管理员权限
  if (to.meta.requiresSuperAdmin && !authStore.isSuperAdmin) {
    next('/dashboard')
    return
  }
  
  // 检查角色权限（保留原有逻辑）
  if (to.meta.requiresRole && authStore.isAuthenticated) {
    const userRole = authStore.user?.role
    if (!to.meta.requiresRole.includes(userRole)) {
      next('/dashboard')
      return
    }
  }
  
  next()
})

export default router