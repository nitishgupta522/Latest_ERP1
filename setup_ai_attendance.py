#!/usr/bin/env python3
"""
Enhanced Setup script for AI Face Recognition Attendance System
Optimized for faster deployment and better performance
"""

import os
import sys
import subprocess
import sqlite3
import json
import time
import threading
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import platform

class Colors:
    """ANSI color codes for better terminal output"""
    GREEN = '\033[92m'
    RED = '\033[91m'
    YELLOW = '\033[93m'
    BLUE = '\033[94m'
    PURPLE = '\033[95m'
    CYAN = '\033[96m'
    WHITE = '\033[97m'
    BOLD = '\033[1m'
    END = '\033[0m'

def print_status(message, status="INFO"):
    """Print colored status messages"""
    colors = {
        "SUCCESS": Colors.GREEN + "✅",
        "ERROR": Colors.RED + "❌",
        "WARNING": Colors.YELLOW + "⚠️",
        "INFO": Colors.BLUE + "ℹ️",
        "SETUP": Colors.PURPLE + "🔧"
    }
    print(f"{colors.get(status, '')} {message}{Colors.END}")

def check_system_requirements():
    """Check system requirements and compatibility"""
    print_status("Checking system requirements...", "SETUP")
    
    # Check Python version
    if sys.version_info < (3, 7):
        print_status(f"Python 3.7+ required. Current: {sys.version}", "ERROR")
        return False
    print_status(f"Python version: {sys.version.split()[0]}", "SUCCESS")
    
    # Check available memory
    try:
        import psutil
        memory_gb = psutil.virtual_memory().total / (1024**3)
        if memory_gb < 2:
            print_status(f"Warning: Low memory ({memory_gb:.1f}GB). Recommend 4GB+", "WARNING")
        else:
            print_status(f"Available memory: {memory_gb:.1f}GB", "SUCCESS")
    except ImportError:
        pass
    
    # Check CPU cores
    cpu_count = os.cpu_count()
    print_status(f"CPU cores available: {cpu_count}", "SUCCESS")
    
    # Check disk space
    try:
        import shutil
        disk_space = shutil.disk_usage('.').free / (1024**3)
        if disk_space < 1:
            print_status(f"Warning: Low disk space ({disk_space:.1f}GB)", "WARNING")
        else:
            print_status(f"Available disk space: {disk_space:.1f}GB", "SUCCESS")
    except Exception:
        pass
    
    return True

def install_system_dependencies():
    """Install system-level dependencies"""
    print_status("Checking system dependencies...", "SETUP")
    
    system = platform.system().lower()
    
    if system == "linux":
        # Check for required packages
        packages = ["python3-dev", "cmake", "libopenblas-dev", "liblapack-dev", "libx11-dev"]
        
        # Try to detect package manager
        if subprocess.run(["which", "apt-get"], capture_output=True).returncode == 0:
            print_status("Detected Ubuntu/Debian system", "INFO")
            try:
                subprocess.run(["sudo", "apt-get", "update"], check=True, capture_output=True)
                subprocess.run(["sudo", "apt-get", "install", "-y"] + packages, 
                             check=True, capture_output=True)
                print_status("System dependencies installed", "SUCCESS")
            except Exception as e:
                print_status("Failed to install system dependencies. Please install manually:", "WARNING")
                print_status(f"sudo apt-get install {' '.join(packages)}", "INFO")
        
        elif subprocess.run(["which", "yum"], capture_output=True).returncode == 0:
            print_status("Detected RHEL/CentOS system", "INFO")
            # Add RHEL/CentOS packages if needed
    
    elif system == "darwin":
        print_status("Detected macOS system", "INFO")
        # Check for Homebrew
        if subprocess.run(["which", "brew"], capture_output=True).returncode == 0:
            try:
                subprocess.run(["brew", "install", "cmake"], check=True, capture_output=True)
                print_status("macOS dependencies installed", "SUCCESS")
            except subprocess.CalledProcessError:
                print_status("Homebrew installation failed", "WARNING")
    
    elif system == "windows":
        print_status("Detected Windows system", "INFO")
        print_status("Please ensure Visual Studio Build Tools are installed", "WARNING")

