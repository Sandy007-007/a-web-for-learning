const fs = require('fs');
const crypto = require('crypto');
const path = require('path');

// 哈希密码函数
function hashPassword(password) {
    return crypto.createHash('sha256').update(password).digest('hex');
}

// 创建用户数据文件和超级管理员账户
function createUsersAndAdmin() {
    const usersFilePath = path.join(__dirname, 'users.json');
    
    // 读取现有用户数据或创建新的
    let users = [];
    if (fs.existsSync(usersFilePath)) {
        try {
            const data = fs.readFileSync(usersFilePath, 'utf8');
            users = JSON.parse(data);
            console.log('已读取现有用户数据');
        } catch (err) {
            console.log('创建新的用户数据文件');
            users = [];
        }
    } else {
        console.log('创建新的用户数据文件');
    }
    
    // 创建超级管理员账户
    const email = 'zhanglei001@51talk.com';
    const passwordHash = hashPassword('admin123');
    
    // 检查用户是否已存在
    const existingUserIndex = users.findIndex(user => user.email === email);
    
    if (existingUserIndex !== -1) {
        // 更新现有用户为超级管理员
        users[existingUserIndex].password_hash = passwordHash;
        users[existingUserIndex].role = 'super_admin';
        console.log(`用户 ${email} 已更新为超级管理员`);
    } else {
        // 创建新的超级管理员用户
        const newUser = {
            id: users.length + 1,
            email: email,
            password_hash: passwordHash,
            role: 'super_admin',
            created_at: new Date().toISOString()
        };
        users.push(newUser);
        console.log(`超级管理员用户 ${email} 创建成功`);
    }
    
    // 创建默认超级管理员账户（如果不存在）
    const defaultEmail = 'admin@example.com';
    const defaultPasswordHash = hashPassword('admin123');
    const defaultUserIndex = users.findIndex(user => user.email === defaultEmail);
    
    if (defaultUserIndex === -1) {
        const defaultUser = {
            id: users.length + 1,
            email: defaultEmail,
            password_hash: defaultPasswordHash,
            role: 'super_admin',
            created_at: new Date().toISOString()
        };
        users.push(defaultUser);
        console.log(`默认超级管理员用户 ${defaultEmail} 创建成功`);
    }
    
    // 保存用户数据到文件
    try {
        fs.writeFileSync(usersFilePath, JSON.stringify(users, null, 2));
        console.log('\n用户数据已保存到文件！');
        console.log('您现在可以使用以下账户登录：');
        console.log(`邮箱: ${email}`);
        console.log('密码: admin123');
        console.log('角色: 超级管理员');
        console.log(`\n用户数据文件位置: ${usersFilePath}`);
    } catch (err) {
        console.error('保存用户数据失败:', err.message);
    }
}

// 运行脚本
createUsersAndAdmin();