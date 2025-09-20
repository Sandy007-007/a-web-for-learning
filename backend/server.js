const express = require('express');
const cors = require('cors');
const app = express();
const PORT = 5000;

// 中间件
app.use(cors());
app.use(express.json());

// 模拟用户数据
let users = [
  { id: 1, username: 'admin', email: 'admin@example.com', password: 'admin123', role: 'admin' },
  { id: 2, username: 'user1', email: 'user1@example.com', password: 'user123', role: 'user' }
];

let projects = [
  { id: 1, name: 'JavaScript基础', description: '学习JavaScript基础知识', createdBy: 1, members: [1, 2] },
  { id: 2, name: 'Vue.js进阶', description: 'Vue.js框架深入学习', createdBy: 1, members: [1] }
];

let contents = [
  { id: 1, title: 'JavaScript变量和数据类型', type: 'text', content: '这是关于JavaScript变量的内容...', projectId: 1 },
  { id: 2, title: 'Vue组件基础', type: 'video', url: 'https://example.com/video1.mp4', projectId: 2 }
];

let tasks = [
  { 
    id: 1, 
    title: '制作个人网页', 
    description: '使用HTML和CSS制作一个个人介绍网页，包含基本信息、技能展示和联系方式', 
    projectId: 1, 
    createdBy: 1, 
    dueDate: '2024-02-15T23:59:59Z', 
    maxScore: 100, 
    status: 'active',
    createdAt: '2024-01-10T00:00:00Z',
    updatedAt: '2024-01-10T00:00:00Z'
  },
  { 
    id: 2, 
    title: 'JavaScript练习题', 
    description: '完成基础JavaScript编程练习，包含变量、函数、数组等知识点', 
    projectId: 1, 
    createdBy: 1, 
    dueDate: '2024-02-20T23:59:59Z', 
    maxScore: 80, 
    status: 'active',
    createdAt: '2024-01-12T00:00:00Z',
    updatedAt: '2024-01-12T00:00:00Z'
  },
  { 
    id: 3, 
    title: 'Vue待办事项应用', 
    description: '使用Vue.js开发一个待办事项管理应用，实现增删改查功能', 
    projectId: 2, 
    createdBy: 1, 
    dueDate: '2024-03-01T23:59:59Z', 
    maxScore: 120, 
    status: 'active',
    createdAt: '2024-01-15T00:00:00Z',
    updatedAt: '2024-01-15T00:00:00Z'
  }
];

let submissions = [
  {
    id: 1,
    taskId: 1,
    userId: 2,
    content: '我已经完成了个人网页的制作，包含了个人信息、技能展示和联系方式。使用了HTML5语义化标签和CSS3样式。',
    attachments: [],
    status: 'graded',
    score: 85,
    feedback: '网页结构清晰，样式美观，但可以进一步优化响应式设计。',
    submittedAt: '2024-02-10T14:30:00Z',
    gradedAt: '2024-02-12T09:15:00Z'
  },
  {
    id: 2,
    taskId: 2,
    userId: 2,
    content: '已完成所有JavaScript练习题，包含变量声明、函数定义、数组操作等内容。',
    attachments: [],
    status: 'submitted',
    score: null,
    feedback: null,
    submittedAt: '2024-02-18T16:45:00Z',
    gradedAt: null
  }
];

// 认证路由
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  const user = users.find(u => u.email === email && u.password === password);
  
  if (user) {
    res.json({
      success: true,
      message: '登录成功',
      user: { id: user.id, username: user.username, email: user.email, role: user.role },
      access_token: 'mock-jwt-token-' + user.id
    });
  } else {
    res.status(401).json({ success: false, error: '邮箱或密码错误' });
  }
});

app.post('/api/auth/register', (req, res) => {
  const { username, email, password } = req.body;
  
  // 如果没有提供username，使用email的用户名部分
  const finalUsername = username || email.split('@')[0];
  
  // 检查邮箱是否已存在
  if (users.find(u => u.email === email)) {
    return res.status(400).json({ success: false, error: '邮箱已被注册' });
  }
  
  const newUser = {
    id: users.length + 1,
    username: finalUsername,
    email,
    password,
    role: 'user'
  };
  
  users.push(newUser);
  
  res.json({
    success: true,
    message: '注册成功',
    user: { id: newUser.id, username: newUser.username, email: newUser.email, role: newUser.role },
    access_token: 'mock-jwt-token-' + newUser.id
  });
});

