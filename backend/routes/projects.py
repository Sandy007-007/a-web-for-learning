from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from models import User, Project, ProjectMembership, db
from sqlalchemy import or_

projects_bp = Blueprint('projects', __name__)

@projects_bp.route('', methods=['GET'])
@jwt_required()
def get_projects():
    """获取当前用户相关的项目列表"""
    try:
        current_user_id = get_jwt_identity()
        current_user = User.query.get(current_user_id)
        
        if not current_user:
            return jsonify({'error': '用户不存在'}), 404
        
        projects = []
        
        if current_user.role == 'super_admin':
            # 超级管理员可以看到所有项目
            all_projects = Project.query.all()
            for project in all_projects:
                project_data = project.to_dict()
                project_data['user_role'] = 'super_admin'
                projects.append(project_data)
        else:
            # 普通用户只能看到自己参与的项目
            memberships = ProjectMembership.query.filter_by(user_id=current_user_id).all()
            for membership in memberships:
                project_data = membership.project.to_dict()
                project_data['user_role'] = membership.role
                projects.append(project_data)
        
        return jsonify({
            'projects': projects
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'获取项目列表失败: {str(e)}'}), 500

@projects_bp.route('', methods=['POST'])
@jwt_required()
def create_project():
    """创建新项目（仅超级管理员可用）"""
    try:
        current_user_id = get_jwt_identity()
        current_user = User.query.get(current_user_id)
        
        if not current_user or current_user.role != 'super_admin':
            return jsonify({'error': '权限不足，只有超级管理员可以创建项目'}), 403
        
        data = request.get_json()
        
        # 验证必填字段
        if not data or not data.get('name'):
            return jsonify({'error': '项目名称不能为空'}), 400
        
        name = data['name'].strip()
        description = data.get('description', '').strip()
        
        # 检查项目名称是否已存在
        if Project.query.filter_by(name=name).first():
            return jsonify({'error': '项目名称已存在'}), 400
        
        # 创建新项目
        project = Project(
            name=name,
            description=description
        )
        
        db.session.add(project)
        db.session.commit()
        
        return jsonify({
            'message': '项目创建成功',
            'project': project.to_dict()
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': f'创建项目失败: {str(e)}'}), 500

@projects_bp.route('/<int:project_id>', methods=['GET'])
@jwt_required()
def get_project_detail(project_id):
    """获取项目详情"""
    try:
        current_user_id = get_jwt_identity()
        current_user = User.query.get(current_user_id)
        
        if not current_user:
            return jsonify({'error': '用户不存在'}), 404
        
        # 查找项目
        project = Project.query.get(project_id)
        if not project:
            return jsonify({'error': '项目不存在'}), 404
        
        # 检查权限
        if current_user.role != 'super_admin':
            membership = ProjectMembership.query.filter_by(
                user_id=current_user_id,
                project_id=project_id
            ).first()
            
            if not membership:
                return jsonify({'error': '无权访问该项目'}), 403
            
            user_role = membership.role
        else:
            user_role = 'super_admin'
        
        # 获取项目成员
        memberships = ProjectMembership.query.filter_by(project_id=project_id).all()
        members = []
        for membership in memberships:
            member_data = membership.user.to_dict()
            member_data['project_role'] = membership.role
            member_data['joined_at'] = membership.joined_at.isoformat() if membership.joined_at else None
            members.append(member_data)
        
        project_data = project.to_dict()
        project_data['user_role'] = user_role
        project_data['members'] = members
        
        return jsonify({
            'project': project_data
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'获取项目详情失败: {str(e)}'}), 500

@projects_bp.route('/<int:project_id>/members', methods=['POST'])
@jwt_required()
def add_project_member(project_id):
    """为项目添加成员"""
    try:
        current_user_id = get_jwt_identity()
        current_user = User.query.get(current_user_id)
        
        if not current_user:
            return jsonify({'error': '用户不存在'}), 404
        
        # 查找项目
        project = Project.query.get(project_id)
        if not project:
            return jsonify({'error': '项目不存在'}), 404
        
        data = request.get_json()
        
        # 验证必填字段
        if not data or not data.get('user_email'):
            return jsonify({'error': '用户邮箱不能为空'}), 400
        
        user_email = data['user_email'].strip().lower()
        member_role = data.get('role', 'learner')  # 默认为学员
        
        # 验证角色
        if member_role not in ['learner', 'admin']:
            return jsonify({'error': '无效的角色'}), 400
        
        # 检查权限
        can_add_member = False
        if current_user.role == 'super_admin':
            can_add_member = True
        else:
            # 检查是否是项目管理员
            membership = ProjectMembership.query.filter_by(
                user_id=current_user_id,
                project_id=project_id,
                role='admin'
            ).first()
            
            if membership:
                can_add_member = True
                # 普通管理员只能添加学员
                if member_role != 'learner':
                    return jsonify({'error': '项目管理员只能添加学员'}), 403
        
        if not can_add_member:
            return jsonify({'error': '权限不足'}), 403
        
        # 查找目标用户
        target_user = User.query.filter_by(email=user_email).first()
        if not target_user:
            return jsonify({'error': '用户不存在'}), 404
        
        # 检查用户是否已在项目中
        existing_membership = ProjectMembership.query.filter_by(
            user_id=target_user.id,
            project_id=project_id
        ).first()
        
        if existing_membership:
            return jsonify({'error': '用户已在项目中'}), 400
        
        # 添加成员
        membership = ProjectMembership(
            user_id=target_user.id,
            project_id=project_id,
            role=member_role
        )
        
        db.session.add(membership)
        db.session.commit()
        
        return jsonify({
            'message': '成员添加成功',
            'membership': membership.to_dict()
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': f'添加成员失败: {str(e)}'}), 500

@projects_bp.route('/<int:project_id>/members/<int:user_id>', methods=['DELETE'])
@jwt_required()
def remove_project_member(project_id, user_id):
    """从项目中移除成员"""
    try:
        current_user_id = get_jwt_identity()
        current_user = User.query.get(current_user_id)
        
        if not current_user:
            return jsonify({'error': '用户不存在'}), 404
        
        # 查找项目
        project = Project.query.get(project_id)
        if not project:
            return jsonify({'error': '项目不存在'}), 404
        
        # 检查权限
        can_remove_member = False
        if current_user.role == 'super_admin':
            can_remove_member = True
        else:
            # 检查是否是项目管理员
            membership = ProjectMembership.query.filter_by(
                user_id=current_user_id,
                project_id=project_id,
                role='admin'
            ).first()
            
            if membership:
                can_remove_member = True
        
        if not can_remove_member:
            return jsonify({'error': '权限不足'}), 403
        
        # 查找要移除的成员
        target_membership = ProjectMembership.query.filter_by(
            user_id=user_id,
            project_id=project_id
        ).first()
        
        if not target_membership:
            return jsonify({'error': '成员不在项目中'}), 404
        
        # 移除成员
        db.session.delete(target_membership)
        db.session.commit()
        
        return jsonify({
            'message': '成员移除成功'
        }), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': f'移除成员失败: {str(e)}'}), 500