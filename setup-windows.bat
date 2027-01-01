@echo off
cd /d "%~dp0"
if not exist .env copy .env.example .env
echo Set ADMIN_PASSWORD, save and close Notepad.
notepad .env
call npm install
call npm run dev
