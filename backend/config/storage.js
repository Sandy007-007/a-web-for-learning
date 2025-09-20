// 云存储配置
const OSS = require('ali-oss');
const AWS = require('aws-sdk');
const path = require('path');
const fs = require('fs');

// 阿里云OSS配置（国内用户）
const ossConfig = {
  region: process.env.OSS_REGION || 'oss-cn-hangzhou',
  accessKeyId: process.env.OSS_ACCESS_KEY_ID || '',
  accessKeySecret: process.env.OSS_ACCESS_KEY_SECRET || '',
  bucket: process.env.OSS_BUCKET || 'learning-platform-videos',
  endpoint: process.env.OSS_ENDPOINT || 'https://oss-cn-hangzhou.aliyuncs.com'
};

// AWS S3配置（海外用户）
const s3Config = {
  accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
  region: process.env.AWS_REGION || 'us-west-2',
  bucket: process.env.S3_BUCKET || 'learning-platform-global'
};

// 初始化客户端
let ossClient = null;
let s3Client = null;

try {
  if (ossConfig.accessKeyId && ossConfig.accessKeySecret) {
    ossClient = new OSS(ossConfig);
  }
} catch (error) {
  console.warn('阿里云OSS初始化失败:', error.message);
}

try {
  if (s3Config.accessKeyId && s3Config.secretAccessKey) {
    AWS.config.update({
      accessKeyId: s3Config.accessKeyId,
      secretAccessKey: s3Config.secretAccessKey,
      region: s3Config.region
    });
    s3Client = new AWS.S3();
  }
} catch (error) {
  console.warn('AWS S3初始化失败:', error.message);
}

// 检测用户地理位置（简单实现）
function detectUserRegion(req) {
  const ip = req.ip || req.connection.remoteAddress;
  const userAgent = req.get('User-Agent') || '';
  
  // 简单的地理位置检测逻辑
  // 实际项目中应该使用专业的IP地理位置服务
  const chineseIpPattern = /^(1[0-9]|2[0-4]|27|36|42|49|58|59|60|61|101|103|106|110|111|112|113|114|115|116|117|118|119|120|121|122|123|124|125|126|127|139|140|144|150|153|157|161|163|171|175|180|182|183|202|203|210|211|218|219|220|221|222|223)\./;
  
  if (chineseIpPattern.test(ip) || userAgent.includes('zh-CN')) {
    return 'china';
  }
  return 'global';
}

// 上传文件到云存储
async function uploadToCloud(file, options = {}) {
  const { userRegion = 'global', folder = 'videos' } = options;
  const fileName = `${folder}/${Date.now()}-${Math.random().toString(36).substr(2, 9)}${path.extname(file.originalname)}`;
  
  try {
    // 优先使用对应地区的存储服务
    if (userRegion === 'china' && ossClient) {
      const result = await ossClient.put(fileName, file.buffer);
      return {
        success: true,
        url: result.url,
        cdnUrl: `https://${ossConfig.bucket}.oss-accelerate.aliyuncs.com/${fileName}`,
        provider: 'oss',
        key: fileName
      };
    } else if (s3Client) {
      const params = {
        Bucket: s3Config.bucket,
        Key: fileName,
        Body: file.buffer,
        ContentType: file.mimetype,
        ACL: 'public-read'
      };
      
      const result = await s3Client.upload(params).promise();
      return {
        success: true,
        url: result.Location,
        cdnUrl: `https://d1234567890.cloudfront.net/${fileName}`, // CloudFront CDN
        provider: 's3',
        key: fileName
      };
    } else {
      throw new Error('没有可用的云存储服务');
    }
  } catch (error) {
    console.error('云存储上传失败:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// 删除云存储文件
async function deleteFromCloud(key, provider) {
  try {
    if (provider === 'oss' && ossClient) {
      await ossClient.delete(key);
    } else if (provider === 's3' && s3Client) {
      await s3Client.deleteObject({
        Bucket: s3Config.bucket,
        Key: key
      }).promise();
    }
    return { success: true };
  } catch (error) {
    console.error('删除云存储文件失败:', error);
    return { success: false, error: error.message };
  }
}

// 获取最佳访问URL
function getBestUrl(fileInfo, userRegion) {
  if (!fileInfo) return null;
  
  // 根据用户地区返回最佳URL
  if (userRegion === 'china' && fileInfo.provider === 'oss') {
    return fileInfo.cdnUrl || fileInfo.url;
  } else if (userRegion === 'global' && fileInfo.provider === 's3') {
    return fileInfo.cdnUrl || fileInfo.url;
  }
  
  // 回退到原始URL
  return fileInfo.url;
}

module.exports = {
  uploadToCloud,
  deleteFromCloud,
  detectUserRegion,
  getBestUrl,
  ossClient,
  s3Client
};