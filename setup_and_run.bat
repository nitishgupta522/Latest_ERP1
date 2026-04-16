@echo off
REM Batch file to setup and run the project (no execution policy issues)

echo ========================================
echo Campus Connect - Setup and Run Script
echo ========================================
echo.

REM Step 1: Check Python installation
echo [1/5] Checking Python installation...
python --version >nul 2>&1
if errorlevel 1 (
    echo   ERROR: Python is not installed or not in PATH
    echo   Please install Python 3.7 or higher from https://www.python.org/
    pause
    exit /b 1
)
python --version
echo   Python found!
echo.

REM Step 2: Create virtual environment if it doesn't exist
echo [2/5] Setting up virtual environment...
if not exist ".venv" (
    echo   Creating virtual environment...
    python -m venv .venv
    if errorlevel 1 (
        echo   ERROR: Failed to create virtual environment
        pause
        exit /b 1
    )
    echo   Virtual environment created!
) else (
    echo   Virtual environment already exists
)
echo.

REM Step 3: Activate virtual environment
echo [3/5] Activating virtual environment...
call .venv\Scripts\activate.bat
if errorlevel 1 (
    echo   ERROR: Failed to activate virtual environment
    pause
    exit /b 1
)
echo   Virtual environment activated!
echo.

REM Step 4: Install dependencies
echo [4/5] Installing Python dependencies...
if exist "requirements.txt" (
    echo   This may take a few minutes...
    python -m pip install --upgrade pip
    python -m pip install -r requirements.txt
    if errorlevel 1 (
        echo   WARNING: Some dependencies may have failed to install
        echo   You can try installing manually later
    ) else (
        echo   Dependencies installed successfully!
    )
) else (
    echo   WARNING: requirements.txt not found
)
echo.

REM Step 5: Run the project
echo [5/5] Starting the project...
echo.
echo ========================================
echo Starting Campus Connect...
echo ========================================
echo.
echo The web application should open in your browser.
echo If not, open: http://localhost:5000
echo.
echo Press Ctrl+C to stop the server
echo.

REM Check if face_recognition_server.py exists and run it, otherwise just open index.html
if exist "face_recognition_server.py" (
    echo Starting Python backend server...
    python face_recognition_server.py
) else (
    echo Python backend not found. Opening web interface...
    start index.html
)

pause

