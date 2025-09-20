// CDN配置和多地域访问优化
const geoip = require('geoip-lite');

// CDN配置
const CDN_CONFIG = {
    // 阿里云CDN（主要服务中国大陆）
    aliyun: {
        domain: 'your-domain.alicdn.com',
        regions: ['CN'],
        endpoints: {
            'cn-beijing': 'https://beijing.your-domain.alicdn.com',
            'cn-shanghai': 'https://shanghai.your-domain.alicdn.com',
            'cn-shenzhen': 'https://shenzhen.your-domain.alicdn.com'
        }
    },
    // CloudFlare CDN（全球）
    cloudflare: {
        domain: 'your-domain.cloudflare.com',
        regions: ['US', 'EU', 'AP'],
        endpoints: {
            'global': 'https://your-domain.cloudflare.com'
        }
    },
    // AWS CloudFront（海外优化）
    aws: {
        domain: 'your-domain.cloudfront.net',
        regions: ['US', 'EU', 'AP', 'SA'],
        endpoints: {
            'us-east-1': 'https://us-east.your-domain.cloudfront.net',
            'eu-west-1': 'https://eu-west.your-domain.cloudfront.net',
            'ap-southeast-1': 'https://ap-southeast.your-domain.cloudfront.net'
        }
    }
};

// 地域映射
const REGION_MAPPING = {
    'CN': 'china',
    'US': 'america',
    'CA': 'america',
    'GB': 'europe',
    'DE': 'europe',
    'FR': 'europe',
    'JP': 'asia',
    'KR': 'asia',
    'SG': 'asia',
    'AU': 'oceania',
    'BR': 'america',
    'IN': 'asia'
};

/**
 * 检测用户地理位置
 * @param {Object} req - Express请求对象
 * @returns {Object} 地理位置信息
 */
function detectUserLocation(req) {
    // 获取真实IP地址
    const ip = req.headers['x-forwarded-for'] || 
               req.headers['x-real-ip'] || 
               req.connection.remoteAddress || 
               req.socket.remoteAddress ||
               (req.connection.socket ? req.connection.socket.remoteAddress : null) ||
               req.ip;
    
    // 处理IPv6映射的IPv4地址
    const cleanIP = ip.replace(/^::ffff:/, '');
    
    // 本地开发环境处理
    if (cleanIP === '127.0.0.1' || cleanIP === 'localhost' || cleanIP === '::1') {
        return {
            ip: cleanIP,
            country: 'CN', // 默认中国
            region: 'china',
            city: 'Local',
            timezone: 'Asia/Shanghai'
        };
    }
    
    // 使用geoip-lite进行地理位置检测
    const geo = geoip.lookup(cleanIP);
    
    if (!geo) {
        return {
            ip: cleanIP,
            country: 'CN', // 默认中国
            region: 'china',
            city: 'Unknown',
            timezone: 'Asia/Shanghai'
        };
    }
    
    return {
        ip: cleanIP,
        country: geo.country,
        region: REGION_MAPPING[geo.country] || 'global',
        city: geo.city,
        timezone: geo.timezone,
        coordinates: geo.ll
    };
}

/**
 * 选择最佳CDN提供商
 * @param {Object} location - 用户地理位置
 * @returns {Object} CDN配置
 */
function selectBestCDN(location) {
    const { country, region } = location;
    
    // 中国大陆用户优先使用阿里云CDN
    if (country === 'CN') {
        return {
            provider: 'aliyun',
            config: CDN_CONFIG.aliyun,
            endpoint: CDN_CONFIG.aliyun.endpoints['cn-shanghai'] // 默认上海节点
        };
    }
    
    // 其他地区优先使用CloudFlare
    return {
        provider: 'cloudflare',
        config: CDN_CONFIG.cloudflare,
        endpoint: CDN_CONFIG.cloudflare.endpoints['global']
    };
}

/**
 * 生成CDN优化的URL
 * @param {string} originalUrl - 原始文件URL
 * @param {Object} location - 用户地理位置
 * @param {Object} options - 优化选项
 * @returns {string} 优化后的CDN URL
 */
