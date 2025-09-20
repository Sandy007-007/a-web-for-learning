const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');

// 导入新功能模块
const { uploadToCloud, detectUserRegion, getBestUrl } = require('./config/storage');
const { checkUploadPermission, updateUserUsage, getUserQuota } = require('./config/uploadLimits');
const { smartProcessVideo } = require('./services/videoProcessor');
const { 
  initializeChunkedUpload, 
  uploadChunk, 
  getUploadStatus, 
  mergeChunks, 
  initializeService 
} = require('./services/chunkedUpload');
const { detectUserLocation, generateCDNUrl, preheatCDNCache, purgeCDNCache, getCDNStats } = require('./config/cdn');

const app = express();
const PORT = 5000;
const JWT_SECRET = 'your-secret-key-here';

// 中间件
app.use(cors());
app.use(express.json());

// 创建uploads目录
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

// 配置multer存储
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, uploadsDir);
    },
    filename: function (req, file, cb) {
        const ext = path.extname(file.originalname);
        const filename = uuidv4() + ext;
        cb(null, filename);
    }
});

// 文件过滤器
const fileFilter = (req, file, cb) => {
    // 允许的文件类型
    const allowedTypes = {
        'image/jpeg': true,
        'image/jpg': true,
        'image/png': true,
        'image/gif': true,
        'image/bmp': true,
        'image/webp': true,
        'video/mp4': true,
        'video/avi': true,
        'video/mov': true,
        'video/wmv': true,
        'video/flv': true,
        'video/webm': true,
        'audio/mp3': true,
        'audio/wav': true,
        'audio/flac': true,
        'audio/aac': true,
        'audio/ogg': true,
        'application/pdf': true,
        'application/msword': true,
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document': true,
        'application/vnd.ms-powerpoint': true,
        'application/vnd.openxmlformats-officedocument.presentationml.presentation': true,
        'application/vnd.ms-excel': true,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': true,
        'text/plain': true
    };
    
    if (allowedTypes[file.mimetype]) {
        cb(null, true);
    } else {
        cb(new Error('不支持的文件类型'), false);
    }
};

const upload = multer({ 
    storage: storage,
    fileFilter: fileFilter,
    limits: {
        fileSize: 200 * 1024 * 1024 // 200MB
    }
});

// 静态文件服务
app.use('/uploads', express.static(uploadsDir));

// 用户数据文件路径
const usersFilePath = path.join(__dirname, 'users.json');

// 哈希密码函数
function hashPassword(password) {
    return crypto.createHash('sha256').update(password).digest('hex');
}

// 读取用户数据
function readUsers() {
    try {
        if (fs.existsSync(usersFilePath)) {
            const data = fs.readFileSync(usersFilePath, 'utf8');
            return JSON.parse(data);
        }
        return [];
    } catch (err) {
        console.error('读取用户数据失败:', err);
        return [];
    }
}

// 保存用户数据
function saveUsers(users) {
    try {
        fs.writeFileSync(usersFilePath, JSON.stringify(users, null, 2));
        return true;
    } catch (err) {
        console.error('保存用户数据失败:', err);
        return false;
    }
}

// 项目数据文件路径
const projectsFilePath = path.join(__dirname, 'projects.json');

// 读取项目数据
function readProjects() {
    try {
        if (fs.existsSync(projectsFilePath)) {
            const data = fs.readFileSync(projectsFilePath, 'utf8');
            return JSON.parse(data);
        }
        return [];
    } catch (err) {
        console.error('读取项目数据失败:', err);
        return [];
    }
}

// 保存项目数据
function saveProjects(projects) {
    try {
        fs.writeFileSync(projectsFilePath, JSON.stringify(projects, null, 2));
        return true;
    } catch (err) {
        console.error('保存项目数据失败:', err);
        return false;
    }
}

// 验证邮箱格式
function validateEmail(email) {
    const pattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    return pattern.test(email);
}

