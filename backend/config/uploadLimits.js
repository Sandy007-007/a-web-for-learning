// 上传限制配置
const fs = require('fs');
const path = require('path');

// 用户等级配置
const USER_TIERS = {
  free: {
    name: '免费用户',
    maxStorageSize: 1 * 1024 * 1024 * 1024, // 1GB
    maxFileSize: 100 * 1024 * 1024, // 100MB
    maxFilesPerProject: 20,
    maxVideoFiles: 5,
    allowedFormats: ['mp4', 'avi', 'mov', 'jpg', 'png', 'pdf', 'doc', 'docx']
  },
  premium: {
    name: '高级用户',
    maxStorageSize: 10 * 1024 * 1024 * 1024, // 10GB
    maxFileSize: 500 * 1024 * 1024, // 500MB
    maxFilesPerProject: 100,
    maxVideoFiles: 50,
    allowedFormats: ['mp4', 'avi', 'mov', 'wmv', 'flv', 'webm', 'jpg', 'png', 'gif', 'pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx']
  },
  enterprise: {
    name: '企业用户',
    maxStorageSize: 100 * 1024 * 1024 * 1024, // 100GB
    maxFileSize: 2 * 1024 * 1024 * 1024, // 2GB
    maxFilesPerProject: 500,
    maxVideoFiles: 200,
    allowedFormats: ['*'] // 支持所有格式
  }
};

// 项目类型限制
const PROJECT_LIMITS = {
  basic: {
    name: '基础项目',
    maxFiles: 50,
    maxStorageSize: 2 * 1024 * 1024 * 1024, // 2GB
    maxMembers: 10
  },
  advanced: {
    name: '高级项目',
    maxFiles: 200,
    maxStorageSize: 10 * 1024 * 1024 * 1024, // 10GB
    maxMembers: 50
  },
  unlimited: {
    name: '无限制项目',
    maxFiles: -1, // 无限制
    maxStorageSize: -1, // 无限制
    maxMembers: -1 // 无限制
  }
};

// 用户使用统计文件路径
const USAGE_STATS_FILE = path.join(__dirname, '../data/usage_stats.json');

// 读取用户使用统计
function readUsageStats() {
  try {
    if (fs.existsSync(USAGE_STATS_FILE)) {
      const data = fs.readFileSync(USAGE_STATS_FILE, 'utf8');
      return JSON.parse(data);
    }
  } catch (error) {
    console.error('读取使用统计失败:', error);
  }
  return {};
}

