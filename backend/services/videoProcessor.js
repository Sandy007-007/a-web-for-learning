// 视频处理服务
const ffmpeg = require('fluent-ffmpeg');
const path = require('path');
const fs = require('fs');
const { promisify } = require('util');

// 设置 FFmpeg 路径（需要安装 FFmpeg）
// ffmpeg.setFfmpegPath('/path/to/ffmpeg'); // 根据系统配置

// 视频处理配置
const VIDEO_CONFIG = {
  // 压缩质量配置
  quality: {
    low: {
      videoBitrate: '500k',
      audioBitrate: '64k',
      resolution: '480x360',
      fps: 24
    },
    medium: {
      videoBitrate: '1000k',
      audioBitrate: '128k',
      resolution: '854x480',
      fps: 30
    },
    high: {
      videoBitrate: '2000k',
      audioBitrate: '192k',
      resolution: '1280x720',
      fps: 30
    },
    ultra: {
      videoBitrate: '4000k',
      audioBitrate: '256k',
      resolution: '1920x1080',
      fps: 60
    }
  },
  
  // 支持的输入格式
  supportedFormats: ['mp4', 'avi', 'mov', 'wmv', 'flv', 'webm', 'mkv', '3gp'],
  
  // 输出格式
  outputFormat: 'mp4',
  
  // 缩略图配置
  thumbnail: {
    width: 320,
    height: 180,
    count: 3, // 生成3张缩略图
    timestamps: ['10%', '50%', '90%'] // 在视频的10%、50%、90%位置截图
  }
};

// 创建输出目录
function ensureOutputDir(outputPath) {
  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

// 获取视频信息
function getVideoInfo(inputPath) {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(inputPath, (err, metadata) => {
      if (err) {
        reject(err);
      } else {
        const videoStream = metadata.streams.find(stream => stream.codec_type === 'video');
        const audioStream = metadata.streams.find(stream => stream.codec_type === 'audio');
        
        resolve({
          duration: metadata.format.duration,
          size: metadata.format.size,
          bitrate: metadata.format.bit_rate,
          video: videoStream ? {
            codec: videoStream.codec_name,
            width: videoStream.width,
            height: videoStream.height,
            fps: eval(videoStream.r_frame_rate),
            bitrate: videoStream.bit_rate
          } : null,
          audio: audioStream ? {
            codec: audioStream.codec_name,
            bitrate: audioStream.bit_rate,
            sampleRate: audioStream.sample_rate
          } : null
        });
      }
    });
  });
}

// 压缩视频
function compressVideo(inputPath, outputPath, quality = 'medium', onProgress = null) {
  return new Promise((resolve, reject) => {
    ensureOutputDir(outputPath);
    
    const config = VIDEO_CONFIG.quality[quality] || VIDEO_CONFIG.quality.medium;
    
    let command = ffmpeg(inputPath)
      .videoBitrate(config.videoBitrate)
      .audioBitrate(config.audioBitrate)
      .fps(config.fps)
      .format(VIDEO_CONFIG.outputFormat)
      .videoCodec('libx264')
      .audioCodec('aac')
      .addOptions([
        '-preset fast',
        '-crf 23',
        '-movflags +faststart' // 优化网络播放
      ]);
    
    // 设置分辨率（如果需要）
    if (config.resolution) {
      command = command.size(config.resolution);
    }
    
    // 进度回调
    if (onProgress) {
      command.on('progress', (progress) => {
        onProgress({
          percent: progress.percent,
          currentTime: progress.timemark,
          targetSize: progress.targetSize
        });
      });
    }
    
    command
      .on('end', () => {
        resolve({
          success: true,
          outputPath: outputPath,
          message: '视频压缩完成'
        });
      })
      .on('error', (err) => {
        reject({
          success: false,
          error: err.message
        });
      })
      .save(outputPath);
  });
}

