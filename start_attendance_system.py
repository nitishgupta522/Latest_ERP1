#!/usr/bin/env python3
"""
AI Attendance System Startup Script
Checks dependencies and starts the backend server
"""

import sys
import subprocess
import importlib
import os
from pathlib import Path

def check_python_version():
    """Check if Python version is compatible"""
    version = sys.version_info
    if version.major < 3 or (version.major == 3 and version.minor < 7):
        print("❌ Python 3.7+ is required")
        print(f"   Current version: {version.major}.{version.minor}.{version.micro}")
        return False
    print(f"✅ Python version: {version.major}.{version.minor}.{version.micro}")
    return True

def check_package(package_name, import_name=None):
    """Check if a package is installed"""
    if import_name is None:
        import_name = package_name
    
    try:
        importlib.import_module(import_name)
        print(f"✅ {package_name} is installed")
        return True
    except ImportError:
        print(f"❌ {package_name} is not installed")
        return False

def install_package(package_name):
    """Install a package using pip"""
    print(f"📦 Installing {package_name}...")
    try:
        subprocess.check_call([sys.executable, "-m", "pip", "install", package_name])
        print(f"✅ {package_name} installed successfully")
        return True
    except subprocess.CalledProcessError:
        print(f"❌ Failed to install {package_name}")
        return False

def create_directories():
    """Create necessary directories"""
    directories = ['known_faces', 'attendance_images']
    for directory in directories:
        Path(directory).mkdir(exist_ok=True)
        print(f"📁 Directory '{directory}' ready")

def main():
    print("🚀 AI Attendance System Startup")
    print("=" * 40)
    
    # Check Python version
    if not check_python_version():
        sys.exit(1)
    
    # Required packages
    required_packages = [
        ('flask', 'flask'),
        ('flask-cors', 'flask_cors'),
        ('opencv-python', 'cv2'),
        ('face-recognition', 'face_recognition'),
        ('numpy', 'numpy'),
        ('pillow', 'PIL'),
        ('sqlite3', 'sqlite3')  # Built-in, but check availability
    ]
    
    print("\n📋 Checking dependencies...")
    missing_packages = []
    
    for package, import_name in required_packages:
        if not check_package(package, import_name):
            missing_packages.append(package)
    
    # Install missing packages
    if missing_packages:
        print(f"\n📦 Installing {len(missing_packages)} missing packages...")
        for package in missing_packages:
            if not install_package(package):
                print(f"⚠️  Failed to install {package}. Please install manually:")
                print(f"   pip install {package}")
    
    # Create directories
    print("\n📁 Setting up directories...")
    create_directories()
    
    # Check if camera is available (optional)
    print("\n📷 Checking camera availability...")
    try:
        import cv2
        cap = cv2.VideoCapture(0)
        if cap.isOpened():
            print("✅ Camera is available")
            cap.release()
        else:
            print("⚠️  No camera detected (but system can still run)")
    except:
        print("⚠️  Camera check failed (but system can still run)")
    
    # Start the backend server
    print("\n🌐 Starting AI Attendance Backend...")
    print("   Server will run at: http://localhost:5000")
    print("   Press Ctrl+C to stop the server")
    print("=" * 40)
    
    try:
        # Import and run the backend
        import attendance_backend
        attendance_backend.app.run(host='0.0.0.0', port=5000, debug=False)
    except KeyboardInterrupt:
        print("\n👋 Server stopped by user")
    except Exception as e:
        print(f"\n❌ Failed to start server: {e}")
        print("\n🔧 Troubleshooting:")
        print("1. Make sure all dependencies are installed:")
        print("   pip install flask flask-cors opencv-python face-recognition numpy pillow")
        print("2. Check if port 5000 is available")
        print("3. Try running: python attendance_backend.py directly")
        sys.exit(1)

if __name__ == "__main__":
    main()
