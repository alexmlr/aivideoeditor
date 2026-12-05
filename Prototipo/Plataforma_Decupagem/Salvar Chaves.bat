@echo off
title Salvar chaves da plataforma
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0salvar_chaves.ps1"
echo.
pause
