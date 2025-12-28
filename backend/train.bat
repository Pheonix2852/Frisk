@echo off
echo ====================================
echo Frisk - Training Phishing Detection Model
echo ====================================
echo.

cd /d %~dp0

REM Check if venv exists
if not exist "venv" (
    echo Creating virtual environment...
    python -m venv venv
)

REM Activate venv
call venv\Scripts\activate.bat

REM Install dependencies
echo Installing dependencies...
pip install -r requirements.txt -q

REM Run training
echo.
echo Starting model training...
echo This may take a while depending on your GPU...
echo.
python training\finetune_gemma.py

pause
