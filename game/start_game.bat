@echo off
setlocal
title Goth Robot Girl - Possession Combat Arena

set "WEB_DIR=%~dp0web"
set "PORT=8799"
set "URL=http://127.0.0.1:%PORT%"

echo ========================================================
echo   POSSESSION // Goth Robot Girl 3D Combat Arena
echo ========================================================
echo   Serving: %WEB_DIR%
echo   URL:     %URL%
echo   Press Ctrl+C in this window to stop the game server.
echo ========================================================
echo.

where python >nul 2>&1
if %errorlevel%==0 (
  set "PY_CMD=python"
) else (
  where py >nul 2>&1
  if %errorlevel%==0 (
    set "PY_CMD=py -3"
  ) else (
    echo [ERROR] Python 3 not found in PATH. Please install Python 3 to run the local game server.
    pause
    exit /b 1
  )
)

start "" cmd /c "timeout /t 1 /nobreak >nul && start "" "%URL%""
cd /d "%WEB_DIR%"
%PY_CMD% -m http.server %PORT% --bind 127.0.0.1
endlocal
