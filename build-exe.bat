@echo off
setlocal
cd /d "%~dp0"

echo ========================================
echo   H3 Vault - Build Windows EXE
echo ========================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js not found. Please install LTS from https://nodejs.org/
  pause
  exit /b 1
)

echo [1/4] Installing root dependencies...
call npm install --legacy-peer-deps
if errorlevel 1 goto :fail

echo.
echo [2/4] Building web app (dist)...
call npm run build
if errorlevel 1 goto :fail

echo.
echo [3/4] Installing desktop builder dependencies...
pushd desktop
call npm install --legacy-peer-deps
if errorlevel 1 (
  popd
  goto :fail
)

echo.
echo [4/4] Packaging Windows EXE (Setup + Portable)...
call npm run build:win
if errorlevel 1 (
  popd
  goto :fail
)

echo.
echo [DONE] Output files in desktop\release\:
dir /b release\*.exe
start "" "release"
popd
pause
exit /b 0

:fail
echo.
echo [FAILED] Build stopped due to an error. Check the output above.
pause
exit /b 1
