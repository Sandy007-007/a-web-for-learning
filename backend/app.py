from flask import Flask, request, jsonify
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from werkzeug.security import generate_password_hash
from datetime import timedelta

# 创建Flask应用
app = Flask(__name__)

# 配置
app.config['SECRET_KEY'] = 'your-secret-key-change-in-production'
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///learning_platform.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['JWT_SECRET_KEY'] = 'jwt-secret-string-change-in-production'
app.config['JWT_ACCESS_TOKEN_EXPIRES'] = timedelta(hours=24)

# 初始化扩展
db = SQLAlchemy(app)
jwt = JWTManager(app)
CORS(app)

# 导入模型
from models import User, Project, ProjectMembership, Content, Task, Submission

# 初始化数据库连接
import models
models.init_db(db)

# 导入路由
from routes.auth import auth_bp
from routes.projects import projects_bp
from routes.content import content_bp
from routes.tasks import tasks_bp

# 注册蓝图
app.register_blueprint(auth_bp, url_prefix='/api/auth')
app.register_blueprint(projects_bp, url_prefix='/api/projects')
app.register_blueprint(content_bp, url_prefix='/api/content')
app.register_blueprint(tasks_bp, url_prefix='/api/tasks')

@app.route('/api/health', methods=['GET'])
def health_check():
    """健康检查接口"""
    return jsonify({'status': 'ok', 'message': '学习平台API运行正常'})

@app.errorhandler(404)
def not_found(error):
    return jsonify({'error': '接口不存在'}), 404

@app.errorhandler(500)
def internal_error(error):
    return jsonify({'error': '服务器内部错误'}), 500

if __name__ == '__main__':
    # 创建数据库表
    with app.app_context():
        db.create_all()
        
        # 创建默认超级管理员账户
        if not User.query.filter_by(email='admin@example.com').first():
            admin_user = User(
                email='admin@example.com',
                password_hash=generate_password_hash('admin123'),
                role='super_admin'
            )
            db.session.add(admin_user)
            db.session.commit()
            print('默认超级管理员账户已创建: admin@example.com / admin123')
        
        # 创建用户指定的超级管理员账户
        if not User.query.filter_by(email='zhanglei001@51talk.com').first():
            user_admin = User(
                email='zhanglei001@51talk.com',
                password_hash=generate_password_hash('admin123'),
                role='super_admin'
            )
            db.session.add(user_admin)
            db.session.commit()
            print('用户超级管理员账户已创建: zhanglei001@51talk.com / admin123')
    
    print('学习平台后端服务启动中...')
    app.run(debug=True, host='0.0.0.0', port=5000)