// 用户登录
app.post('/api/auth/login', (req, res) => {
    try {
        const { email, password } = req.body;
        
        if (!email || !password) {
            return res.status(400).json({ 
                error: '邮箱和密码不能为空',
                code: 'MISSING_CREDENTIALS',
                message: '请提供完整的登录信息'
            });
        }
        
        const users = readUsers();
        const user = users.find(u => u.email === email.toLowerCase());
        
        if (!user) {
            return res.status(401).json({ 
                error: '邮箱或密码错误',
                code: 'INVALID_CREDENTIALS',
                message: '用户名或密码不正确，请检查后重试'
            });
        }
        
        const passwordHash = hashPassword(password);
        if (user.password_hash !== passwordHash) {
            return res.status(401).json({ 
                error: '邮箱或密码错误',
                code: 'INVALID_CREDENTIALS',
                message: '用户名或密码不正确，请检查后重试'
            });
        }
        
        // 生成JWT令牌
        const token = jwt.sign(
            { 
                userId: user.id, 
                email: user.email, 
                role: user.role 
            },
            JWT_SECRET,
            { expiresIn: '24h' }
        );
        
        res.json({
            message: '登录成功',
            access_token: token,
            user: {
                id: user.id,
                email: user.email,
                role: user.role
            }
        });
        
    } catch (err) {
        console.error('登录错误:', err);
        res.status(500).json({ 
            error: '服务器内部错误',
            code: 'INTERNAL_ERROR',
            message: '登录过程中发生错误，请稍后重试'
        });
    }
});

// 用户注册
app.post('/api/auth/register', (req, res) => {
    try {
        const { email, password } = req.body;
        
        if (!email || !password) {
            return res.status(400).json({ 
                error: '邮箱和密码不能为空',
                code: 'MISSING_CREDENTIALS',
                message: '请提供完整的注册信息'
            });
        }
        
        const emailLower = email.toLowerCase();
        
        if (!validateEmail(emailLower)) {
            return res.status(400).json({ 
                error: '邮箱格式不正确',
                code: 'INVALID_EMAIL_FORMAT',
                message: '请输入有效的邮箱地址'
            });
        }
        
        if (password.length < 6) {
            return res.status(400).json({ 
                error: '密码长度至少6位',
                code: 'PASSWORD_TOO_SHORT',
                message: '密码长度不能少于6个字符'
            });
        }
        
        const users = readUsers();
        
        // 检查邮箱是否已存在
        if (users.find(u => u.email === emailLower)) {
            return res.status(400).json({ 
                error: '该邮箱已被注册',
                code: 'EMAIL_ALREADY_EXISTS',
                message: '此邮箱已被其他用户注册，请使用其他邮箱'
            });
        }
        
        // 创建新用户
        const newUser = {
            id: users.length + 1,
            email: emailLower,
            password_hash: hashPassword(password),
            role: 'learner',
            created_at: new Date().toISOString()
        };
        
        users.push(newUser);
        
        if (!saveUsers(users)) {
            return res.status(500).json({ 
                error: '注册失败，请稍后重试',
                code: 'SAVE_USER_FAILED',
                message: '用户数据保存失败，请稍后重试'
            });
        }
        
        // 生成JWT令牌
        const token = jwt.sign(
            { 
                userId: newUser.id, 
                email: newUser.email, 
                role: newUser.role 
            },
            JWT_SECRET,
            { expiresIn: '24h' }
        );
        
        res.status(201).json({
            message: '注册成功',
            access_token: token,
            user: {
                id: newUser.id,
                email: newUser.email,
                role: newUser.role
            }
        });
        
    } catch (err) {
        console.error('注册错误:', err);
        res.status(500).json({ 
            error: '服务器内部错误',
            code: 'INTERNAL_ERROR',
            message: '注册过程中发生错误，请稍后重试'
        });
    }
});

// 验证令牌中间件
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
        return res.status(401).json({ 
            error: '访问令牌缺失',
            code: 'TOKEN_MISSING',
            message: '请求头中缺少Authorization令牌'
        });
    }
    
    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) {
            let errorResponse = {
                error: '访问令牌无效',
                code: 'TOKEN_INVALID'
            };
            
            if (err.name === 'TokenExpiredError') {
                errorResponse.code = 'TOKEN_EXPIRED';
                errorResponse.message = '令牌已过期，请重新登录';
                errorResponse.expiredAt = err.expiredAt;
            } else if (err.name === 'JsonWebTokenError') {
                errorResponse.code = 'TOKEN_MALFORMED';
                errorResponse.message = '令牌格式错误或已损坏';
            } else if (err.name === 'NotBeforeError') {
                errorResponse.code = 'TOKEN_NOT_ACTIVE';
                errorResponse.message = '令牌尚未生效';
                errorResponse.date = err.date;
            } else {
                errorResponse.message = '令牌验证失败';
            }
            
            return res.status(403).json(errorResponse);
        }
        
        // 验证用户是否仍然存在
        const users = readUsers();
        const currentUser = users.find(u => u.id === user.userId);
        if (!currentUser) {
            return res.status(403).json({
                error: '用户不存在',
                code: 'USER_NOT_FOUND',
                message: '令牌对应的用户已被删除'
            });
        }
        
        req.user = user;
        next();
    });
}

