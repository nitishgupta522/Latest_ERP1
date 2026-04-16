#!/usr/bin/env python3
"""
Simple startup script for the AI Attendance Backend Server
"""

import os
import sys
import subprocess
import logging

def check_dependencies():
    """Check if required dependencies are installed"""
    required_packages = ['flask', 'opencv-python', 'face-recognition', 'numpy']
    missing_packages = []
    
    for package in required_packages:
        try:
            __import__(package.replace('-', '_'))
        except ImportError:
            missing_packages.append(package)
    
    if missing_packages:
        print(f"Missing packages: {', '.join(missing_packages)}")
        print("Installing missing packages...")
        try:
            subprocess.check_call([sys.executable, '-m', 'pip', 'install'] + missing_packages)
            print("Packages installed successfully!")
        except subprocess.CalledProcessError:
            print("Failed to install packages. Please run: pip install -r requirements.txt")
            return False
    
    return True

def main():
    """Main function to start the backend server"""
    print("========================================")
    print("CampusConnect - AI Attendance Backend")
    print("========================================")
    print()
    
    # Check dependencies
    if not check_dependencies():
        sys.exit(1)
    
    # Create necessary directories
    os.makedirs('face_data', exist_ok=True)
    os.makedirs('logs', exist_ok=True)
    
    # Start the face recognition server
    try:
        print("Starting AI Attendance Server...")
        print("Server will be available at: http://localhost:5000")
        print("Press Ctrl+C to stop the server")
        print()
        
        # Import and run the server
        from face_recognition_server import app
        app.run(host='0.0.0.0', port=5000, debug=True)
        
    except ImportError as e:
        print(f"Error importing face_recognition_server: {e}")
        print("Make sure face_recognition_server.py exists in the current directory")
        sys.exit(1)
    except KeyboardInterrupt:
        print("\nServer stopped by user")
    except Exception as e:
        print(f"Error starting server: {e}")
        sys.exit(1)

if __name__ == '__main__':
    main()
