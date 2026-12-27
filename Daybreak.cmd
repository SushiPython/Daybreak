@echo off
setlocal
cd /d "%~dp0"
title Daybreak - Sunshine game library
echo.
echo   1  Scan and sync - approve new games
echo   2  Review all games - change approvals
echo   3  Preview changes only
echo   4  Watch for changes until closed
echo   5  Roll back the last sync
echo   6  Exit
echo.
choice /c 123456 /n /m "Choose 1-6: "
set "action=%errorlevel%"
if "%action%"=="6" exit /b
if "%action%"=="1" node daybreak.js sync
if "%action%"=="2" node daybreak.js review
if "%action%"=="3" node daybreak.js dry-run
if "%action%"=="4" node daybreak.js watch
if "%action%"=="5" node daybreak.js rollback
pause
