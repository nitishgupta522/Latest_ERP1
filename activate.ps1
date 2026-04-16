# PowerShell script to activate virtual environment (bypasses execution policy)
# This script bypasses the execution policy restriction

$ErrorActionPreference = "Stop"

# Get the script directory
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$venvPath = Join-Path $scriptDir ".venv"

if (-not (Test-Path $venvPath)) {
    Write-Host "Virtual environment not found. Creating one..." -ForegroundColor Yellow
    python -m venv .venv
}

# Activate the virtual environment by directly calling the activation script
$activateScript = Join-Path $venvPath "Scripts\Activate.ps1"

if (Test-Path $activateScript) {
    # Bypass execution policy for this script only
    & powershell -ExecutionPolicy Bypass -File $activateScript
    Write-Host "Virtual environment activated!" -ForegroundColor Green
} else {
    Write-Host "Activation script not found at: $activateScript" -ForegroundColor Red
    exit 1
}

