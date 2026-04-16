# Quick Start Guide - Campus Connect

## The Problem
You encountered a PowerShell execution policy error when trying to activate the virtual environment. This is a common Windows security feature that prevents scripts from running.

## The Solution
We've created multiple ways to run the project that bypass this issue:

## Option 1: Use the Batch File (Recommended for Windows)
Simply double-click or run:
```cmd
setup_and_run.bat
```

This will:
- ✅ Check Python installation
- ✅ Create virtual environment if needed
- ✅ Activate the virtual environment
- ✅ Install all dependencies
- ✅ Start the server

## Option 2: Use PowerShell Script (Bypasses Execution Policy)
Run in PowerShell:
```powershell
powershell -ExecutionPolicy Bypass -File setup_and_run.ps1
```

## Option 3: Manual Setup

### Step 1: Create Virtual Environment
```cmd
python -m venv .venv
```

### Step 2: Activate Virtual Environment
**Using Batch file (no execution policy issues):**
```cmd
activate.bat
```

**Or manually:**
```cmd
.venv\Scripts\activate.bat
```

### Step 3: Install Dependencies
```cmd
pip install --upgrade pip
pip install -r requirements.txt
```

### Step 4: Run the Project

**For Python Backend (Face Recognition):**
```cmd
python face_recognition_server.py
```

**For Web Frontend:**
Simply open `index.html` in your browser.

## Fixing PowerShell Execution Policy (Optional)

If you want to permanently allow scripts to run, open PowerShell as Administrator and run:
```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

This allows locally created scripts to run while still protecting against downloaded scripts.

## Troubleshooting

### Issue: "Python is not recognized"
**Solution:** Install Python from https://www.python.org/ and make sure to check "Add Python to PATH" during installation.

### Issue: "pip is not recognized"
**Solution:** Make sure the virtual environment is activated. You should see `(.venv)` in your command prompt.

### Issue: "Failed to install dlib or face-recognition"
**Solution:** These packages require Visual Studio Build Tools on Windows. Install them from:
https://visualstudio.microsoft.com/downloads/

### Issue: "Module not found"
**Solution:** Make sure you're in the project directory and the virtual environment is activated.

## Project Structure

- `index.html` - Main web interface
- `face_recognition_server.py` - Python backend for AI attendance
- `requirements.txt` - Python dependencies
- `setup_and_run.bat` - Easy setup script (Windows)
- `setup_and_run.ps1` - Easy setup script (PowerShell)
- `activate.bat` - Simple activation script

## Next Steps

1. Run `setup_and_run.bat` to get started
2. Open http://localhost:5000 for the Python backend
3. Open `index.html` for the web frontend
4. Check the README files for more details

## Need Help?

- Check `README.md` for project overview
- Check `AI_ATTENDANCE_README.md` for face recognition setup
- Review error messages carefully
- Make sure all prerequisites are installed

