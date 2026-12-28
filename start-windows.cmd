@echo off
rem Double-click this file to open TrendSwell from the code on Windows.
rem It installs Node.js if it is missing, then everything else, then starts.
setlocal
cd /d "%~dp0"

call :check_node
if not errorlevel 1 goto start

echo.
echo TrendSwell needs Node.js 22.13 or newer. Installing it now ...
echo Windows may ask for your permission.
echo.
where winget >nul 2>nul
if errorlevel 1 goto manual
call winget install --id OpenJS.NodeJS.22 --exact --source winget
rem A window that is already open does not see the new program by itself.
set "PATH=%ProgramFiles%\nodejs;%PATH%"
call :check_node
if errorlevel 1 goto manual

:start
call npm.cmd run desktop
if not "%errorlevel%"=="0" goto failed
exit /b 0

:manual
echo.
echo Node.js could not be installed automatically.
echo Download and install it from https://nodejs.org
echo Then open this file again.
echo.
pause
exit /b 1

:failed
echo.
echo TrendSwell could not start. The reason is in the lines above.
echo.
pause
exit /b 1

:check_node
where node >nul 2>nul
if errorlevel 1 exit /b 1
node -e "const v=process.versions.node.split('.').map(Number);process.exit(v[0]>22||(v[0]===22&&v[1]>=13)?0:1)"
exit /b %errorlevel%
