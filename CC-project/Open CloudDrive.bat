@echo off
cd /d "%~dp0"
start "CloudDrive browser" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:8000"
py -m http.server 8000
if errorlevel 1 (
    echo.
    echo Could not start the server with "py". Trying "python" instead...
    python -m http.server 8000
)
pause