function generateCDNUrl(originalUrl, location, options = {}) {
    const cdnInfo = selectBestCDN(location);
    const { endpoint } = cdnInfo;
    
    // 提取文件路径
    const urlPath = originalUrl.replace(/^https?:\/\/[^\/]+/, '');
    
    // 构建CDN URL
    let cdnUrl = `${endpoint}${urlPath}`;
    
    // 添加优化参数
    const params = new URLSearchParams();
    
    // 图片优化
    if (options.imageOptimization && isImageFile(originalUrl)) {
        if (options.width) params.append('w', options.width);
        if (options.height) params.append('h', options.height);
        if (options.quality) params.append('q', options.quality);
        if (options.format) params.append('f', options.format);
        params.append('auto', 'compress');
    }
    
    // 视频优化
    if (options.videoOptimization && isVideoFile(originalUrl)) {
        if (options.videoQuality) params.append('vq', options.videoQuality);
        if (options.videoBitrate) params.append('vb', options.videoBitrate);
    }
    
    // 缓存控制
    if (options.cacheControl) {
        params.append('cache', options.cacheControl);
    }
    
    // 添加参数到URL
    if (params.toString()) {
        cdnUrl += `?${params.toString()}`;
    }
    
    return cdnUrl;
}

/**
 * 检查是否为图片文件
 * @param {string} url - 文件URL
 * @returns {boolean}
 */
function isImageFile(url) {
    const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.bmp'];
    return imageExtensions.some(ext => url.toLowerCase().includes(ext));
}

/**
 * 检查是否为视频文件
 * @param {string} url - 文件URL
 * @returns {boolean}
 */
function isVideoFile(url) {
    const videoExtensions = ['.mp4', '.avi', '.mov', '.wmv', '.flv', '.webm', '.mkv'];
    return videoExtensions.some(ext => url.toLowerCase().includes(ext));
}

/**
 * 预热CDN缓存
 * @param {Array} urls - 需要预热的URL列表
 * @param {string} provider - CDN提供商
 * @returns {Promise<Object>} 预热结果
 */
async function preheatCDNCache(urls, provider = 'cloudflare') {
    try {
        // 这里需要根据具体CDN提供商的API进行实现
        // 示例：CloudFlare缓存预热
        if (provider === 'cloudflare') {
            // 实际实现需要CloudFlare API密钥
            console.log('预热CloudFlare缓存:', urls);
        }
        
        // 示例：阿里云CDN预热
        if (provider === 'aliyun') {
            // 实际实现需要阿里云API密钥
            console.log('预热阿里云CDN缓存:', urls);
        }
        
        return {
            success: true,
            message: `成功预热 ${urls.length} 个文件的CDN缓存`,
            provider,
            urls
        };
    } catch (error) {
        console.error('CDN缓存预热失败:', error);
        return {
            success: false,
            error: error.message
        };
    }
}

/**
 * 清除CDN缓存
 * @param {Array} urls - 需要清除缓存的URL列表
 * @param {string} provider - CDN提供商
 * @returns {Promise<Object>} 清除结果
 */
async function purgeCDNCache(urls, provider = 'cloudflare') {
    try {
        // 这里需要根据具体CDN提供商的API进行实现
        console.log(`清除${provider}缓存:`, urls);
        
        return {
            success: true,
            message: `成功清除 ${urls.length} 个文件的CDN缓存`,
            provider,
            urls
        };
    } catch (error) {
        console.error('CDN缓存清除失败:', error);
        return {
            success: false,
            error: error.message
        };
    }
}

/**
 * 获取CDN统计信息
 * @param {string} provider - CDN提供商
 * @param {Object} options - 查询选项
 * @returns {Promise<Object>} 统计信息
 */
async function getCDNStats(provider, options = {}) {
    try {
        // 这里需要根据具体CDN提供商的API进行实现
        const mockStats = {
            bandwidth: '1.2TB',
            requests: 1500000,
            hitRate: '95.6%',
            regions: {
                'china': '45%',
                'america': '25%',
                'europe': '20%',
                'asia': '10%'
            },
            topFiles: [
                { url: '/uploads/video1.mp4', requests: 50000 },
                { url: '/uploads/image1.jpg', requests: 30000 }
            ]
        };
        
        return {
            success: true,
            data: mockStats,
            provider
        };
    } catch (error) {
        console.error('获取CDN统计失败:', error);
        return {
            success: false,
            error: error.message
        };
    }
}

module.exports = {
    CDN_CONFIG,
    detectUserLocation,
    selectBestCDN,
    generateCDNUrl,
    preheatCDNCache,
    purgeCDNCache,
    getCDNStats,
    isImageFile,
    isVideoFile
};