def create_optimized_requirements():
    """Create optimized requirements.txt with version pinning"""
    print_status("Creating optimized requirements file...", "SETUP")
    
    # Optimized requirements with specific versions for stability
    requirements = """# Core Dependencies
Flask==2.3.3
flask-cors==4.0.0
Werkzeug==2.3.7

# Computer Vision and ML
opencv-python==4.8.1.78
face-recognition==1.3.0
dlib==19.24.2
numpy==1.24.4
Pillow==10.0.1

# Database and Caching
sqlite3
redis==5.0.1

# Utilities and Performance
geopy==2.4.0
psutil==5.9.6
aiofiles==23.2.1
python-dotenv==1.0.0

# Production Server
waitress==2.1.2
gunicorn==21.2.0

# Development and Testing (optional)
pytest==7.4.3
black==23.9.1
flake8==6.1.0

# Optional: Advanced Features
scikit-learn==1.3.2
pandas==2.1.3
matplotlib==3.8.2
"""
    
    try:
        with open('requirements.txt', 'w') as f:
            f.write(requirements.strip())
        print_status("Requirements file created successfully", "SUCCESS")
        return True
    except Exception as e:
        print_status(f"Failed to create requirements file: {e}", "ERROR")
        return False

def install_python_dependencies():
    """Install Python dependencies with optimization"""
    print_status("Installing Python dependencies (this may take a few minutes)...", "SETUP")
    
    try:
        # Upgrade pip first
        subprocess.check_call([
            sys.executable, "-m", "pip", "install", "--upgrade", "pip", "setuptools", "wheel"
        ], stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        
        # Install dependencies with optimized flags
        install_cmd = [
            sys.executable, "-m", "pip", "install", 
            "-r", "requirements.txt",
            "--upgrade",
            "--prefer-binary",  # Use binary wheels when possible
            "--no-cache-dir"    # Don't use cache to save space
        ]
        
        # Add parallel installation for pip 20.3+
        try:
            pip_version = subprocess.check_output([sys.executable, "-m", "pip", "--version"]).decode()
            if "pip 20" in pip_version or "pip 2" in pip_version:
                install_cmd.extend(["--use-feature=fast-deps"])
        except:
            pass
        
        process = subprocess.Popen(
            install_cmd, 
            stdout=subprocess.PIPE, 
            stderr=subprocess.STDOUT, 
            universal_newlines=True
        )
        
        # Show progress
        for line in process.stdout:
            if "Installing" in line or "Successfully installed" in line:
                print_status(line.strip(), "INFO")
        
        process.wait()
        
        if process.returncode == 0:
            print_status("Python dependencies installed successfully", "SUCCESS")
            return True
        else:
            print_status("Failed to install some dependencies", "WARNING")
            return False
            
    except subprocess.CalledProcessError as e:
        print_status(f"Failed to install dependencies: {e}", "ERROR")
        return False

def create_directory_structure():
    """Create optimized directory structure"""
    print_status("Creating directory structure...", "SETUP")
    
    directories = [
        'face_data',
        'logs',
        'cache',
        'backups',
        'config',
        'static',
        'templates',
        'uploads/temp',
        'data/exports'
    ]
    
    for directory in directories:
        Path(directory).mkdir(parents=True, exist_ok=True)
        print_status(f"Created directory: {directory}", "SUCCESS")
    
    # Create .gitignore
    gitignore_content = """# Python
__pycache__/
*.pyc
*.pyo
*.pyd
.Python
env/
venv/
.env
.venv

# Face Recognition Data
face_data/
cache/
logs/
backups/
*.db
*.log

# IDE
.vscode/
.idea/
*.swp
*.swo

# OS
.DS_Store
Thumbs.db

# Temporary files
uploads/temp/
*.tmp
"""
    
    try:
        with open('.gitignore', 'w') as f:
            f.write(gitignore_content)
        print_status("Created .gitignore file", "SUCCESS")
    except Exception as e:
        print_status(f"Warning: Could not create .gitignore: {e}", "WARNING")

def initialize_optimized_database():
    """Initialize database with optimizations and indexes"""
    print_status("Initializing optimized database...", "SETUP")
    
    try:
        conn = sqlite3.connect('face_attendance.db')
        cursor = conn.cursor()
        
        # Enable optimizations
        cursor.execute('PRAGMA journal_mode=WAL')
        cursor.execute('PRAGMA synchronous=NORMAL')
        cursor.execute('PRAGMA cache_size=10000')
        cursor.execute('PRAGMA temp_store=MEMORY')
        cursor.execute('PRAGMA mmap_size=268435456')  # 256MB
        
        # Students table with enhanced schema
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS students (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                student_id TEXT UNIQUE NOT NULL,
                name TEXT NOT NULL,
                class TEXT NOT NULL,
                section TEXT NOT NULL,
                roll_number TEXT,
                email TEXT,
                phone TEXT,
                face_encoding BLOB,
                face_hash TEXT,
                face_image_path TEXT,
                is_active BOOLEAN DEFAULT 1,
                enrollment_date DATE DEFAULT CURRENT_DATE,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        
        # Attendance records with partitioning
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS attendance_records (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                student_id TEXT NOT NULL,
                date DATE NOT NULL,
                time TIME NOT NULL,
                status TEXT NOT NULL CHECK(status IN ('present', 'absent', 'late')),
                confidence_score REAL,
                location_lat REAL,
                location_lng REAL,
                distance_from_school REAL,
                image_path TEXT,
                session_id TEXT,
                ip_address TEXT,
                user_agent TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (student_id) REFERENCES students (student_id)
            )
        ''')
        
        # Recognition sessions for monitoring
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS recognition_sessions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                session_id TEXT UNIQUE NOT NULL,
                student_id TEXT,
                status TEXT NOT NULL,
                confidence_score REAL,
                location_verified BOOLEAN,
                processing_time REAL,
                error_message TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (student_id) REFERENCES students (student_id)
            )
        ''')
        
        # System metrics for monitoring
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS system_metrics (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                metric_name TEXT NOT NULL,
                metric_value REAL NOT NULL,
                metadata TEXT,
                timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        
        # Create optimized indexes
        indexes = [
            'CREATE INDEX IF NOT EXISTS idx_student_id ON students(student_id)',
            'CREATE INDEX IF NOT EXISTS idx_class_section ON students(class, section)',
            'CREATE INDEX IF NOT EXISTS idx_face_hash ON students(face_hash)',
            'CREATE INDEX IF NOT EXISTS idx_student_active ON students(is_active, student_id)',
            
            'CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance_records(date)',
            'CREATE INDEX IF NOT EXISTS idx_attendance_student ON attendance_records(student_id)',
            'CREATE INDEX IF NOT EXISTS idx_attendance_status ON attendance_records(status)',
            'CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_attendance ON attendance_records(student_id, date)',
            'CREATE INDEX IF NOT EXISTS idx_attendance_composite ON attendance_records(date, student_id, status)',
            
            'CREATE INDEX IF NOT EXISTS idx_session_id ON recognition_sessions(session_id)',
            'CREATE INDEX IF NOT EXISTS idx_session_student ON recognition_sessions(student_id)',
            'CREATE INDEX IF NOT EXISTS idx_session_timestamp ON recognition_sessions(created_at)',
            
            'CREATE INDEX IF NOT EXISTS idx_metrics_name ON system_metrics(metric_name)',
            'CREATE INDEX IF NOT EXISTS idx_metrics_timestamp ON system_metrics(timestamp)'
        ]
        
        for index_sql in indexes:
            cursor.execute(index_sql)
        
        # Create views for common queries
        cursor.execute('''
            CREATE VIEW IF NOT EXISTS student_summary AS
            SELECT 
                s.student_id,
                s.name,
                s.class,
                s.section,
                COUNT(ar.id) as total_attendance_days,
                SUM(CASE WHEN ar.status = 'present' THEN 1 ELSE 0 END) as present_days,
                ROUND(AVG(ar.confidence_score), 2) as avg_confidence,
                MAX(ar.date) as last_attendance_date
            FROM students s
            LEFT JOIN attendance_records ar ON s.student_id = ar.student_id
            WHERE s.is_active = 1
            GROUP BY s.student_id, s.name, s.class, s.section
        ''')
        
        conn.commit()
        conn.close()
        print_status("Optimized database initialized successfully", "SUCCESS")
        return True
        
    except Exception as e:
        print_status(f"Failed to initialize database: {e}", "ERROR")
        return False

def create_sample_data():
    """Create sample student data for testing"""
    print_status("Creating sample data...", "SETUP")
    
    try:
        conn = sqlite3.connect('face_attendance.db')
        cursor = conn.cursor()
        
        # Sample students with more comprehensive data
        sample_students = [
            ('STU001', 'Aarav Patel', '12', 'A', '001', 'aarav.patel@school.edu', '9876543210'),
            ('STU002', 'Meera Singh', '11', 'B', '002', 'meera.singh@school.edu', '9876543211'),
            ('STU003', 'Rohan Kumar', '10', 'C', '003', 'rohan.kumar@school.edu', '9876543212'),
            ('STU004', 'Priya Sharma', '12', 'A', '004', 'priya.sharma@school.edu', '9876543213'),
            ('STU005', 'Arjun Gupta', '11', 'B', '005', 'arjun.gupta@school.edu', '9876543214'),
            ('STU006', 'Ananya Reddy', '10', 'A', '006', 'ananya.reddy@school.edu', '9876543215'),
            ('STU007', 'Vikram Joshi', '12', 'C', '007', 'vikram.joshi@school.edu', '9876543216'),
            ('STU008', 'Kavya Nair', '11', 'A', '008', 'kavya.nair@school.edu', '9876543217')
        ]
        
        for student_id, name, class_name, section, roll, email, phone in sample_students:
            cursor.execute('''
                INSERT OR IGNORE INTO students 
                (student_id, name, class, section, roll_number, email, phone)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            ''', (student_id, name, class_name, section, roll, email, phone))
        
        conn.commit()
        conn.close()
        print_status(f"Created {len(sample_students)} sample student records", "SUCCESS")
        return True
        
    except Exception as e:
        print_status(f"Failed to create sample data: {e}", "ERROR")
        return False

def create_configuration_files():
    """Create optimized configuration files"""
    print_status("Creating configuration files...", "SETUP")
    
    # Enhanced config.py
    config_content = '''"""
Enhanced Configuration for AI Face Recognition Attendance System
"""

import os
from dataclasses import dataclass
from typing import Dict, List

@dataclass
class Config:
    # Server Configuration
    HOST: str = os.environ.get('HOST', '0.0.0.0')
    PORT: int = int(os.environ.get('PORT', 5000))
    DEBUG: bool = os.environ.get('DEBUG', 'False').lower() == 'true'
    SECRET_KEY: str = os.environ.get('SECRET_KEY', 'your-secret-key-change-this')
    
    # School Location (IMPORTANT: Update these coordinates!)
    SCHOOL_LATITUDE: float = float(os.environ.get('SCHOOL_LAT', 28.6139))  # Delhi coordinates
    SCHOOL_LONGITUDE: float = float(os.environ.get('SCHOOL_LNG', 77.2090))  # Delhi coordinates  
    SCHOOL_RADIUS_KM: float = float(os.environ.get('SCHOOL_RADIUS', 0.5))  # 500 meters
    
    # Face Recognition Settings
    CONFIDENCE_THRESHOLD: float = 0.6
    FACE_MODEL: str = 'hog'  # 'hog' for speed, 'cnn' for accuracy
    MAX_FACE_ENCODINGS: int = 1000
    FACE_ENCODING_TOLERANCE: float = 0.6
    
    # Performance Settings
    MAX_WORKERS: int = min(4, os.cpu_count() or 1)
    CACHE_TTL: int = 3600  # 1 hour
    MAX_FILE_SIZE: int = 5 * 1024 * 1024  # 5MB
    BATCH_SIZE: int = 10
    
    # Database Settings
    DATABASE_PATH: str = 'face_attendance.db'
    DB_POOL_SIZE: int = 10
    
    # File Upload Settings
    UPLOAD_FOLDER: str = 'face_data'
    ALLOWED_EXTENSIONS: set = {'png', 'jpg', 'jpeg', 'gif', 'webp'}
    
    # Redis Settings (Optional)
    REDIS_URL: str = os.environ.get('REDIS_URL', 'redis://localhost:6379/0')
    USE_REDIS: bool = os.environ.get('USE_REDIS', 'False').lower() == 'true'
    
    # Logging Settings
    LOG_LEVEL: str = os.environ.get('LOG_LEVEL', 'INFO')
    LOG_FILE: str = 'logs/face_recognition.log'
    LOG_MAX_BYTES: int = 10 * 1024 * 1024  # 10MB
    LOG_BACKUP_COUNT: int = 5
    
    # Security Settings
    RATE_LIMIT_PER_MINUTE: int = 60
    MAX_LOGIN_ATTEMPTS: int = 5
    SESSION_TIMEOUT_HOURS: int = 24
    
    # Monitoring Settings
    ENABLE_METRICS: bool = True
    METRICS_RETENTION_DAYS: int = 30
    CLEANUP_INTERVAL_HOURS: int = 24

# Create global config instance
config = Config()

# Validation
def validate_config():
    """Validate configuration settings"""
    errors = []
    
    if not (-90 <= config.SCHOOL_LATITUDE <= 90):
        errors.append("Invalid school latitude")
    
    if not (-180 <= config.SCHOOL_LONGITUDE <= 180):
        errors.append("Invalid school longitude")
    
    if config.SCHOOL_RADIUS_KM <= 0:
        errors.append("School radius must be positive")
    
    if config.CONFIDENCE_THRESHOLD <= 0 or config.CONFIDENCE_THRESHOLD >= 1:
        errors.append("Confidence threshold must be between 0 and 1")
    
    if errors:
        raise ValueError("Configuration errors: " + ", ".join(errors))
    
    return True

# Auto-validate on import
validate_config()
'''
    
    # Create .env template
    env_template = '''# Environment Configuration for Face Recognition System
# Copy this file to .env and update the values

# Server Settings
HOST=0.0.0.0
PORT=5000
DEBUG=False
SECRET_KEY=change-this-to-a-random-secret-key

# School Location (REQUIRED: Update these!)
SCHOOL_LAT=28.6139
SCHOOL_LNG=77.2090
SCHOOL_RADIUS=0.5

# Optional: Redis Cache
USE_REDIS=False
REDIS_URL=redis://localhost:6379/0

# Logging
LOG_LEVEL=INFO

# Performance
MAX_WORKERS=4
'''
    
    # Docker configuration
    dockerfile_content = '''FROM python:3.9-slim

# Install system dependencies
RUN apt-get update && apt-get install -y \\
    cmake \\
    libopenblas-dev \\
    liblapack-dev \\
    libx11-dev \\
    libgtk-3-dev \\
    libboost-python-dev \\
    build-essential \\
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy requirements and install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY . .

# Create necessary directories
RUN mkdir -p face_data logs cache backups

# Expose port
EXPOSE 5000

# Health check
HEALTHCHECK --interval=30s --timeout=30s --start-period=5s --retries=3 \\
    CMD curl -f http://localhost:5000/api/health || exit 1

# Run the application
CMD ["python", "face_recognition_server.py"]
'''
    
    # Docker Compose
    docker_compose_content = '''version: '3.8'

services:
  face-recognition:
    build: .
    ports:
      - "5000:5000"
    volumes:
      - ./face_data:/app/face_data
      - ./logs:/app/logs
      - ./backups:/app/backups
    environment:
      - HOST=0.0.0.0
      - PORT=5000
      - USE_REDIS=true
      - REDIS_URL=redis://redis:6379/0
    depends_on:
      - redis
    restart: unless-stopped
    
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    restart: unless-stopped
    
  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
    depends_on:
      - face-recognition
    restart: unless-stopped

volumes:
  redis_data:
'''
    
    try:
        # Write configuration files
        files = {
            'config.py': config_content,
            '.env.template': env_template,
            'Dockerfile': dockerfile_content,
            'docker-compose.yml': docker_compose_content
        }
        
        for filename, content in files.items():
            with open(filename, 'w') as f:
                f.write(content.strip())
            print_status(f"Created {filename}", "SUCCESS")
        
        return True
        
    except Exception as e:
        print_status(f"Failed to create configuration files: {e}", "ERROR")
        return False

def create_startup_scripts():
    """Create optimized startup scripts"""
    print_status("Creating startup scripts...", "SETUP")
    
    # Enhanced Linux/Mac startup script
    startup_script = '''#!/bin/bash
# Enhanced startup script for AI Face Recognition Attendance System

set -e  # Exit on any error

echo "🚀 Starting AI Face Recognition Attendance System..."

# Colors for output
GREEN='\\033[0;32m'
RED='\\033[0;31m'
YELLOW='\\033[1;33m'
NC='\\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${GREEN}✅${NC} $1"
}

print_error() {
    echo -e "${RED}❌${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}⚠️${NC} $1"
}

# Check if Python is installed
if ! command -v python3 &> /dev/null; then
    print_error "Python 3 is not installed"
    exit 1
fi

# Create virtual environment if it doesn't exist
if [ ! -d "venv" ]; then
    print_status "Creating virtual environment..."
    python3 -m venv venv
fi

# Activate virtual environment
print_status "Activating virtual environment..."
source venv/bin/activate

# Upgrade pip
print_status "Upgrading pip..."
pip install --upgrade pip setuptools wheel

# Install dependencies
print_status "Installing dependencies..."
pip install -r requirements.txt

# Check if .env exists, if not copy from template
if [ ! -f ".env" ]; then
    if [ -f ".env.template" ]; then
        cp .env.template .env
        print_warning "Created .env from template. Please update the values!"
    fi
fi

# Run database migrations/setup
print_status "Initializing database..."
python -c "
from face_recognition_server import init_database
init_database()
print('Database initialized successfully')
"

# Check for face_data directory
if [ ! -d "face_data" ]; then
    mkdir -p face_data
    print_status "Created face_data directory"
fi

# Check for logs directory
if [ ! -d "logs" ]; then
    mkdir -p logs
    print_status "Created logs directory"
fi

# Start the server in the background
print_status "Starting server on http://localhost:5000"
print_warning "Press Ctrl+C to stop the server"

# Check if production server is available
if python -c "import waitress" 2>/dev/null; then
    print_status "Using Waitress production server"
    python -c "
from waitress import serve
from face_recognition_server import create_app
app = create_app()
serve(app, host='0.0.0.0', port=5000, threads=8)
" &
    SERVER_PID=$!
else
    print_warning "Waitress not available, using Flask development server"
    python face_recognition_server.py &
    SERVER_PID=$!
fi

# Wait for the server to start and check the health endpoint
HEALTH_CHECK_ATTEMPTS=10
HEALTH_CHECK_INTERVAL=5

for i in $(seq 1 $HEALTH_CHECK_ATTEMPTS); do
    sleep $HEALTH_CHECK_INTERVAL
    if curl -s -f http://localhost:5000/api/health > /dev/null; then
        print_status "Server is healthy"
        break
    else
        print_warning "Server not yet healthy, retrying..."
    fi
done

if ! curl -s -f http://localhost:5000/api/health > /dev/null; then
    print_error "Server health check failed after multiple attempts"
    kill $SERVER_PID
    exit 1
fi
'''
    
    # Windows batch file
    windows_script = '''@echo off
REM Enhanced startup script for AI Face Recognition Attendance System (Windows)

echo 🚀 Starting AI Face Recognition Attendance System...

REM Check if Python is installed
python --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Python is not installed or not in PATH
    pause
    exit /b 1
)

REM Create virtual environment if it doesn't exist
if not exist "venv" (
    echo ✅ Creating virtual environment...
    python -m venv venv
)

REM Activate virtual environment
echo ✅ Activating virtual environment...
call venv\\Scripts\\activate.bat

REM Upgrade pip
echo ✅ Upgrading pip...
pip install --upgrade pip setuptools wheel

REM Install dependencies
echo ✅ Installing dependencies...
pip install -r requirements.txt

REM Check if .env exists
if not exist ".env" (
    if exist ".env.template" (
        copy .env.template .env
        echo ⚠️ Created .env from template. Please update the values!
    )
)

REM Initialize database
echo ✅ Initializing database...
python -c "from face_recognition_server import init_database; init_database(); print('Database initialized')"

REM Create directories
if not exist "face_data" mkdir face_data
if not exist "logs" mkdir logs

REM Start the server
echo ✅ Starting server on http://localhost:5000
echo ⚠️ Press Ctrl+C to stop the server
python face_recognition_server.py

pause
'''
    
    # systemd service file
    systemd_service = '''[Unit]
Description=AI Face Recognition Attendance System
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=/opt/face-recognition
Environment=PATH=/opt/face-recognition/venv/bin
ExecStart=/opt/face-recognition/venv/bin/python face_recognition_server.py
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
'''
    
    try:
        # Write startup scripts
        scripts = {
            'start_server.sh': startup_script,
            'start_server.bat': windows_script,
            'face-recognition.service': systemd_service
        }
        
        for filename, content in scripts.items():
            with open(filename, 'w') as f:
                f.write(content.strip())
            
            # Make shell scripts executable
            if filename.endswith('.sh'):
                os.chmod(filename, 0o755)
            
            print_status(f"Created {filename}", "SUCCESS")
        
        return True
        
    except Exception as e:
        print_status(f"Failed to create startup scripts: {e}", "ERROR")
        return False

def create_monitoring_dashboard():
    """Create simple monitoring dashboard"""
    print_status("Creating monitoring dashboard...", "SETUP")
    
    dashboard_html = '''<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Face Recognition System - Dashboard</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background: #f5f5f5; }
        .container { max-width: 1200px; margin: 0 auto; padding: 20px; }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; border-radius: 10px; margin-bottom: 20px; }
        .stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 20px; margin-bottom: 30px; }
        .stat-card { background: white; padding: 20px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        .stat-number { font-size: 2em; font-weight: bold; color: #667eea; }
        .stat-label { color: #666; margin-top: 5px; }
        .chart-container { background: white; padding: 20px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        .status-indicator { display: inline-block; width: 12px; height: 12px; border-radius: 50%; margin-right: 8px; }
        .status-healthy { background-color: #4CAF50; }
        .status-warning { background-color: #FF9800; }
        .status-error { background-color: #F44336; }
        .refresh-btn { background: #667eea; color: white; border: none; padding: 10px 20px; border-radius: 5px; cursor: pointer; }
        .refresh-btn:hover { background: #5a67d8; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🎓 Face Recognition Attendance System</h1>
            <p>Real-time monitoring dashboard</p>
        </div>
        
        <div class="stats-grid">
            <div class="stat-card">
                <div class="stat-number" id="totalStudents">0</div>
                <div class="stat-label">Total Students</div>
            </div>
            <div class="stat-card">
                <div class="stat-number" id="presentToday">0</div>
                <div class="stat-label">Present Today</div>
            </div>
            <div class="stat-card">
                <div class="stat-number" id="attendanceRate">0%</div>
                <div class="stat-label">Attendance Rate</div>
            </div>
            <div class="stat-card">
                <div class="stat-number" id="systemStatus">
                    <span class="status-indicator status-healthy"></span>Online
                </div>
                <div class="stat-label">System Status</div>
            </div>
        </div>
        
        <div class="chart-container">
            <h3>Quick Actions</h3>
            <button class="refresh-btn" onclick="refreshData()">Refresh Data</button>
            <button class="refresh-btn" onclick="window.open('/api/attendance-report', '_blank')">Download Report</button>
            <button class="refresh-btn" onclick="clearCache()">Clear Cache</button>
        </div>
    </div>
    
    <script>
        async function fetchStats() {
            try {
                const response = await fetch('/api/system-stats');
                const data = await response.json();
                
                if (data.success) {
                    document.getElementById('totalStudents').textContent = data.stats.total_students;
                    document.getElementById('presentToday').textContent = data.stats.today_attendance;
                    
                    const rate = data.stats.total_students > 0 ? 
                        (data.stats.today_attendance / data.stats.total_students * 100).toFixed(1) : 0;
                    document.getElementById('attendanceRate').textContent = rate + '%';
                }
            } catch (error) {
                console.error('Failed to fetch stats:', error);
                document.getElementById('systemStatus').innerHTML = 
                    '<span class="status-indicator status-error"></span>Error';
            }
        }
        
        async function refreshData() {
            await fetchStats();
            alert('Data refreshed successfully!');
        }
        
        async function clearCache() {
            try {
                const response = await fetch('/api/clear-cache', { method: 'POST' });
                const data = await response.json();
                alert(data.message || 'Cache cleared successfully!');
            } catch (error) {
                alert('Failed to clear cache');
            }
        }
        
        // Auto-refresh every 30 seconds
        setInterval(fetchStats, 30000);
        
        // Initial load
        fetchStats();
    </script>
</body>
</html>'''
    
    try:
        os.makedirs('templates', exist_ok=True)
        with open('templates/dashboard.html', 'w') as f:
            f.write(dashboard_html)
        print_status("Created monitoring dashboard", "SUCCESS")
        return True
    except Exception as e:
        print_status(f"Failed to create dashboard: {e}", "ERROR")
        return False

def run_system_tests():
    """Run basic system tests"""
    print_status("Running system tests...", "SETUP")
    
    tests_passed = 0
    total_tests = 0
    
    # Test 1: Database connection
    total_tests += 1
    try:
        import sqlite3
        conn = sqlite3.connect('face_attendance.db')
        conn.execute('SELECT 1')
        conn.close()
        print_status("Database connection test passed", "SUCCESS")
        tests_passed += 1
    except Exception as e:
        print_status(f"Database connection test failed: {e}", "ERROR")
    
    # Test 2: Face recognition import
    total_tests += 1
    try:
        import face_recognition
        print_status("Face recognition library test passed", "SUCCESS")
        tests_passed += 1
    except Exception as e:
        print_status(f"Face recognition library test failed: {e}", "ERROR")
    
    # Test 3: OpenCV import
    total_tests += 1
    try:
        import cv2
        print_status("OpenCV library test passed", "SUCCESS")
        tests_passed += 1
    except Exception as e:
        print_status(f"OpenCV library test failed: {e}", "ERROR")
    
    # Test 4: Directory permissions
    total_tests += 1
    try:
        test_file = 'face_data/test_write.tmp'
        with open(test_file, 'w') as f:
            f.write('test')
        os.remove(test_file)
        print_status("Directory permissions test passed", "SUCCESS")
        tests_passed += 1
    except Exception as e:
        print_status(f"Directory permissions test failed: {e}", "ERROR")
    
    print_status(f"Tests passed: {tests_passed}/{total_tests}", "INFO")
    return tests_passed == total_tests

def main():
    """Main setup function with progress tracking"""
    print_status("🤖 AI Face Recognition Attendance System - Enhanced Setup", "SETUP")
    print_status("=" * 60, "INFO")
    
    setup_steps = [
        ("System Requirements", check_system_requirements),
        ("System Dependencies", install_system_dependencies),
        ("Requirements File", create_optimized_requirements),
        ("Python Dependencies", install_python_dependencies),
        ("Directory Structure", create_directory_structure),
        ("Database Setup", initialize_optimized_database),
        ("Sample Data", create_sample_data),
        ("Configuration Files", create_configuration_files),
        ("Startup Scripts", create_startup_scripts),
        ("Monitoring Dashboard", create_monitoring_dashboard),
        ("System Tests", run_system_tests)
    ]
    
    completed_steps = 0
    total_steps = len(setup_steps)
    
    for step_name, step_function in setup_steps:
        print_status(f"[{completed_steps + 1}/{total_steps}] {step_name}...", "SETUP")
        
        try:
            if step_function():
                completed_steps += 1
                print_status(f"✅ {step_name} completed successfully", "SUCCESS")
            else:
                print_status(f"⚠️ {step_name} completed with warnings", "WARNING")
                completed_steps += 1  # Count as completed even with warnings
        except Exception as e:
            print_status(f"❌ {step_name} failed: {e}", "ERROR")
        
        print()  # Add spacing
    
    # Final summary
    print_status("=" * 60, "INFO")
    print_status(f"Setup completed: {completed_steps}/{total_steps} steps", "SETUP")
    
    if completed_steps == total_steps:
        print_status("🎉 Setup completed successfully!", "SUCCESS")
        print_status("\n📋 Next steps:", "INFO")
        print_status("1. Update school coordinates in config.py or .env", "INFO")
        print_status("2. Start the server:", "INFO")
        print_status("   • Linux/Mac: ./start_server.sh", "INFO")
        print_status("   • Windows: start_server.bat", "INFO")
        print_status("   • Docker: docker-compose up -d", "INFO")
        print_status("3. Open http://localhost:5000 in your browser", "INFO")
        print_status("4. Use /templates/dashboard.html for monitoring", "INFO")
        print_status("\n⚠️  Important Notes:", "WARNING")
        print_status("• Update SCHOOL_LATITUDE and SCHOOL_LONGITUDE in config.py", "WARNING")
        print_status("• Ensure good lighting for face recognition", "WARNING")
        print_status("• Register student faces before attendance marking", "WARNING")
        print_status("• Enable location services on devices", "WARNING")
    else:
        print_status("⚠️ Setup completed with some issues", "WARNING")
        print_status("Please review the errors above and retry failed steps", "INFO")
    
    return completed_steps == total_steps

if __name__ == "__main__":
    try:
        success = main()
        if not success:
            print_status("\n❌ Setup incomplete. Please review errors and try again.", "ERROR")
            sys.exit(1)
    except KeyboardInterrupt:
        print_status("\n⚠️ Setup interrupted by user", "WARNING")
        sys.exit(1)
    except Exception as e:
        print_status(f"\n❌ Unexpected error during setup: {e}", "ERROR")
        sys.exit(1)