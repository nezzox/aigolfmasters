@echo off
cd /d "%~dp0"
where py >nul 2>nul
if not errorlevel 1 (
  py -3 "%~dp0preview-local.py"
) else (
  python "%~dp0preview-local.py"
)
if errorlevel 1 pause
