// 分片上传服务
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { promisify } = require('util');

// 分片上传配置
const CHUNK_CONFIG = {
  chunkSize: 5 * 1024 * 1024, // 5MB per chunk
  maxChunks: 1000, // 最大分片数
  tempDir: path.join(__dirname, '../temp/chunks'),
  maxConcurrentUploads: 3, // 最大并发上传数
  chunkTimeout: 30 * 1000, // 30秒超时
  cleanupInterval: 60 * 60 * 1000, // 1小时清理一次临时文件
};

// 上传会话存储
const uploadSessions = new Map();

// 确保临时目录存在
function ensureTempDir() {
  if (!fs.existsSync(CHUNK_CONFIG.tempDir)) {
    fs.mkdirSync(CHUNK_CONFIG.tempDir, { recursive: true });
  }
}

// 生成上传会话ID
function generateSessionId() {
  return crypto.randomBytes(16).toString('hex');
}

// 计算文件MD5
function calculateMD5(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('md5');
    const stream = fs.createReadStream(filePath);
    
    stream.on('data', (data) => {
      hash.update(data);
    });
    
    stream.on('end', () => {
      resolve(hash.digest('hex'));
    });
    
    stream.on('error', (error) => {
      reject(error);
    });
  });
}

// 初始化分片上传
function initializeChunkedUpload(fileInfo, userId) {
  const sessionId = generateSessionId();
  const totalChunks = Math.ceil(fileInfo.size / CHUNK_CONFIG.chunkSize);
  
  if (totalChunks > CHUNK_CONFIG.maxChunks) {
    throw new Error(`文件过大，分片数量超过限制 ${CHUNK_CONFIG.maxChunks}`);
  }
  
  const session = {
    sessionId: sessionId,
    userId: userId,
    fileName: fileInfo.originalname,
    fileSize: fileInfo.size,
    mimeType: fileInfo.mimetype,
    totalChunks: totalChunks,
    chunkSize: CHUNK_CONFIG.chunkSize,
    uploadedChunks: new Set(),
    chunkHashes: new Map(), // 存储每个分片的hash
    createdAt: new Date(),
    lastActivity: new Date(),
    status: 'initialized',
    tempDir: path.join(CHUNK_CONFIG.tempDir, sessionId)
  };
  
  // 创建会话临时目录
  if (!fs.existsSync(session.tempDir)) {
    fs.mkdirSync(session.tempDir, { recursive: true });
  }
  
  uploadSessions.set(sessionId, session);
  
  return {
    sessionId: sessionId,
    totalChunks: totalChunks,
    chunkSize: CHUNK_CONFIG.chunkSize,
    maxConcurrentUploads: CHUNK_CONFIG.maxConcurrentUploads
  };
}

// 上传单个分片
function uploadChunk(sessionId, chunkIndex, chunkBuffer, chunkHash) {
  return new Promise((resolve, reject) => {
    const session = uploadSessions.get(sessionId);
    
    if (!session) {
      return reject(new Error('上传会话不存在'));
    }
    
    if (chunkIndex >= session.totalChunks) {
      return reject(new Error('分片索引超出范围'));
    }
    
    // 验证分片hash
    const calculatedHash = crypto.createHash('md5').update(chunkBuffer).digest('hex');
    if (chunkHash && calculatedHash !== chunkHash) {
      return reject(new Error('分片数据校验失败'));
    }
    
    const chunkPath = path.join(session.tempDir, `chunk_${chunkIndex}`);
    
    fs.writeFile(chunkPath, chunkBuffer, (error) => {
      if (error) {
        return reject(error);
      }
      
      // 更新会话状态
      session.uploadedChunks.add(chunkIndex);
      session.chunkHashes.set(chunkIndex, calculatedHash);
      session.lastActivity = new Date();
      
      const progress = (session.uploadedChunks.size / session.totalChunks) * 100;
      
      resolve({
        chunkIndex: chunkIndex,
        uploaded: true,
        progress: Math.round(progress * 100) / 100,
        uploadedChunks: session.uploadedChunks.size,
        totalChunks: session.totalChunks
      });
    });
  });
}

// 检查上传状态
function getUploadStatus(sessionId) {
  const session = uploadSessions.get(sessionId);
  
  if (!session) {
    return {
      exists: false,
      error: '上传会话不存在'
    };
  }
  
  const progress = (session.uploadedChunks.size / session.totalChunks) * 100;
  const missingChunks = [];
  
  for (let i = 0; i < session.totalChunks; i++) {
    if (!session.uploadedChunks.has(i)) {
      missingChunks.push(i);
    }
  }
  
  return {
    exists: true,
    sessionId: sessionId,
    fileName: session.fileName,
    fileSize: session.fileSize,
    totalChunks: session.totalChunks,
    uploadedChunks: session.uploadedChunks.size,
    progress: Math.round(progress * 100) / 100,
    missingChunks: missingChunks,
    status: session.status,
    createdAt: session.createdAt,
    lastActivity: session.lastActivity
  };
}