// 获取当前用户信息
app.get('/api/auth/me', authenticateToken, (req, res) => {
    try {
        const users = readUsers();
        const user = users.find(u => u.id === req.user.userId);
        
        if (!user) {
            return res.status(404).json({ 
                error: '用户不存在',
                code: 'USER_NOT_FOUND',
                message: '无法找到对应的用户信息'
            });
        }
        
        res.json({
            user: {
                id: user.id,
                email: user.email,
                role: user.role,
                created_at: user.created_at
            }
        });
    } catch (err) {
        console.error('获取用户信息错误:', err);
        res.status(500).json({ 
            error: '服务器内部错误',
            code: 'INTERNAL_ERROR',
            message: '获取用户信息时发生错误'
        });
    }
});

// 获取所有用户（仅超级管理员）
app.get('/api/users', authenticateToken, (req, res) => {
    if (req.user.role !== 'super_admin') {
        return res.status(403).json({ error: '权限不足' });
    }
    
    const users = readUsers();
    const safeUsers = users.map(user => ({
        id: user.id,
        email: user.email,
        role: user.role,
        created_at: user.created_at
    }));
    
    res.json(safeUsers);
});

// 创建项目（仅超级管理员）
app.post('/api/projects', authenticateToken, (req, res) => {
    if (req.user.role !== 'super_admin') {
        return res.status(403).json({ error: '只有超级管理员可以创建项目' });
    }
    
    try {
        const { name, description, category, difficulty, duration } = req.body;
        
        if (!name || !name.trim()) {
            return res.status(400).json({ error: '项目名称不能为空' });
        }
        
        if (!description || !description.trim()) {
            return res.status(400).json({ error: '项目描述不能为空' });
        }
        
        const projects = readProjects();
        
        // 检查项目名称是否已存在
        if (projects.find(p => p.name.toLowerCase() === name.trim().toLowerCase())) {
            return res.status(400).json({ error: '项目名称已存在' });
        }
        
        // 创建新项目
        const newProject = {
            id: projects.length + 1,
            name: name.trim(),
            description: description.trim(),
            category: category || null,
            difficulty: difficulty || 'beginner',
            duration: duration || null,
            created_by: req.user.userId,
            created_at: new Date().toISOString(),
            status: 'active'
        };
        
        projects.push(newProject);
        
        if (!saveProjects(projects)) {
            return res.status(500).json({ error: '项目创建失败，请稍后重试' });
        }
        
        res.status(201).json({
            success: true,
            message: '项目创建成功',
            project: newProject
        });
        
    } catch (err) {
        console.error('创建项目错误:', err);
        res.status(500).json({ error: '服务器内部错误' });
    }
});

// 获取所有项目
app.get('/api/projects', authenticateToken, (req, res) => {
    try {
        const projects = readProjects();
        res.json({
            success: true,
            projects: projects
        });
    } catch (err) {
        console.error('获取项目列表错误:', err);
        res.status(500).json({ error: '服务器内部错误' });
    }
});

// 获取单个项目详情
app.get('/api/projects/:id', authenticateToken, (req, res) => {
    try {
        const projectId = parseInt(req.params.id);
        const projects = readProjects();
        const project = projects.find(p => p.id === projectId);
        
        if (!project) {
            return res.status(404).json({ 
                error: '项目不存在',
                code: 'PROJECT_NOT_FOUND',
                message: '请求的项目资源不存在'
            });
        }
        
        // 返回符合前端期望的格式
        res.json({
            project: project,
            user_role: 'admin' // 暂时设为admin，后续可以根据实际用户权限调整
        });
    } catch (err) {
        console.error('获取项目详情错误:', err);
        res.status(500).json({ 
            error: '服务器内部错误',
            code: 'INTERNAL_ERROR',
            message: '获取项目详情时发生服务器错误'
        });
    }
});

