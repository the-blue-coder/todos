@echo off
cd /d "%~dp0"
for /f "usebackq tokens=1,* delims==" %%a in (".env") do set "%%a=%%b"
start "" "http://localhost:%PORT%"
node --env-file=.env server.js