// 合并分片文件
function mergeChunks(sessionId, outputPath) {
  return new Promise(async (resolve, reject) => {
    const session = uploadSessions.get(sessionId);
    
    if (!session) {
      return reject(new Error('上传会话不存在'));
    }
    
    if (session.uploadedChunks.size !== session.totalChunks) {
      return reject(new Error('分片上传未完成'));
    }
    
    try {
      // 确保输出目录存在
      const outputDir = path.dirname(outputPath);
      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
      }
      
      const writeStream = fs.createWriteStream(outputPath);
      
      // 按顺序合并分片
      for (let i = 0; i < session.totalChunks; i++) {
        const chunkPath = path.join(session.tempDir, `chunk_${i}`);
        
        if (!fs.existsSync(chunkPath)) {
          throw new Error(`分片文件不存在: chunk_${i}`);
        }
        
        const chunkData = fs.readFileSync(chunkPath);
        writeStream.write(chunkData);
      }
      
      writeStream.end();
      
      writeStream.on('finish', async () => {
        try {
          // 验证合并后的文件
          const stats = fs.statSync(outputPath);
          if (stats.size !== session.fileSize) {
            throw new Error('合并后文件大小不匹配');
          }
          
          // 计算文件MD5
          const fileMD5 = await calculateMD5(outputPath);
          
          // 更新会话状态
          session.status = 'completed';
          session.outputPath = outputPath;
          session.fileMD5 = fileMD5;
          
          resolve({
            success: true,
            outputPath: outputPath,
            fileSize: stats.size,
            fileMD5: fileMD5,
            sessionId: sessionId
          });
          
          // 清理临时文件
          setTimeout(() => {
            cleanupSession(sessionId);
          }, 5000); // 5秒后清理
          
        } catch (error) {
          reject(error);
        }
      });
      
      writeStream.on('error', (error) => {
        reject(error);
      });
      
    } catch (error) {
      reject(error);
    }
  });
}

// 清理上传会话
function cleanupSession(sessionId) {
  const session = uploadSessions.get(sessionId);
  
  if (session && fs.existsSync(session.tempDir)) {
    try {
      // 删除临时目录及其内容
      fs.rmSync(session.tempDir, { recursive: true, force: true });
    } catch (error) {
      console.warn(`清理会话临时文件失败: ${sessionId}`, error);
    }
  }
  
  uploadSessions.delete(sessionId);
}

// 取消上传
function cancelUpload(sessionId) {
  const session = uploadSessions.get(sessionId);
  
  if (session) {
    session.status = 'cancelled';
    cleanupSession(sessionId);
    return { success: true, message: '上传已取消' };
  }
  
  return { success: false, message: '上传会话不存在' };
}

// 恢复上传（断点续传）
function resumeUpload(sessionId) {
  const session = uploadSessions.get(sessionId);
  
  if (!session) {
    return {
      success: false,
      error: '上传会话不存在'
    };
  }
  
  // 检查临时目录中已存在的分片
  const existingChunks = new Set();
  
  if (fs.existsSync(session.tempDir)) {
    const files = fs.readdirSync(session.tempDir);
    files.forEach(file => {
      const match = file.match(/^chunk_(\d+)$/);
      if (match) {
        const chunkIndex = parseInt(match[1]);
        existingChunks.add(chunkIndex);
      }
    });
  }
  
  // 更新会话状态
  session.uploadedChunks = existingChunks;
  session.status = 'resumed';
  session.lastActivity = new Date();
  
  return getUploadStatus(sessionId);
}

// 定期清理过期会话
function cleanupExpiredSessions() {
  const now = new Date();
  const expiredSessions = [];
  
  uploadSessions.forEach((session, sessionId) => {
    const timeSinceLastActivity = now - session.lastActivity;
    
    // 清理超过1小时无活动的会话
    if (timeSinceLastActivity > 60 * 60 * 1000) {
      expiredSessions.push(sessionId);
    }
  });
  
  expiredSessions.forEach(sessionId => {
    console.log(`清理过期上传会话: ${sessionId}`);
    cleanupSession(sessionId);
  });
  
  return expiredSessions.length;
}

// 获取所有活跃会话
function getActiveSessions(userId = null) {
  const sessions = [];
  
  uploadSessions.forEach((session, sessionId) => {
    if (!userId || session.userId === userId) {
      sessions.push({
        sessionId: sessionId,
        fileName: session.fileName,
        fileSize: session.fileSize,
        progress: (session.uploadedChunks.size / session.totalChunks) * 100,
        status: session.status,
        createdAt: session.createdAt,
        lastActivity: session.lastActivity
      });
    }
  });
  
  return sessions;
}

// 初始化服务
function initializeService() {
  ensureTempDir();
  
  // 启动定期清理
  setInterval(cleanupExpiredSessions, CHUNK_CONFIG.cleanupInterval);
  
  console.log('分片上传服务已启动');
}

module.exports = {
  initializeChunkedUpload,
  uploadChunk,
  getUploadStatus,
  mergeChunks,
  cleanupSession,
  cancelUpload,
  resumeUpload,
  getActiveSessions,
  initializeService,
  CHUNK_CONFIG
};