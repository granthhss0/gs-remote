@echo off
:: ============================================================
::  Remote Gaming — Windows Build Script
::  Produces: dist\remote-gaming.exe
:: ============================================================

echo.
echo  [1/4] Installing dependencies...
call npm install
if errorlevel 1 ( echo FAILED: npm install & pause & exit /b 1 )

echo.
echo  [2/4] Installing pkg (bundler)...
call npm install -g pkg
if errorlevel 1 ( echo FAILED: npm install pkg & pause & exit /b 1 )

echo.
echo  [3/4] Building exe...
if not exist dist mkdir dist
if not exist dist mkdir dist
call pkg launcher.js --targets node18-win-x64 --config pkg.config.json --output dist\remote-gaming.exe
if errorlevel 1 ( echo FAILED: pkg build & pause & exit /b 1 )

echo.
echo  [4/4] Copying required files to dist\...
::
::  IMPORTANT: These native binaries can't be embedded in the exe.
::  They must sit next to remote-gaming.exe in the dist\ folder.
::
::  If you have ffmpeg.exe and cloudflared.exe somewhere, copy them:
::  copy /Y "C:\path\to\ffmpeg.exe"      dist\
::  copy /Y "C:\path\to\cloudflared.exe" dist\
::
::  Or download them:
::    ffmpeg:      https://ffmpeg.org/download.html  (Windows build, add ffmpeg.exe)
::    cloudflared: https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/

echo.
echo  ============================================================
echo   BUILD COMPLETE
echo   Output: dist\remote-gaming.exe
echo.
echo   Make sure these are in the dist\ folder alongside the exe:
echo     - ffmpeg.exe       (from ffmpeg.org)
echo     - cloudflared.exe  (from Cloudflare)
echo  ============================================================
echo.
pause