// 项目路由
app.get('/api/projects', (req, res) => {
  // 为每个项目添加统计信息
  const projectsWithStats = projects.map(project => {
    const projectContents = contents.filter(c => c.projectId === project.id);
    return {
      ...project,
      content_count: projectContents.length,
      task_count: Math.floor(Math.random() * 10) + 1, // 模拟任务数
      completed_tasks: Math.floor(Math.random() * 5), // 模拟完成任务数
      member_count: project.members ? project.members.length : 1,
      progress: Math.floor(Math.random() * 100), // 模拟进度
      role: project.createdBy === 1 ? 'admin' : 'learner' // 模拟用户角色
    };
  });
  
  res.json({ success: true, projects: projectsWithStats });
});

app.get('/api/projects/:id', (req, res) => {
  const projectId = parseInt(req.params.id);
  const project = projects.find(p => p.id === projectId);
  
  if (!project) {
    return res.status(404).json({ success: false, error: '项目不存在' });
  }
  
  // 获取项目内容
  const projectContents = contents.filter(c => c.projectId === projectId);
  
  // 获取项目成员信息
  const projectMembers = users.filter(u => project.members.includes(u.id))
    .map(u => ({ id: u.id, username: u.username, email: u.email, role: u.role }));
  
  const projectWithDetails = {
    ...project,
    contents: projectContents,
    members: projectMembers,
    content_count: projectContents.length,
    member_count: projectMembers.length
  };
  
  res.json({ success: true, data: projectWithDetails });
});

app.post('/api/projects', (req, res) => {
  const { name, description } = req.body;
  
  if (!name || !description) {
    return res.status(400).json({ success: false, error: '项目名称和描述不能为空' });
  }
  
  const newProject = {
    id: projects.length + 1,
    name,
    description,
    createdBy: 1, // 模拟当前用户ID
    members: [1],
    createdAt: new Date().toISOString()
  };
  
  projects.push(newProject);
  res.json({ success: true, data: newProject, message: '项目创建成功' });
});

app.put('/api/projects/:id', (req, res) => {
  const projectId = parseInt(req.params.id);
  const { name, description } = req.body;
  
  const projectIndex = projects.findIndex(p => p.id === projectId);
  if (projectIndex === -1) {
    return res.status(404).json({ success: false, error: '项目不存在' });
  }
  
  projects[projectIndex] = {
    ...projects[projectIndex],
    name: name || projects[projectIndex].name,
    description: description || projects[projectIndex].description,
    updatedAt: new Date().toISOString()
  };
  
  res.json({ success: true, data: projects[projectIndex], message: '项目更新成功' });
});

app.delete('/api/projects/:id', (req, res) => {
  const projectId = parseInt(req.params.id);
  const projectIndex = projects.findIndex(p => p.id === projectId);
  
  if (projectIndex === -1) {
    return res.status(404).json({ success: false, error: '项目不存在' });
  }
  
  projects.splice(projectIndex, 1);
  // 同时删除相关内容
  contents = contents.filter(c => c.projectId !== projectId);
  
  res.json({ success: true, message: '项目删除成功' });
});

// 项目成员管理
app.post('/api/projects/:id/members', (req, res) => {
  const projectId = parseInt(req.params.id);
  const { userId } = req.body;
  
  const project = projects.find(p => p.id === projectId);
  if (!project) {
    return res.status(404).json({ success: false, error: '项目不存在' });
  }
  
  const user = users.find(u => u.id === userId);
  if (!user) {
    return res.status(404).json({ success: false, error: '用户不存在' });
  }
  
  if (project.members.includes(userId)) {
    return res.status(400).json({ success: false, error: '用户已是项目成员' });
  }
  
  project.members.push(userId);
  res.json({ success: true, message: '成员添加成功' });
});

