@echo off
title Nurture - Free Hospitality Marketing Strategist
cd /d "%~dp0\.."

echo ============================================================
echo   Nurture v1.0.0 - Free F^&B ^& Hospitality Marketing Suite
echo   100%% Free ^& Open Source - No Subscriptions Required
echo ============================================================
echo.

if not exist ".venv\Scripts\python.exe" (
    echo [1/2] First-time setup: creating local Python environment...
    python -m venv .venv
    echo [2/2] Installing Nurture package...
    .venv\Scripts\pip.exe install -e .
)

echo Opening Nurture in your browser (http://127.0.0.1:8501)...
.venv\Scripts\nurture.exe dashboard
pause
