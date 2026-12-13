@echo off
setlocal
cd /d "%~dp0"

echo ============================================
echo  Customer Plotting - publish to GitHub Pages
echo ============================================
echo.

where git >nul 2>nul
if errorlevel 1 (
  echo Git was not found on this PC.
  echo.
  echo Use the GitHub web upload instead:
  echo   Repository - Add file - Upload files
  echo   Drag the "assets" and "icons" folders, then Commit.
  echo.
  pause
  exit /b 1
)

git config user.name "Rezwan-ipe-062" >nul
git config user.email "Rezwan-ipe-062@users.noreply.github.com" >nul

if not exist ".git" (
  echo Initialising repository...
  git init
)

echo Running tests...
node --test tests/core.test.js tests/sheet.test.js
if errorlevel 1 (
  echo.
  echo Tests failed - nothing was pushed.
  pause
  exit /b 1
)

echo Staging files...
git add -A

echo Committing...
git commit -m "fix: publish assets and icons, wire Apps Script endpoint"
if errorlevel 1 echo No new changes to commit - continuing.

git branch -M main
git remote remove origin >nul 2>nul
git remote add origin https://github.com/Rezwan-ipe-062/Customer-Location.git

echo Pushing to GitHub...
git push origin main
if errorlevel 1 (
  echo.
  echo Push failed. Make sure gh is logged in: run "gh auth login" once,
  echo or sign in to GitHub in a browser and retry.
  echo.
  pause
  exit /b 1
)

echo.
echo Done. GitHub Pages rebuilds in about a minute:
echo https://rezwan-ipe-062.github.io/Customer-Location/
echo.
pause