// 生成缩略图
function generateThumbnails(inputPath, outputDir, options = {}) {
  return new Promise(async (resolve, reject) => {
    try {
      ensureOutputDir(outputDir);
      
      const config = { ...VIDEO_CONFIG.thumbnail, ...options };
      const videoInfo = await getVideoInfo(inputPath);
      const duration = videoInfo.duration;
      
      const thumbnails = [];
      
      for (let i = 0; i < config.count; i++) {
        const timestamp = config.timestamps[i];
        let timeInSeconds;
        
        if (typeof timestamp === 'string' && timestamp.includes('%')) {
          const percent = parseInt(timestamp) / 100;
          timeInSeconds = duration * percent;
        } else {
          timeInSeconds = parseFloat(timestamp);
        }
        
        const outputPath = path.join(outputDir, `thumbnail_${i + 1}.jpg`);
        
        await new Promise((resolveThumb, rejectThumb) => {
          ffmpeg(inputPath)
            .seekInput(timeInSeconds)
            .frames(1)
            .size(`${config.width}x${config.height}`)
            .format('image2')
            .on('end', () => resolveThumb())
            .on('error', (err) => rejectThumb(err))
            .save(outputPath);
        });
        
        thumbnails.push({
          path: outputPath,
          timestamp: timeInSeconds,
          width: config.width,
          height: config.height
        });
      }
      
      resolve({
        success: true,
        thumbnails: thumbnails
      });
    } catch (error) {
      reject({
        success: false,
        error: error.message
      });
    }
  });
}

// 转换视频格式
function convertVideoFormat(inputPath, outputPath, targetFormat = 'mp4') {
  return new Promise((resolve, reject) => {
    ensureOutputDir(outputPath);
    
    ffmpeg(inputPath)
      .format(targetFormat)
      .videoCodec('libx264')
      .audioCodec('aac')
      .addOptions([
        '-preset fast',
        '-movflags +faststart'
      ])
      .on('end', () => {
        resolve({
          success: true,
          outputPath: outputPath,
          format: targetFormat
        });
      })
      .on('error', (err) => {
        reject({
          success: false,
          error: err.message
        });
      })
      .save(outputPath);
  });
}

// 智能处理视频（根据文件大小和质量自动选择处理方式）
async function smartProcessVideo(inputPath, outputDir, options = {}) {
  try {
    const videoInfo = await getVideoInfo(inputPath);
    const fileSizeGB = videoInfo.size / (1024 * 1024 * 1024);
    
    let quality = 'medium';
    let shouldCompress = false;
    
    // 根据文件大小智能选择处理策略
    if (fileSizeGB > 2) {
      quality = 'low';
      shouldCompress = true;
    } else if (fileSizeGB > 1) {
      quality = 'medium';
      shouldCompress = true;
    } else if (fileSizeGB > 0.5) {
      quality = 'high';
      shouldCompress = false; // 文件不大，保持原质量
    }
    
    const baseName = path.basename(inputPath, path.extname(inputPath));
    const outputPath = path.join(outputDir, `${baseName}_processed.mp4`);
    const thumbnailDir = path.join(outputDir, 'thumbnails', baseName);
    
    const results = {
      originalInfo: videoInfo,
      processed: null,
      thumbnails: null
    };
    
    // 处理视频
    if (shouldCompress) {
      results.processed = await compressVideo(inputPath, outputPath, quality, options.onProgress);
    } else {
      // 只转换格式，不压缩
      results.processed = await convertVideoFormat(inputPath, outputPath);
    }
    
    // 生成缩略图
    try {
      results.thumbnails = await generateThumbnails(inputPath, thumbnailDir);
    } catch (thumbError) {
      console.warn('缩略图生成失败:', thumbError);
      results.thumbnails = { success: false, error: thumbError.message };
    }
    
    return {
      success: true,
      results: results,
      quality: quality,
      compressed: shouldCompress
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

// 批量处理视频
async function batchProcessVideos(inputPaths, outputDir, options = {}) {
  const results = [];
  
  for (const inputPath of inputPaths) {
    try {
      const result = await smartProcessVideo(inputPath, outputDir, options);
      results.push({
        inputPath: inputPath,
        ...result
      });
    } catch (error) {
      results.push({
        inputPath: inputPath,
        success: false,
        error: error.message
      });
    }
  }
  
  return results;
}

// 清理临时文件
function cleanupTempFiles(filePaths) {
  filePaths.forEach(filePath => {
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch (error) {
      console.warn(`清理临时文件失败: ${filePath}`, error);
    }
  });
}

module.exports = {
  getVideoInfo,
  compressVideo,
  generateThumbnails,
  convertVideoFormat,
  smartProcessVideo,
  batchProcessVideos,
  cleanupTempFiles,
  VIDEO_CONFIG
};