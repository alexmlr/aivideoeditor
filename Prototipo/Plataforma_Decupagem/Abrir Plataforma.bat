@echo off
title Plataforma de decupagem (deixe esta janela aberta)
echo Abrindo a plataforma em http://127.0.0.1:8765/ ...
echo Se o navegador nao abrir sozinho, copie esse endereco no Chrome ou no Edge.
echo Para encerrar, feche esta janela.
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0abrir_plataforma.ps1"
if %errorlevel%==2 exit /b 0
echo.
echo A plataforma parou. Se apareceu algum erro acima, mande um print.
pause
