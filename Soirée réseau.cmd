@echo off
cd /d "%~dp0"
node scripts/serve-local.mjs --lan
pause
