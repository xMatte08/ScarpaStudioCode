@echo off
rem Esegue un file Java come Eclipse:
rem  - trova da solo la cartella del progetto (quella che contiene src, o .project);
rem  - legge il package dal file e lancia la classe con il nome completo (es. it.scarpa.Main);
rem  - compila in bin, con le librerie in lib, e avvia il programma DALLA cartella del progetto
rem    (cosi' i percorsi relativi come data/festival.xml funzionano come in Eclipse).
rem Uso (lo chiama il pulsante Run): java-esegui "C:\...\Progetto\src\it\scarpa\Main.java"
setlocal EnableExtensions
set "file=%~f1"
set "nome=%~n1"
if not exist "%file%" (echo File non trovato: %1 & exit /b 1)

rem --- cartella del progetto: si sale finche' si trova src\ o .project
set "d=%~dp1"
:sali
if exist "%d%src\" goto trovata
if exist "%d%.project" goto trovata
for %%i in ("%d%..") do set "su=%%~fi"
if not "%su:~-1%"=="\" set "su=%su%\"
if /i "%su%"=="%d%" goto nessuna
set "d=%su%"
goto sali
:nessuna
set "d=%~dp1"
:trovata
set "radice=%d%"

rem --- sorgenti: src se c'e', altrimenti la cartella del file
set "sp=%radice%src"
if not exist "%sp%\" set "sp=%~dp1."

rem --- package scritto nel file (riga "package xxx;")
set "pkg="
for /f "tokens=2 delims=; " %%p in ('findstr /b /c:"package " "%file%"') do set "pkg=%%p."

pushd "%radice%"
if not exist bin mkdir bin
rem javac NON legge bin: compila sempre dai sorgenti. In bin possono esserci .class fatti da Eclipse o dal
rem supporto Java dell'editor con un'altra versione di Java (es. 25), che il Java del PC (es. 21) rifiuta.
call javac-colori -encoding UTF-8 -d bin -cp "lib\*" -sourcepath "%sp%" "%file%"
if errorlevel 1 (popd & exit /b 1)
rem accenti giusti nel terminale (UTF-8 sia per la console sia per Java)
chcp 65001 >nul
rem errori colorati anche mentre il programma gira: si parte da ScarpaAvvio (compilato una volta per utente;
rem il numero nella cartella cambia quando cambia ScarpaAvvio.java). Se non si compila, si parte come prima.
set "avvio=%LOCALAPPDATA%\ScarpaStudioCode\avvio-1"
if not exist "%avvio%\ScarpaAvvio.class" javac -encoding UTF-8 -d "%avvio%" "%~dp0ScarpaAvvio.java" >nul 2>&1
if exist "%avvio%\ScarpaAvvio.class" (
  java -Dstdout.encoding=UTF-8 -Dstderr.encoding=UTF-8 -Dstdin.encoding=UTF-8 -cp "bin;lib\*;%avvio%" ScarpaAvvio %pkg%%nome%
) else (
  java -Dstdout.encoding=UTF-8 -Dstderr.encoding=UTF-8 -Dstdin.encoding=UTF-8 -cp "bin;lib\*" %pkg%%nome%
)
set "rc=%errorlevel%"
popd
exit /b %rc%
