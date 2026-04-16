#!/usr/bin/env python3
"""
Quick setup verification script
Checks if all dependencies are installed correctly
"""

import sys
import os

def check_python_version():
    """Check if Python version is 3.7+"""
    version = sys.version_info
    if version.major == 3 and version.minor >= 7:
        print(f"✅ Python {version.major}.{version.minor}.{version.micro} - OK")
        return True
    else:
        print(f"❌ Python {version.major}.{version.minor}.{version.micro} - Need Python 3.7+")
        return False

def check_module(module_name, import_name=None):
    """Check if a module is installed"""
    if import_name is None:
        import_name = module_name
    
    try:
        __import__(import_name)
        print(f"✅ {module_name} - OK")
        return True
    except ImportError:
        print(f"❌ {module_name} - NOT INSTALLED")
        return False

def check_directories():
    """Check if required directories exist"""
    dirs = ['face_data', 'logs', 'cache']
    all_exist = True
    
    for dir_name in dirs:
        if os.path.exists(dir_name):
            print(f"✅ Directory '{dir_name}' exists")
        else:
            print(f"⚠️  Directory '{dir_name}' missing (will be created automatically)")
            try:
                os.makedirs(dir_name, exist_ok=True)
                print(f"   Created '{dir_name}'")
            except Exception as e:
                print(f"   Failed to create: {e}")
                all_exist = False
    
    return all_exist

def main():
    print("=" * 50)
    print("Campus Connect - Setup Verification")
    print("=" * 50)
    print()
    
    # Check Python version
    print("Checking Python version...")
    python_ok = check_python_version()
    print()
    
    if not python_ok:
        print("❌ Please install Python 3.7 or higher")
        return False
    
    # Check core dependencies
    print("Checking core dependencies...")
    core_modules = [
        ('Flask', 'flask'),
        ('Flask-CORS', 'flask_cors'),
        ('OpenCV', 'cv2'),
        ('NumPy', 'numpy'),
        ('Pillow', 'PIL'),
    ]
    
    core_ok = True
    for name, import_name in core_modules:
        if not check_module(name, import_name):
            core_ok = False
    
    print()
    
    # Check optional dependencies
    print("Checking optional dependencies...")
    optional_modules = [
        ('Face Recognition', 'face_recognition'),
        ('GeoPy', 'geopy'),
        ('Redis', 'redis'),
        ('PSUtil', 'psutil'),
        ('Waitress', 'waitress'),
    ]
    
    optional_ok = True
    for name, import_name in optional_modules:
        if not check_module(name, import_name):
            optional_ok = False
            print(f"   (Optional - can install later)")
    
    print()
    
    # Check directories
    print("Checking directories...")
    dirs_ok = check_directories()
    print()
    
    # Summary
    print("=" * 50)
    print("Summary:")
    print("=" * 50)
    
    if python_ok and core_ok:
        print("✅ Core setup is complete!")
        if optional_ok:
            print("✅ All optional dependencies installed!")
        else:
            print("⚠️  Some optional dependencies missing (not critical)")
        
        if dirs_ok:
            print("✅ All directories ready")
        
        print()
        print("You can now run:")
        print("  - Python backend: python face_recognition_server.py")
        print("  - Web frontend: Open index.html in browser")
        return True
    else:
        print("❌ Setup incomplete")
        print()
        print("Please run:")
        print("  pip install -r requirements.txt")
        return False

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)

