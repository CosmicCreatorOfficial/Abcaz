@echo off
cd /d "%~dp0"
where py >nul 2>nul && (py -3 downloader.py & goto end)
python downloader.py
if errorlevel 9009 echo Python is not installed. Get it free from https://www.python.org/downloads/
:end
pause