// 获取用户配额信息
app.get('/api/user/quota', authenticateToken, (req, res) => {
    try {
        const userId = req.user.userId;
        const userTier = req.user.tier || 'free'; // 从用户信息中获取等级
        const quota = getUserQuota(userId, userTier);
        
        res.json({
            success: true,
            data: quota
        });
    } catch (error) {
        console.error('获取用户配额失败:', error);
        res.status(500).json({ success: false, error: '获取配额信息失败' });
    }
});

// 初始化分片上传
app.post('/api/upload/chunked/init', authenticateToken, (req, res) => {
    try {
        const { fileName, fileSize, mimeType, projectId } = req.body;
        const userId = req.user.userId;
        const userTier = req.user.tier || 'free';
        
        // 检查上传权限
        const fileInfo = { originalname: fileName, size: fileSize, mimetype: mimeType };
        const permission = checkUploadPermission(userId, projectId, fileInfo, userTier);
        
        if (!permission.allowed) {
            return res.status(403).json({
                success: false,
                error: permission.reason
            });
        }
        
        const session = initializeChunkedUpload(fileInfo, userId);
        
        res.json({
            success: true,
            data: session
        });
    } catch (error) {
        console.error('初始化分片上传失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 上传分片
app.post('/api/upload/chunked/:sessionId/:chunkIndex', authenticateToken, upload.single('chunk'), async (req, res) => {
    try {
        const { sessionId, chunkIndex } = req.params;
        const { chunkHash } = req.body;
        
        if (!req.file) {
            return res.status(400).json({ success: false, error: '没有上传分片数据' });
        }
        
        const result = await uploadChunk(
            sessionId, 
            parseInt(chunkIndex), 
            req.file.buffer, 
            chunkHash
        );
        
        res.json({
            success: true,
            data: result
        });
    } catch (error) {
        console.error('上传分片失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 完成分片上传
app.post('/api/upload/chunked/:sessionId/complete', authenticateToken, async (req, res) => {
    try {
        const { sessionId } = req.params;
        const { projectId } = req.body;
        const userId = req.user.userId;
        const userRegion = detectUserRegion(req);
        
        // 合并分片
        const tempOutputPath = path.join(__dirname, 'temp', `merged_${sessionId}`);
        const mergeResult = await mergeChunks(sessionId, tempOutputPath);
        
        if (!mergeResult.success) {
            return res.status(500).json({
                success: false,
                error: '文件合并失败'
            });
        }
        
        // 上传到云存储
        const fileBuffer = fs.readFileSync(tempOutputPath);
        const uploadResult = await uploadToCloud({
            buffer: fileBuffer,
            originalname: path.basename(tempOutputPath),
            mimetype: 'application/octet-stream'
        }, { userRegion, folder: 'uploads' });
        
        // 清理临时文件
        fs.unlinkSync(tempOutputPath);
        
        if (!uploadResult.success) {
            return res.status(500).json({
                success: false,
                error: '云存储上传失败'
            });
        }
        
        // 更新用户使用统计
        const fileInfo = {
            size: mergeResult.fileSize,
            originalname: mergeResult.outputPath
        };
        updateUserUsage(userId, projectId, fileInfo, 'add');
        
        res.json({
            success: true,
            message: '文件上传成功',
            data: {
                url: getBestUrl(uploadResult, userRegion),
                size: mergeResult.fileSize,
                md5: mergeResult.fileMD5,
                provider: uploadResult.provider
            }
        });
    } catch (error) {
        console.error('完成分片上传失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 获取上传状态
app.get('/api/upload/chunked/:sessionId/status', authenticateToken, (req, res) => {
    try {
        const { sessionId } = req.params;
        const status = getUploadStatus(sessionId);
        
        res.json({
            success: true,
            data: status
        });
    } catch (error) {
        console.error('获取上传状态失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 传统文件上传API（保持兼容性）
app.post('/api/upload', authenticateToken, upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, error: '没有上传文件' });
        }
        
        const userId = req.user.userId;
        const projectId = req.body.projectId;
        const userTier = req.user.tier || 'free';
        const userRegion = detectUserRegion(req);
        
        // 检查上传权限
        const permission = checkUploadPermission(userId, projectId, req.file, userTier);
        if (!permission.allowed) {
            return res.status(403).json({
                success: false,
                error: permission.reason
            });
        }
        
        // 上传到云存储
        const uploadResult = await uploadToCloud(req.file, { userRegion, folder: 'uploads' });
        
        if (!uploadResult.success) {
            // 回退到本地存储
            const fileUrl = `/uploads/${req.file.filename}`;
            
            res.json({ 
                success: true, 
                message: '文件上传成功（本地存储）',
                data: {
                    url: fileUrl,
                    filename: req.file.filename,
                    originalName: req.file.originalname,
                    size: req.file.size,
                    provider: 'local'
                }
            });
        } else {
            // 更新用户使用统计
            updateUserUsage(userId, projectId, req.file, 'add');
            
            res.json({ 
                success: true, 
                message: '文件上传成功',
                data: {
                    url: getBestUrl(uploadResult, userRegion),
                    filename: req.file.filename,
                    originalName: req.file.originalname,
                    size: req.file.size,
                    provider: uploadResult.provider
                }
            });
        }
    } catch (err) {
        console.error('文件上传错误:', err);
        res.status(500).json({ success: false, error: '文件上传失败' });
    }
});

// 视频处理API
app.post('/api/video/process', authenticateToken, async (req, res) => {
    try {
        const { fileUrl, quality = 'medium' } = req.body;
        const userId = req.user.userId;
        
        // 这里需要从URL下载文件到临时位置进行处理
        // 实际实现中需要更完善的文件管理
        
        res.json({
            success: true,
            message: '视频处理请求已提交',
            data: {
                taskId: uuidv4(),
                status: 'processing'
            }
        });
    } catch (error) {
        console.error('视频处理失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 内容数据存储
let contents = [];

// 成长地图API
// 获取项目成长地图节点
app.get('/api/projects/:projectId/growth-map', authenticateToken, async (req, res) => {
  try {
    const { projectId } = req.params
    const userId = req.user.id
    
    // 模拟成长地图节点数据
    const nodes = [
      {
        id: 1,
        title: '欢迎入门',
        description: '了解项目基础知识和学习目标',
        type: 'welcome',
        order: 1,
        completed: true,
        current: false,
        locked: false,
        completion_date: '2024-01-15',
        content_id: null,
        task_id: null
      },
      {
        id: 2,
        title: '基础理论学习',
        description: '掌握核心概念和基础知识',
        type: 'theory',
        order: 2,
        completed: true,
        current: false,
        locked: false,
        completion_date: '2024-01-20',
        content_id: 1,
        task_id: null
      },
      {
        id: 3,
        title: '实战练习',
        description: '通过实际操作巩固所学知识',
        type: 'practice',
        order: 3,
        completed: false,
        current: true,
        locked: false,
        completion_date: null,
        content_id: null,
        task_id: 1
      },
      {
        id: 4,
        title: '项目实践',
        description: '完成综合性项目任务',
        type: 'project',
        order: 4,
        completed: false,
        current: false,
        locked: true,
        completion_date: null,
        content_id: null,
        task_id: 2
      },
      {
        id: 5,
        title: '总结评估',
        description: '回顾学习成果，进行综合评估',
        type: 'assessment',
        order: 5,
        completed: false,
        current: false,
        locked: true,
        completion_date: null,
        content_id: null,
        task_id: 3
      }
    ]
    
    res.json({ success: true, nodes })
  } catch (error) {
    console.error('获取成长地图失败:', error)
    res.status(500).json({ success: false, message: '获取成长地图失败' })
  }
})

// 创建成长地图节点
app.post('/api/projects/:projectId/growth-map', authenticateToken, async (req, res) => {
  try {
    const { projectId } = req.params
    const { title, description, type, content_id, task_id } = req.body
    
    // 验证管理员权限
    if (!['super_admin', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ success: false, message: '权限不足' })
    }
    
    // 模拟创建节点
    const newNode = {
      id: Date.now(),
      title,
      description,
      type,
      order: 999, // 新节点默认排在最后
      completed: false,
      current: false,
      locked: false,
      completion_date: null,
      content_id: content_id || null,
      task_id: task_id || null
    }
    
    res.json({ success: true, node: newNode })
  } catch (error) {
    console.error('创建成长地图节点失败:', error)
    res.status(500).json({ success: false, message: '创建节点失败' })
  }
})

// 更新成长地图节点
app.put('/api/projects/:projectId/growth-map/:nodeId', authenticateToken, async (req, res) => {
  try {
    const { projectId, nodeId } = req.params
    const { title, description, type, content_id, task_id } = req.body
    
    // 验证管理员权限
    if (!['super_admin', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ success: false, message: '权限不足' })
    }
    
    // 模拟更新节点
    const updatedNode = {
      id: parseInt(nodeId),
      title,
      description,
      type,
      content_id: content_id || null,
      task_id: task_id || null
    }
    
    res.json({ success: true, node: updatedNode })
  } catch (error) {
    console.error('更新成长地图节点失败:', error)
    res.status(500).json({ success: false, message: '更新节点失败' })
  }
})

// 删除成长地图节点
app.delete('/api/projects/:projectId/growth-map/:nodeId', authenticateToken, async (req, res) => {
  try {
    const { projectId, nodeId } = req.params
    
    // 验证管理员权限
    if (!['super_admin', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ success: false, message: '权限不足' })
    }
    
    // 模拟删除节点
    res.json({ success: true, message: '节点删除成功' })
  } catch (error) {
    console.error('删除成长地图节点失败:', error)
    res.status(500).json({ success: false, message: '删除节点失败' })
  }
})

// 获取用户成长数据
app.get('/api/growth/stats', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id
    
    // 模拟用户成长统计数据
    const stats = {
      completedTasks: 12,
      inProgressTasks: 3,
      studiedContents: 25,
      averageScore: 87,
      totalStudyTime: 156, // 小时
      streakDays: 7, // 连续学习天数
      badges: [
        {
          id: 1,
          name: '初学者',
          description: '完成第一个任务',
          earned: true,
          earnedDate: '2024-01-15'
        },
        {
          id: 2,
          name: '勤奋学习者',
          description: '连续学习7天',
          earned: true,
          earnedDate: '2024-01-22'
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
      ],
      milestones: [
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
      ],
      weeklyStudyTime: [2.5, 3.2, 1.8, 4.1, 2.9, 3.5, 2.2], // 一周每天的学习时长
      skillDistribution: [
        { name: '已掌握', value: 35 },
        { name: '学习中', value: 25 },
        { name: '待学习', value: 15 }
      ]
    }
    
    res.json({ success: true, stats })
  } catch (error) {
    console.error('获取成长数据失败:', error)
    res.status(500).json({ success: false, message: '获取成长数据失败' })
  }
})

// 内容管理API
// 获取内容列表
app.get('/api/contents', authenticateToken, (req, res) => {
    try {
        const { projectId } = req.query;
        let filteredContents = contents;
        
        // 如果指定了项目ID，只返回该项目的内容
        if (projectId) {
            filteredContents = contents.filter(c => c.projectId === parseInt(projectId));
        }
        
        res.json({ success: true, contents: filteredContents });
    } catch (err) {
        console.error('获取内容列表错误:', err);
        res.status(500).json({ error: '服务器内部错误' });
    }
});

// 创建内容
app.post('/api/contents', authenticateToken, (req, res) => {
    try {
        const { title, content, projectId, type = 'text' } = req.body;
        
        if (!title || !content || !projectId) {
            return res.status(400).json({ success: false, error: '标题、内容和项目ID不能为空' });
        }
        
        // 验证项目是否存在
        const projects = readProjects();
        const project = projects.find(p => p.id === parseInt(projectId));
        if (!project) {
            return res.status(404).json({ success: false, error: '项目不存在' });
        }
        
        const newContent = {
            id: contents.length + 1,
            title,
            content,
            type,
            projectId: parseInt(projectId),
            createdBy: req.user.userId,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            views: 0,
            likes: 0
        };
        
        contents.push(newContent);
        res.json({ success: true, data: newContent, message: '内容创建成功' });
    } catch (err) {
        console.error('创建内容错误:', err);
        res.status(500).json({ error: '服务器内部错误' });
    }
});

// 更新内容
app.put('/api/contents/:id', authenticateToken, (req, res) => {
    try {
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
    } catch (err) {
        console.error('更新内容错误:', err);
        res.status(500).json({ error: '服务器内部错误' });
    }
});

// 删除内容
app.delete('/api/contents/:id', authenticateToken, (req, res) => {
    try {
        const contentId = parseInt(req.params.id);
        const contentIndex = contents.findIndex(c => c.id === contentId);
        
        if (contentIndex === -1) {
            return res.status(404).json({ success: false, error: '内容不存在' });
        }
        
        contents.splice(contentIndex, 1);
        res.json({ success: true, message: '内容删除成功' });
    } catch (err) {
        console.error('删除内容错误:', err);
        res.status(500).json({ error: '服务器内部错误' });
    }
});

// CDN管理API
// 获取CDN统计信息
app.get('/api/cdn/stats', authenticateToken, async (req, res) => {
    try {
        if (req.user.role !== 'super_admin') {
            return res.status(403).json({ success: false, error: '权限不足' });
        }
        
        const stats = await getCDNStats();
        res.json({ success: true, data: stats });
    } catch (error) {
        console.error('获取CDN统计失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 预热CDN缓存
app.post('/api/cdn/preheat', authenticateToken, async (req, res) => {
    try {
        if (req.user.role !== 'super_admin') {
            return res.status(403).json({ success: false, error: '权限不足' });
        }
        
        const { urls } = req.body;
        if (!urls || !Array.isArray(urls)) {
            return res.status(400).json({ success: false, error: 'URLs参数必须是数组' });
        }
        
        const result = await preheatCDNCache(urls);
        res.json({ success: true, data: result });
    } catch (error) {
        console.error('预热CDN缓存失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 清除CDN缓存
app.post('/api/cdn/purge', authenticateToken, async (req, res) => {
    try {
        if (req.user.role !== 'super_admin') {
            return res.status(403).json({ success: false, error: '权限不足' });
        }
        
        const { urls } = req.body;
        if (!urls || !Array.isArray(urls)) {
            return res.status(400).json({ success: false, error: 'URLs参数必须是数组' });
        }
        
        const result = await purgeCDNCache(urls);
        res.json({ success: true, data: result });
    } catch (error) {
        console.error('清除CDN缓存失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 生成CDN URL
app.post('/api/cdn/generate-url', authenticateToken, async (req, res) => {
    try {
        const { originalUrl, options = {} } = req.body;
        if (!originalUrl) {
            return res.status(400).json({ success: false, error: '原始URL不能为空' });
        }
        
        const userLocation = detectUserLocation(req);
        const cdnUrl = generateCDNUrl(originalUrl, { ...options, userLocation });
        
        res.json({ 
            success: true, 
            data: { 
                originalUrl, 
                cdnUrl, 
                userLocation 
            } 
        });
    } catch (error) {
        console.error('生成CDN URL失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 启动服务器
app.listen(PORT, () => {
    console.log(`认证服务器运行在 http://localhost:${PORT}`);
    console.log('可用的API端点:');
    console.log('- POST /api/auth/login - 用户登录');
    console.log('- POST /api/auth/register - 用户注册');
    console.log('- GET /api/auth/me - 获取当前用户信息');
    console.log('- GET /api/users - 获取所有用户（超级管理员）');
    console.log('- POST /api/projects - 创建项目（超级管理员）');
    console.log('- GET /api/projects - 获取所有项目');
    console.log('- GET /api/projects/:id - 获取项目详情');
    console.log('- POST /api/upload - 文件上传');
    console.log('- GET /api/contents - 获取内容列表');
    console.log('- POST /api/contents - 创建内容');
    console.log('- PUT /api/contents/:id - 更新内容');
    console.log('- DELETE /api/contents/:id - 删除内容');
    console.log('- GET /api/projects/:projectId/growth-map - 获取成长地图');
    console.log('- POST /api/projects/:projectId/growth-map - 创建成长地图节点');
    console.log('- PUT /api/projects/:projectId/growth-map/:nodeId - 更新成长地图节点');
    console.log('- DELETE /api/projects/:projectId/growth-map/:nodeId - 删除成长地图节点');
    console.log('- GET /api/growth/stats - 获取用户成长数据');
    console.log('- GET /api/cdn/stats - 获取CDN统计信息');
    console.log('- POST /api/cdn/preheat - 预热CDN缓存');
    console.log('- POST /api/cdn/purge - 清除CDN缓存');
    console.log('- POST /api/cdn/generate-url - 生成CDN URL');
});