app.delete('/api/projects/:id/members/:userId', (req, res) => {
  const projectId = parseInt(req.params.id);
  const userId = parseInt(req.params.userId);
  
  const project = projects.find(p => p.id === projectId);
  if (!project) {
    return res.status(404).json({ success: false, error: '项目不存在' });
  }
  
  const memberIndex = project.members.indexOf(userId);
  if (memberIndex === -1) {
    return res.status(404).json({ success: false, error: '用户不是项目成员' });
  }
  
  project.members.splice(memberIndex, 1);
  res.json({ success: true, message: '成员移除成功' });
});

// 内容路由
app.get('/api/contents', (req, res) => {
  const { projectId } = req.query;
  let filteredContents = contents;
  
  // 如果指定了项目ID，只返回该项目的内容
  if (projectId) {
    filteredContents = contents.filter(c => c.projectId === parseInt(projectId));
  }
  
  // 添加创建者信息
  const contentsWithCreator = filteredContents.map(content => {
    const creator = users.find(u => u.id === content.createdBy);
    return {
      ...content,
      creator: creator ? { id: creator.id, username: creator.username } : null
    };
  });
  
  res.json({ success: true, contents: contentsWithCreator });
});

app.get('/api/contents/:id', (req, res) => {
  const contentId = parseInt(req.params.id);
  const content = contents.find(c => c.id === contentId);
  
  if (!content) {
    return res.status(404).json({ success: false, error: '内容不存在' });
  }
  
  // 添加创建者信息
  const creator = users.find(u => u.id === content.createdBy);
  const contentWithCreator = {
    ...content,
    creator: creator ? { id: creator.id, username: creator.username, email: creator.email } : null
  };
  
  res.json({ success: true, data: contentWithCreator });
});

app.post('/api/contents', (req, res) => {
  const { title, content, projectId, type = 'text' } = req.body;
  
  if (!title || !content || !projectId) {
    return res.status(400).json({ success: false, error: '标题、内容和项目ID不能为空' });
  }
  
  // 验证项目是否存在
  const project = projects.find(p => p.id === parseInt(projectId));
  if (!project) {
    return res.status(404).json({ success: false, error: '项目不存在' });
  }
  
  const newContent = {
    id: contents.length + 1,
    title,
    content,
    type, // text, video, document, etc.
    projectId: parseInt(projectId),
    createdBy: 1, // 模拟当前用户ID
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    views: 0,
    likes: 0
  };
  
  contents.push(newContent);
  res.json({ success: true, data: newContent, message: '内容创建成功' });
});

app.put('/api/contents/:id', (req, res) => {
  const contentId = parseInt(req.params.id);
  const { title, content, type } = req.body;
  
  const contentIndex = contents.findIndex(c => c.id === contentId);
  if (contentIndex === -1) {
    return res.status(404).json({ success: false, error: '内容不存在' });
  }
  
  contents[contentIndex] = {
    ...contents[contentIndex],
    title: title || contents[contentIndex].title,
    content: content || contents[contentIndex].content,
    type: type || contents[contentIndex].type,
    updatedAt: new Date().toISOString()
  };
  
  res.json({ success: true, data: contents[contentIndex], message: '内容更新成功' });
});

app.delete('/api/contents/:id', (req, res) => {
  const contentId = parseInt(req.params.id);
  const contentIndex = contents.findIndex(c => c.id === contentId);
  
  if (contentIndex === -1) {
    return res.status(404).json({ success: false, error: '内容不存在' });
  }
  
  contents.splice(contentIndex, 1);
  res.json({ success: true, message: '内容删除成功' });
});

// 内容互动
app.post('/api/contents/:id/view', (req, res) => {
  const contentId = parseInt(req.params.id);
  const content = contents.find(c => c.id === contentId);
  
  if (!content) {
    return res.status(404).json({ success: false, error: '内容不存在' });
  }
  
  content.views = (content.views || 0) + 1;
  res.json({ success: true, views: content.views });
});

