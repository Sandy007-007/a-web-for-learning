#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import sqlite3
import hashlib
import os

def hash_password(password):
    """哈希密码"""
    return hashlib.sha256(password.encode()).hexdigest()

def create_database_and_admin():
    """创建数据库和超级管理员账户"""
    # 数据库文件路径
    db_path = 'learning_platform.db'
    
    # 连接数据库（如果不存在会自动创建）
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    
    # 创建用户表
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email VARCHAR(120) UNIQUE NOT NULL,
            password_hash VARCHAR(128) NOT NULL,
            role VARCHAR(20) NOT NULL DEFAULT 'learner',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    # 检查是否已存在指定邮箱的用户
    email = 'zhanglei001@51talk.com'
    cursor.execute('SELECT id FROM users WHERE email = ?', (email,))
    existing_user = cursor.fetchone()
    
    if existing_user:
        # 更新现有用户为超级管理员
        password_hash = hash_password('admin123')
        cursor.execute(
            'UPDATE users SET password_hash = ?, role = ? WHERE email = ?',
            (password_hash, 'super_admin', email)
        )
        print(f'用户 {email} 已更新为超级管理员')
    else:
        # 创建新的超级管理员用户
        password_hash = hash_password('admin123')
        cursor.execute(
            'INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)',
            (email, password_hash, 'super_admin')
        )
        print(f'超级管理员用户 {email} 创建成功')
    
    # 同时创建默认的超级管理员账户（如果不存在）
    default_email = 'admin@example.com'
    cursor.execute('SELECT id FROM users WHERE email = ?', (default_email,))
    default_user = cursor.fetchone()
    
    if not default_user:
        default_password_hash = hash_password('admin123')
        cursor.execute(
            'INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)',
            (default_email, default_password_hash, 'super_admin')
        )
        print(f'默认超级管理员用户 {default_email} 创建成功')
    
    # 提交更改并关闭连接
    conn.commit()
    conn.close()
    
    print('数据库操作完成！')
    print(f'您现在可以使用以下账户登录：')
    print(f'邮箱: {email}')
    print(f'密码: admin123')
    print(f'角色: 超级管理员')

if __name__ == '__main__':
    create_database_and_admin()