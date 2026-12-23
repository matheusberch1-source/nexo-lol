@echo off
title Instalar Nexo
if not exist "%~dp0instalar.ps1" (
  echo Primeiro extraia o arquivo zip: botao direito nele, Extrair tudo.
  pause
  exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalar.ps1"
pause