app.post('/api/contents/:id/like', (req, res) => {
  const contentId = parseInt(req.params.id);
  const content = contents.find(c => c.id === contentId);
  
  if (!content) {
    return res.status(404).json({ success: false, error: '内容不存在' });
  }
  
  content.likes = (content.likes || 0) + 1;
  res.json({ success: true, likes: content.likes, message: '点赞成功' });
});

// 用户管理路由
app.get('/api/users', (req, res) => {
  const safeUsers = users.map(u => ({ id: u.id, username: u.username, email: u.email, role: u.role }));
  res.json({ success: true, data: safeUsers });
});

app.post('/api/users', (req, res) => {
  const { username, email, password, role } = req.body;
  
  if (users.find(u => u.email === email)) {
    return res.status(400).json({ success: false, message: '邮箱已存在' });
  }
  
  const newUser = {
    id: users.length + 1,
    username,
    email,
    password,
    role: role || 'user'
  };
  
  users.push(newUser);
  
  res.json({
    success: true,
    data: { id: newUser.id, username: newUser.username, email: newUser.email, role: newUser.role }
  });
});

app.delete('/api/users/:id', (req, res) => {
  const userId = parseInt(req.params.id);
  const userIndex = users.findIndex(u => u.id === userId);
  
  if (userIndex === -1) {
    return res.status(404).json({ success: false, message: '用户不存在' });
  }
  
  users.splice(userIndex, 1);
  res.json({ success: true, message: '用户删除成功' });
});

// 任务路由
app.get('/api/tasks', (req, res) => {
  const { projectId } = req.query;
  let filteredTasks = tasks;
  
  // 如果指定了项目ID，只返回该项目的任务
  if (projectId) {
    filteredTasks = tasks.filter(t => t.projectId === parseInt(projectId));
  }
  
  // 添加创建者信息
  const tasksWithCreator = filteredTasks.map(task => {
    const creator = users.find(u => u.id === task.createdBy);
    return {
      ...task,
      creator: creator ? { id: creator.id, username: creator.username } : null
    };
  });
  
  res.json({ success: true, tasks: tasksWithCreator });
});

app.get('/api/tasks/:id', (req, res) => {
  const taskId = parseInt(req.params.id);
  const task = tasks.find(t => t.id === taskId);
  
  if (!task) {
    return res.status(404).json({ success: false, error: '任务不存在' });
  }
  
  // 添加创建者信息和提交记录
  const creator = users.find(u => u.id === task.createdBy);
  const taskSubmissions = submissions.filter(s => s.taskId === taskId);
  
  const taskWithDetails = {
    ...task,
    creator: creator ? { id: creator.id, username: creator.username, email: creator.email } : null,
    submissions: taskSubmissions.map(sub => {
      const submitter = users.find(u => u.id === sub.userId);
      return {
        ...sub,
        user: submitter ? { id: submitter.id, username: submitter.username } : null
      };
    })
  };
  
  res.json({ success: true, data: taskWithDetails });
});

