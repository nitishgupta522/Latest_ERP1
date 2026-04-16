@echo off
echo ===================================
echo    CAMPUSCONNECT PROJECT STARTUP
echo ===================================
echo.

echo Step 1: Checking Python installation...
python --version
if errorlevel 1 (
    echo ERROR: Python not found. Please install Python 3.7+
    pause
    exit /b 1
)
echo Python OK
echo.

echo Step 2: Starting Simple Backend Server...
echo Server will run on: http://localhost:5000
echo.
echo Open this file in your browser after server starts:
echo test-attendance-simple.html
echo.
echo Press Ctrl+C to stop the server
echo ===================================
echo.

python simple_backend_test.py

pause
