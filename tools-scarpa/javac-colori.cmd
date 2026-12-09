@echo off
rem javac con gli errori colorati: rosso gli errori, giallo gli avvisi, verde il segno ^ sotto il punto sbagliato.
setlocal
set "out=%TEMP%\scarpa-javac-%RANDOM%.txt"
javac %* 2> "%out%"
set rc=%errorlevel%
busybox awk -f "%~dp0javac-colori.awk" "%out%"
del "%out%" 2>nul
exit /b %rc%