app.post('/api/tasks', (req, res) => {
  const { title, description, projectId, dueDate, maxScore = 100 } = req.body;
  
  if (!title || !description || !projectId) {
    return res.status(400).json({ success: false, error: '标题、描述和项目ID不能为空' });
  }
  
  // 验证项目是否存在
  const project = projects.find(p => p.id === parseInt(projectId));
  if (!project) {
    return res.status(404).json({ success: false, error: '项目不存在' });
  }
  
  const newTask = {
    id: tasks.length + 1,
    title,
    description,
    projectId: parseInt(projectId),
    createdBy: 1, // 模拟当前用户ID
    dueDate: dueDate || null,
    maxScore: parseInt(maxScore),
    status: 'active', // active, completed, cancelled
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  
  tasks.push(newTask);
  res.json({ success: true, data: newTask, message: '任务创建成功' });
});

app.put('/api/tasks/:id', (req, res) => {
  const taskId = parseInt(req.params.id);
  const { title, description, dueDate, maxScore, status } = req.body;
  
  const taskIndex = tasks.findIndex(t => t.id === taskId);
  if (taskIndex === -1) {
    return res.status(404).json({ success: false, error: '任务不存在' });
  }
  
  tasks[taskIndex] = {
    ...tasks[taskIndex],
    title: title || tasks[taskIndex].title,
    description: description || tasks[taskIndex].description,
    dueDate: dueDate !== undefined ? dueDate : tasks[taskIndex].dueDate,
    maxScore: maxScore ? parseInt(maxScore) : tasks[taskIndex].maxScore,
    status: status || tasks[taskIndex].status,
    updatedAt: new Date().toISOString()
  };
  
  res.json({ success: true, data: tasks[taskIndex], message: '任务更新成功' });
});

app.delete('/api/tasks/:id', (req, res) => {
  const taskId = parseInt(req.params.id);
  const taskIndex = tasks.findIndex(t => t.id === taskId);
  
  if (taskIndex === -1) {
    return res.status(404).json({ success: false, error: '任务不存在' });
  }
  
  tasks.splice(taskIndex, 1);
  // 同时删除相关提交记录
  submissions = submissions.filter(s => s.taskId !== taskId);
  
  res.json({ success: true, message: '任务删除成功' });
});

// 任务提交路由
app.get('/api/submissions', (req, res) => {
  const { taskId, userId } = req.query;
  let filteredSubmissions = submissions;
  
  if (taskId) {
    filteredSubmissions = filteredSubmissions.filter(s => s.taskId === parseInt(taskId));
  }
  
  if (userId) {
    filteredSubmissions = filteredSubmissions.filter(s => s.userId === parseInt(userId));
  }
  
  // 添加用户和任务信息
  const submissionsWithDetails = filteredSubmissions.map(submission => {
    const user = users.find(u => u.id === submission.userId);
    const task = tasks.find(t => t.id === submission.taskId);
    return {
      ...submission,
      user: user ? { id: user.id, username: user.username } : null,
      task: task ? { id: task.id, title: task.title } : null
    };
  });
  
  res.json({ success: true, submissions: submissionsWithDetails });
});

app.post('/api/submissions', (req, res) => {
  const { taskId, content, attachments = [] } = req.body;
  
  if (!taskId || !content) {
    return res.status(400).json({ success: false, error: '任务ID和提交内容不能为空' });
  }
  
  // 验证任务是否存在
  const task = tasks.find(t => t.id === parseInt(taskId));
  if (!task) {
    return res.status(404).json({ success: false, error: '任务不存在' });
  }
  
  // 检查是否已经提交过
  const existingSubmission = submissions.find(s => s.taskId === parseInt(taskId) && s.userId === 1);
  if (existingSubmission) {
    return res.status(400).json({ success: false, error: '您已经提交过此任务' });
  }
  
  const newSubmission = {
    id: submissions.length + 1,
    taskId: parseInt(taskId),
    userId: 1, // 模拟当前用户ID
    content,
    attachments,
    status: 'submitted', // submitted, graded
    score: null,
    feedback: null,
    submittedAt: new Date().toISOString(),
    gradedAt: null
  };
  
  submissions.push(newSubmission);
  res.json({ success: true, data: newSubmission, message: '任务提交成功' });
});

app.put('/api/submissions/:id/grade', (req, res) => {
  const submissionId = parseInt(req.params.id);
  const { score, feedback } = req.body;
  
  if (score === undefined || score === null) {
    return res.status(400).json({ success: false, error: '评分不能为空' });
  }
  
  const submissionIndex = submissions.findIndex(s => s.id === submissionId);
  if (submissionIndex === -1) {
    return res.status(404).json({ success: false, error: '提交记录不存在' });
  }
  
  const task = tasks.find(t => t.id === submissions[submissionIndex].taskId);
  if (score < 0 || score > (task?.maxScore || 100)) {
    return res.status(400).json({ success: false, error: `评分必须在0-${task?.maxScore || 100}之间` });
  }
  
  submissions[submissionIndex] = {
    ...submissions[submissionIndex],
    score: parseInt(score),
    feedback: feedback || null,
    status: 'graded',
    gradedAt: new Date().toISOString()
  };
  
  res.json({ success: true, data: submissions[submissionIndex], message: '评分完成' });
});

// 启动服务器
app.listen(PORT, () => {
  console.log(`后端服务器运行在 http://localhost:${PORT}`);
});