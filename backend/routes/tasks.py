from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from models import User, Project, ProjectMembership, Task, Submission, db
from datetime import datetime

tasks_bp = Blueprint('tasks', __name__)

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

@tasks_bp.route('/projects/<int:project_id>/tasks', methods=['GET'])
@jwt_required()
def get_project_tasks(project_id):
    """获取项目的任务列表"""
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
        
        # 获取任务列表，按order_index排序
        tasks = Task.query.filter_by(project_id=project_id).order_by(Task.order_index, Task.created_at).all()
        
        # 为每个任务添加当前用户的提交状态
        tasks_data = []
        for task in tasks:
            task_data = task.to_dict()
            
            # 查找当前用户的提交
            submission = Submission.query.filter_by(
                task_id=task.id,
                user_id=current_user_id
            ).first()
            
            if submission:
                task_data['user_submission'] = submission.to_dict()
            else:
                task_data['user_submission'] = None
            
            tasks_data.append(task_data)
        
        return jsonify({
            'tasks': tasks_data
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'获取任务列表失败: {str(e)}'}), 500

@tasks_bp.route('/projects/<int:project_id>/tasks', methods=['POST'])
@jwt_required()
def create_task(project_id):
    """创建新任务（仅管理员可用）"""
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
        if not data or not data.get('title') or not data.get('description'):
            return jsonify({'error': '任务标题和描述不能为空'}), 400
        
        title = data['title'].strip()
        description = data['description'].strip()
        order_index = data.get('order_index', 0)
        
        # 创建新任务
        task = Task(
            project_id=project_id,
            title=title,
            description=description,
            order_index=order_index
        )
        
        db.session.add(task)
        db.session.commit()
        
        return jsonify({
            'message': '任务创建成功',
            'task': task.to_dict()
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': f'创建任务失败: {str(e)}'}), 500

@tasks_bp.route('/<int:task_id>', methods=['GET'])
@jwt_required()
def get_task_detail(task_id):
    """获取任务详情"""
    try:
        current_user_id = get_jwt_identity()
        
        # 查找任务
        task = Task.query.get(task_id)
        if not task:
            return jsonify({'error': '任务不存在'}), 404
        
        # 检查项目权限
        has_permission, error_msg = check_project_permission(current_user_id, task.project_id)
        if not has_permission:
            return jsonify({'error': error_msg}), 403
        
        task_data = task.to_dict()
        
        # 查找当前用户的提交
        submission = Submission.query.filter_by(
            task_id=task_id,
            user_id=current_user_id
        ).first()
        
        if submission:
            task_data['user_submission'] = submission.to_dict()
        else:
            task_data['user_submission'] = None
        
        return jsonify({
            'task': task_data
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'获取任务详情失败: {str(e)}'}), 500

@tasks_bp.route('/<int:task_id>/submit', methods=['POST'])
@jwt_required()
def submit_task(task_id):
    """学员提交任务"""
    try:
        current_user_id = get_jwt_identity()
        
        # 查找任务
        task = Task.query.get(task_id)
        if not task:
            return jsonify({'error': '任务不存在'}), 404
        
        # 检查项目权限
        has_permission, error_msg = check_project_permission(current_user_id, task.project_id)
        if not has_permission:
            return jsonify({'error': error_msg}), 403
        
        data = request.get_json()
        
        # 验证必填字段
        if not data or not data.get('content'):
            return jsonify({'error': '提交内容不能为空'}), 400
        
        content = data['content'].strip()
        
        # 检查是否已经提交过
        existing_submission = Submission.query.filter_by(
            task_id=task_id,
            user_id=current_user_id
        ).first()
        
        if existing_submission:
            # 更新已有提交
            existing_submission.content = content
            existing_submission.status = 'submitted'
            existing_submission.submitted_at = datetime.utcnow()
            # 清除之前的评分和反馈
            existing_submission.score = None
            existing_submission.feedback = None
            existing_submission.evaluated_at = None
            
            db.session.commit()
            
            return jsonify({
                'message': '任务重新提交成功',
                'submission': existing_submission.to_dict()
            }), 200
        else:
            # 创建新提交
            submission = Submission(
                task_id=task_id,
                user_id=current_user_id,
                content=content,
                status='submitted'
            )
            
            db.session.add(submission)
            db.session.commit()
            
            return jsonify({
                'message': '任务提交成功',
                'submission': submission.to_dict()
            }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': f'提交任务失败: {str(e)}'}), 500

@tasks_bp.route('/<int:task_id>/submissions', methods=['GET'])
@jwt_required()
def get_task_submissions(task_id):
    """管理员获取某任务的所有提交"""
    try:
        current_user_id = get_jwt_identity()
        
        # 查找任务
        task = Task.query.get(task_id)
        if not task:
            return jsonify({'error': '任务不存在'}), 404
        
        # 检查管理员权限
        has_permission, error_msg = check_project_permission(current_user_id, task.project_id, 'admin')
        if not has_permission:
            return jsonify({'error': error_msg}), 403
        
        # 获取所有提交
        submissions = Submission.query.filter_by(task_id=task_id).order_by(Submission.submitted_at.desc()).all()
        
        return jsonify({
            'submissions': [submission.to_dict() for submission in submissions]
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'获取提交列表失败: {str(e)}'}), 500

@tasks_bp.route('/submissions/<int:submission_id>/evaluate', methods=['POST'])
@jwt_required()
def evaluate_submission(submission_id):
    """管理员评估提交"""
    try:
        current_user_id = get_jwt_identity()
        
        # 查找提交
        submission = Submission.query.get(submission_id)
        if not submission:
            return jsonify({'error': '提交不存在'}), 404
        
        # 检查管理员权限
        has_permission, error_msg = check_project_permission(current_user_id, submission.task.project_id, 'admin')
        if not has_permission:
            return jsonify({'error': error_msg}), 403
        
        data = request.get_json()
        
        # 验证必填字段
        if not data or 'score' not in data:
            return jsonify({'error': '评分不能为空'}), 400
        
        score = data['score']
        feedback = data.get('feedback', '').strip()
        
        # 验证评分范围
        if not isinstance(score, int) or score < 0 or score > 100:
            return jsonify({'error': '评分必须是0-100之间的整数'}), 400
        
        # 更新提交
        submission.score = score
        submission.feedback = feedback
        submission.status = 'evaluated'
        submission.evaluated_at = datetime.utcnow()
        
        db.session.commit()
        
        return jsonify({
            'message': '评估完成',
            'submission': submission.to_dict()
        }), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': f'评估失败: {str(e)}'}), 500

@tasks_bp.route('/<int:task_id>', methods=['PUT'])
@jwt_required()
def update_task(task_id):
    """更新任务（仅管理员可用）"""
    try:
        current_user_id = get_jwt_identity()
        
        # 查找任务
        task = Task.query.get(task_id)
        if not task:
            return jsonify({'error': '任务不存在'}), 404
        
        # 检查管理员权限
        has_permission, error_msg = check_project_permission(current_user_id, task.project_id, 'admin')
        if not has_permission:
            return jsonify({'error': error_msg}), 403
        
        data = request.get_json()
        
        # 更新字段
        if 'title' in data:
            task.title = data['title'].strip()
        
        if 'description' in data:
            task.description = data['description'].strip()
        
        if 'order_index' in data:
            task.order_index = data['order_index']
        
        db.session.commit()
        
        return jsonify({
            'message': '任务更新成功',
            'task': task.to_dict()
        }), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': f'更新任务失败: {str(e)}'}), 500

@tasks_bp.route('/<int:task_id>', methods=['DELETE'])
@jwt_required()
def delete_task(task_id):
    """删除任务（仅管理员可用）"""
    try:
        current_user_id = get_jwt_identity()
        
        # 查找任务
        task = Task.query.get(task_id)
        if not task:
            return jsonify({'error': '任务不存在'}), 404
        
        # 检查管理员权限
        has_permission, error_msg = check_project_permission(current_user_id, task.project_id, 'admin')
        if not has_permission:
            return jsonify({'error': error_msg}), 403
        
        # 删除任务（会级联删除相关提交）
        db.session.delete(task)
        db.session.commit()
        
        return jsonify({
            'message': '任务删除成功'
        }), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': f'删除任务失败: {str(e)}'}), 500