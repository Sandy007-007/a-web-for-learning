from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity
from werkzeug.security import generate_password_hash, check_password_hash
from models import User, db
import re

auth_bp = Blueprint('auth', __name__)

def validate_email(email):
    """验证邮箱格式"""
    pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    return re.match(pattern, email) is not None

@auth_bp.route('/register', methods=['POST'])
def register():
    """用户注册"""
    try:
        data = request.get_json()
        
        # 验证必填字段
        if not data or not data.get('email') or not data.get('password'):
            return jsonify({'error': '邮箱和密码不能为空'}), 400
        
        email = data['email'].strip().lower()
        password = data['password']
        
        # 验证邮箱格式
        if not validate_email(email):
            return jsonify({'error': '邮箱格式不正确'}), 400
        
        # 验证密码长度
        if len(password) < 6:
            return jsonify({'error': '密码长度至少6位'}), 400
        
        # 检查邮箱是否已存在
        if User.query.filter_by(email=email).first():
            return jsonify({'error': '该邮箱已被注册'}), 400
        
        # 创建新用户
        user = User(
            email=email,
            password_hash=generate_password_hash(password),
            role='learner'  # 默认角色为学员
        )
        
        db.session.add(user)
        db.session.commit()
        
        # 生成访问令牌
        access_token = create_access_token(identity=user.id)
        
        return jsonify({
            'message': '注册成功',
            'access_token': access_token,
            'user': user.to_dict()
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': f'注册失败: {str(e)}'}), 500

@auth_bp.route('/login', methods=['POST'])
def login():
    """用户登录"""
    try:
        data = request.get_json()
        
        # 验证必填字段
        if not data or not data.get('email') or not data.get('password'):
            return jsonify({'error': '邮箱和密码不能为空'}), 400
        
        email = data['email'].strip().lower()
        password = data['password']
        
        # 查找用户
        user = User.query.filter_by(email=email).first()
        
        # 验证用户和密码
        if not user or not check_password_hash(user.password_hash, password):
            return jsonify({'error': '邮箱或密码错误'}), 401
        
        # 生成访问令牌
        access_token = create_access_token(identity=user.id)
        
        return jsonify({
            'message': '登录成功',
            'access_token': access_token,
            'user': user.to_dict()
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'登录失败: {str(e)}'}), 500

@auth_bp.route('/profile', methods=['GET'])
@jwt_required()
def get_profile():
    """获取当前用户信息"""
    try:
        current_user_id = get_jwt_identity()
        user = User.query.get(current_user_id)
        
        if not user:
            return jsonify({'error': '用户不存在'}), 404
        
        return jsonify({
            'user': user.to_dict()
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'获取用户信息失败: {str(e)}'}), 500

@auth_bp.route('/users', methods=['GET'])
@jwt_required()
def get_users():
    """获取用户列表（仅超级管理员可用）"""
    try:
        current_user_id = get_jwt_identity()
        current_user = User.query.get(current_user_id)
        
        if not current_user or current_user.role != 'super_admin':
            return jsonify({'error': '权限不足'}), 403
        
        users = User.query.all()
        
        return jsonify({
            'users': [user.to_dict() for user in users]
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'获取用户列表失败: {str(e)}'}), 500

@auth_bp.route('/users/<int:user_id>/role', methods=['PUT'])
@jwt_required()
def update_user_role():
    """更新用户角色（仅超级管理员可用）"""
    try:
        current_user_id = get_jwt_identity()
        current_user = User.query.get(current_user_id)
        
        if not current_user or current_user.role != 'super_admin':
            return jsonify({'error': '权限不足'}), 403
        
        data = request.get_json()
        user_id = request.view_args['user_id']
        
        if not data or not data.get('role'):
            return jsonify({'error': '角色不能为空'}), 400
        
        new_role = data['role']
        
        # 验证角色值
        if new_role not in ['learner', 'admin', 'super_admin']:
            return jsonify({'error': '无效的角色'}), 400
        
        # 查找目标用户
        target_user = User.query.get(user_id)
        if not target_user:
            return jsonify({'error': '用户不存在'}), 404
        
        # 更新角色
        target_user.role = new_role
        db.session.commit()
        
        return jsonify({
            'message': '角色更新成功',
            'user': target_user.to_dict()
        }), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': f'更新角色失败: {str(e)}'}), 500