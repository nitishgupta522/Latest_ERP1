# PowerShell script to setup and run the project (bypasses execution policy)
# This script sets up the environment and runs the project

$ErrorActionPreference = "Stop"

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Campus Connect - Setup and Run Script" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Step 1: Check Python installation
Write-Host "[1/5] Checking Python installation..." -ForegroundColor Yellow
try {
    $pythonVersion = python --version 2>&1
    Write-Host "  Found: $pythonVersion" -ForegroundColor Green
} catch {
    Write-Host "  ERROR: Python is not installed or not in PATH" -ForegroundColor Red
    Write-Host "  Please install Python 3.7 or higher from https://www.python.org/" -ForegroundColor Red
    exit 1
}

# Step 2: Create virtual environment if it doesn't exist
Write-Host "[2/5] Setting up virtual environment..." -ForegroundColor Yellow
if (-not (Test-Path ".venv")) {
    Write-Host "  Creating virtual environment..." -ForegroundColor Yellow
    python -m venv .venv
    if ($LASTEXITCODE -ne 0) {
        Write-Host "  ERROR: Failed to create virtual environment" -ForegroundColor Red
        exit 1
    }
    Write-Host "  Virtual environment created!" -ForegroundColor Green
} else {
    Write-Host "  Virtual environment already exists" -ForegroundColor Green
}

# Step 3: Activate virtual environment
Write-Host "[3/5] Activating virtual environment..." -ForegroundColor Yellow
$activateScript = ".venv\Scripts\Activate.ps1"
if (Test-Path $activateScript) {
    # Use bypass execution policy
    & powershell -ExecutionPolicy Bypass -File $activateScript
    Write-Host "  Virtual environment activated!" -ForegroundColor Green
} else {
    Write-Host "  ERROR: Activation script not found" -ForegroundColor Red
    exit 1
}

# Step 4: Install dependencies
Write-Host "[4/5] Installing Python dependencies..." -ForegroundColor Yellow
if (Test-Path "requirements.txt") {
    Write-Host "  This may take a few minutes..." -ForegroundColor Yellow
    python -m pip install --upgrade pip
    python -m pip install -r requirements.txt
    if ($LASTEXITCODE -ne 0) {
        Write-Host "  WARNING: Some dependencies may have failed to install" -ForegroundColor Yellow
        Write-Host "  You can try installing manually later" -ForegroundColor Yellow
    } else {
        Write-Host "  Dependencies installed successfully!" -ForegroundColor Green
    }
} else {
    Write-Host "  WARNING: requirements.txt not found" -ForegroundColor Yellow
}

# Step 5: Run the project
Write-Host "[5/5] Starting the project..." -ForegroundColor Yellow
Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Starting Campus Connect..." -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "The web application should open in your browser." -ForegroundColor Green
Write-Host "If not, open: http://localhost:5000" -ForegroundColor Green
Write-Host ""
Write-Host "Press Ctrl+C to stop the server" -ForegroundColor Yellow
Write-Host ""

# Check if face_recognition_server.py exists and run it, otherwise just open index.html
if (Test-Path "face_recognition_server.py") {
    Write-Host "Starting Python backend server..." -ForegroundColor Yellow
    python face_recognition_server.py
} else {
    Write-Host "Python backend not found. Opening web interface..." -ForegroundColor Yellow
    Start-Process "index.html"
}

