@echo off
echo ====================================
echo Frisk Backend - Starting Server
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

REM Start the server
echo.
echo Starting FastAPI server...
echo API Documentation: http://localhost:8000/docs
echo.
python main.py

pause
