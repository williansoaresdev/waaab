@echo off
rem Liga o Waaab e abre a pagina no navegador.
rem Para desligar, feche esta janela.

chcp 65001 >nul
title Waaab
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo O Node.js nao foi encontrado. Instale em https://nodejs.org e tente de novo.
  pause
  exit /b 1
)

echo Para desligar o Waaab, feche esta janela.
node server.js --open
if errorlevel 1 pause
