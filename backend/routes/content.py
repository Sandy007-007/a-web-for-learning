from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from models import User, Project, ProjectMembership, Content, db
from werkzeug.utils import secure_filename
import os
import re

content_bp = Blueprint('content', __name__)

def validate_url(url):
    """验证URL格式"""
    url_pattern = re.compile(
        r'^https?://'  # http:// or https://
        r'(?:(?:[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?\.)+'  # domain...
        r'(?:[A-Z]{2,6}\.?|[A-Z0-9-]{2,}\.?)|'  # host...
        r'localhost|'  # localhost...
        r'\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})'  # ...or ip
        r'(?::\d+)?'  # optional port
        r'(?:/?|[/?]\S+)$', re.IGNORECASE)
    return url_pattern.match(url) is not None

def check_project_permission(user_id, project_id, required_role='learner'):
    """检查用户对项目的权限"""
    user = User.query.get(user_id)
    if not user:
        return False, '用户不存在'
    
    # 超级管理员拥有所有权限
    if user.role == 'super_admin':
        return True, None
    
    # 检查项目成员身份
    membership = ProjectMembership.query.filter_by(
        user_id=user_id,
        project_id=project_id
    ).first()
    
    if not membership:
        return False, '无权访问该项目'
    
    # 检查角色权限
    if required_role == 'admin' and membership.role != 'admin':
        return False, '需要管理员权限'
    
    return True, None

@content_bp.route('/projects/<int:project_id>/content', methods=['GET'])
@jwt_required()
def get_project_content(project_id):
    """获取项目的内容列表"""
    try:
        current_user_id = get_jwt_identity()
        
        # 检查项目权限
        has_permission, error_msg = check_project_permission(current_user_id, project_id)
        if not has_permission:
            return jsonify({'error': error_msg}), 403
        
        # 查找项目
        project = Project.query.get(project_id)
        if not project:
            return jsonify({'error': '项目不存在'}), 404
        
        # 获取内容列表，按order_index排序
        contents = Content.query.filter_by(project_id=project_id).order_by(Content.order_index, Content.created_at).all()
        
        return jsonify({
            'contents': [content.to_dict() for content in contents]
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'获取内容列表失败: {str(e)}'}), 500

@content_bp.route('/projects/<int:project_id>/content', methods=['POST'])
@jwt_required()
def create_content(project_id):
    """为项目添加新内容（仅管理员可用）"""
    try:
        current_user_id = get_jwt_identity()
        
        # 检查管理员权限
        has_permission, error_msg = check_project_permission(current_user_id, project_id, 'admin')
        if not has_permission:
            return jsonify({'error': error_msg}), 403
        
        # 查找项目
        project = Project.query.get(project_id)
        if not project:
            return jsonify({'error': '项目不存在'}), 404
        
        data = request.get_json()
        
        # 验证必填字段
        if not data or not data.get('title') or not data.get('type') or not data.get('source_url'):
            return jsonify({'error': '标题、类型和资源链接不能为空'}), 400
        
        title = data['title'].strip()
        content_type = data['type'].strip()
        source_url = data['source_url'].strip()
        description = data.get('description', '').strip()
        order_index = data.get('order_index', 0)
        
        # 验证内容类型
        if content_type not in ['video', 'doc']:
            return jsonify({'error': '内容类型必须是video或doc'}), 400
        
        # 验证URL格式（对于视频链接）
        if content_type == 'video' and not validate_url(source_url):
            return jsonify({'error': '视频链接格式不正确'}), 400
        
        # 创建新内容
        content = Content(
            project_id=project_id,
            title=title,
            type=content_type,
            source_url=source_url,
            description=description,
            order_index=order_index
        )
        
        db.session.add(content)
        db.session.commit()
        
        return jsonify({
            'message': '内容添加成功',
            'content': content.to_dict()
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': f'添加内容失败: {str(e)}'}), 500

@content_bp.route('/content/<int:content_id>', methods=['GET'])
@jwt_required()
def get_content_detail(content_id):
    """获取内容详情"""
    try:
        current_user_id = get_jwt_identity()
        
        # 查找内容
        content = Content.query.get(content_id)
        if not content:
            return jsonify({'error': '内容不存在'}), 404
        
        # 检查项目权限
        has_permission, error_msg = check_project_permission(current_user_id, content.project_id)
        if not has_permission:
            return jsonify({'error': error_msg}), 403
        
        return jsonify({
            'content': content.to_dict()
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'获取内容详情失败: {str(e)}'}), 500

@content_bp.route('/content/<int:content_id>', methods=['PUT'])
@jwt_required()
def update_content(content_id):
    """更新内容（仅管理员可用）"""
    try:
        current_user_id = get_jwt_identity()
        
        # 查找内容
        content = Content.query.get(content_id)
        if not content:
            return jsonify({'error': '内容不存在'}), 404
        
        # 检查管理员权限
        has_permission, error_msg = check_project_permission(current_user_id, content.project_id, 'admin')
        if not has_permission:
            return jsonify({'error': error_msg}), 403
        
        data = request.get_json()
        
        # 更新字段
        if 'title' in data:
            content.title = data['title'].strip()
        
        if 'description' in data:
            content.description = data['description'].strip()
        
        if 'source_url' in data:
            new_url = data['source_url'].strip()
            if content.type == 'video' and not validate_url(new_url):
                return jsonify({'error': '视频链接格式不正确'}), 400
            content.source_url = new_url
        
        if 'order_index' in data:
            content.order_index = data['order_index']
        
        db.session.commit()
        
        return jsonify({
            'message': '内容更新成功',
            'content': content.to_dict()
        }), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': f'更新内容失败: {str(e)}'}), 500

@content_bp.route('/content/<int:content_id>', methods=['DELETE'])
@jwt_required()
def delete_content(content_id):
    """删除内容（仅管理员可用）"""
    try:
        current_user_id = get_jwt_identity()
        
        # 查找内容
        content = Content.query.get(content_id)
        if not content:
            return jsonify({'error': '内容不存在'}), 404
        
        # 检查管理员权限
        has_permission, error_msg = check_project_permission(current_user_id, content.project_id, 'admin')
        if not has_permission:
            return jsonify({'error': error_msg}), 403
        
        # 删除内容
        db.session.delete(content)
        db.session.commit()
        
        return jsonify({
            'message': '内容删除成功'
        }), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': f'删除内容失败: {str(e)}'}), 500