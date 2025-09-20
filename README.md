# 企业学习平台核心系统

一个功能完整的企业学习平台，支持用户管理、项目创建、内容学习和任务评估的完整闭环。

## 项目结构

```
学习平台/
├── frontend/          # Vue.js 3 前端项目
├── backend/           # Flask 后端API
├── docs/             # 项目文档
└── README.md         # 项目说明
```

## 技术栈

### 前端
- Vue.js 3
- Element Plus UI库
- Vite 构建工具

### 后端
- Python Flask
- SQLAlchemy ORM
- SQLite 数据库
- JWT 认证

## 核心功能

### 用户与角色系统
- 用户注册与登录
- 三种角色：学员(Learner)、管理员(Admin)、超级管理员(Super Admin)
- 角色权限管理

### 项目管理
- 项目创建与管理
- 成员分配与管理
- 项目权限控制

### 学习内容系统
- 视频链接管理
- PDF/Markdown文档上传
- 内容分类与展示

### 任务与评估系统
- 任务创建与分配
- 学员作业提交
- 管理员评分与反馈

### 成长地图
- 学习路径可视化
- 进度跟踪
- 成就展示

## 快速开始

### 环境要求
- Node.js 16+
- Python 3.8+
- Git

### 安装与运行

1. 克隆项目
```bash
git clone <repository-url>
cd 学习平台
```

2. 启动后端
```bash
cd backend
pip install -r requirements.txt
python app.py
```

3. 启动前端
```bash
cd frontend
npm install
npm run dev
```

## 开发指南

详细的开发文档请查看 `docs/` 目录。

## 许可证

MIT License