// 保存用户使用统计
function saveUsageStats(stats) {
  try {
    const dir = path.dirname(USAGE_STATS_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(USAGE_STATS_FILE, JSON.stringify(stats, null, 2));
  } catch (error) {
    console.error('保存使用统计失败:', error);
  }
}

// 获取用户当前使用情况
function getUserUsage(userId) {
  const stats = readUsageStats();
  return stats[userId] || {
    totalStorageUsed: 0,
    totalFiles: 0,
    videoFiles: 0,
    projects: {}
  };
}

// 更新用户使用统计
function updateUserUsage(userId, projectId, fileInfo, operation = 'add') {
  const stats = readUsageStats();
  
  if (!stats[userId]) {
    stats[userId] = {
      totalStorageUsed: 0,
      totalFiles: 0,
      videoFiles: 0,
      projects: {}
    };
  }
  
  if (!stats[userId].projects[projectId]) {
    stats[userId].projects[projectId] = {
      files: 0,
      storageUsed: 0,
      videoFiles: 0
    };
  }
  
  const multiplier = operation === 'add' ? 1 : -1;
  const fileSize = fileInfo.size || 0;
  const isVideo = ['mp4', 'avi', 'mov', 'wmv', 'flv', 'webm'].includes(
    path.extname(fileInfo.originalname || '').toLowerCase().slice(1)
  );
  
  // 更新总计
  stats[userId].totalStorageUsed += fileSize * multiplier;
  stats[userId].totalFiles += 1 * multiplier;
  if (isVideo) {
    stats[userId].videoFiles += 1 * multiplier;
  }
  
  // 更新项目统计
  stats[userId].projects[projectId].files += 1 * multiplier;
  stats[userId].projects[projectId].storageUsed += fileSize * multiplier;
  if (isVideo) {
    stats[userId].projects[projectId].videoFiles += 1 * multiplier;
  }
  
  // 确保数值不为负
  stats[userId].totalStorageUsed = Math.max(0, stats[userId].totalStorageUsed);
  stats[userId].totalFiles = Math.max(0, stats[userId].totalFiles);
  stats[userId].videoFiles = Math.max(0, stats[userId].videoFiles);
  stats[userId].projects[projectId].files = Math.max(0, stats[userId].projects[projectId].files);
  stats[userId].projects[projectId].storageUsed = Math.max(0, stats[userId].projects[projectId].storageUsed);
  stats[userId].projects[projectId].videoFiles = Math.max(0, stats[userId].projects[projectId].videoFiles);
  
  saveUsageStats(stats);
  return stats[userId];
}

// 检查用户上传权限
function checkUploadPermission(userId, projectId, fileInfo, userTier = 'free') {
  const userLimits = USER_TIERS[userTier] || USER_TIERS.free;
  const usage = getUserUsage(userId);
  const projectUsage = usage.projects[projectId] || { files: 0, storageUsed: 0, videoFiles: 0 };
  
  const fileSize = fileInfo.size || 0;
  const fileExt = path.extname(fileInfo.originalname || '').toLowerCase().slice(1);
  const isVideo = ['mp4', 'avi', 'mov', 'wmv', 'flv', 'webm'].includes(fileExt);
  
  // 检查文件大小
  if (fileSize > userLimits.maxFileSize) {
    return {
      allowed: false,
      reason: `文件大小超出限制，最大允许 ${Math.round(userLimits.maxFileSize / 1024 / 1024)}MB`
    };
  }
  
  // 检查总存储空间
  if (usage.totalStorageUsed + fileSize > userLimits.maxStorageSize) {
    return {
      allowed: false,
      reason: `存储空间不足，剩余 ${Math.round((userLimits.maxStorageSize - usage.totalStorageUsed) / 1024 / 1024)}MB`
    };
  }
  
  // 检查项目文件数量
  if (projectUsage.files >= userLimits.maxFilesPerProject) {
    return {
      allowed: false,
      reason: `项目文件数量已达上限 ${userLimits.maxFilesPerProject} 个`
    };
  }
  
  // 检查视频文件数量
  if (isVideo && projectUsage.videoFiles >= userLimits.maxVideoFiles) {
    return {
      allowed: false,
      reason: `项目视频文件数量已达上限 ${userLimits.maxVideoFiles} 个`
    };
  }
  
  // 检查文件格式
  if (userLimits.allowedFormats[0] !== '*' && !userLimits.allowedFormats.includes(fileExt)) {
    return {
      allowed: false,
      reason: `不支持的文件格式 .${fileExt}`
    };
  }
  
  return {
    allowed: true,
    usage: {
      current: usage,
      limits: userLimits,
      afterUpload: {
        totalStorageUsed: usage.totalStorageUsed + fileSize,
        totalFiles: usage.totalFiles + 1,
        videoFiles: usage.videoFiles + (isVideo ? 1 : 0)
      }
    }
  };
}

// 获取用户配额信息
function getUserQuota(userId, userTier = 'free') {
  const userLimits = USER_TIERS[userTier] || USER_TIERS.free;
  const usage = getUserUsage(userId);
  
  return {
    tier: userTier,
    limits: userLimits,
    usage: usage,
    remaining: {
      storage: userLimits.maxStorageSize - usage.totalStorageUsed,
      storagePercent: Math.round((usage.totalStorageUsed / userLimits.maxStorageSize) * 100)
    }
  };
}

// 清理过期统计数据
function cleanupOldStats(daysToKeep = 90) {
  // 这里可以实现清理逻辑，删除超过指定天数的统计数据
  console.log(`清理 ${daysToKeep} 天前的统计数据`);
}

module.exports = {
  USER_TIERS,
  PROJECT_LIMITS,
  checkUploadPermission,
  updateUserUsage,
  getUserUsage,
  getUserQuota,
  cleanupOldStats
};