@echo off
rem EVE Explorer per Windows: installa, aggiorna e avvia. Basta questo file.
rem Crea la cartella EVE-Explorer qui accanto; per disinstallare, cancellala.
setlocal
title EVE Explorer
set "REPO=FraxxDev/eve-explorer"
if not defined EVE_BRANCH set "EVE_BRANCH=stable"
set "APP=%~dp0EVE-Explorer"
if not exist "%APP%" mkdir "%APP%"

rem uv gestisce Python, venv e dipendenze. Se manca, resta tutto dentro la cartella dell'app.
set "UV=uv"
where uv >nul 2>nul
if not errorlevel 1 goto ready
set "UV=%APP%\.uv\uv.exe"
set "UV_CACHE_DIR=%APP%\.uv\cache"
set "UV_PYTHON_INSTALL_DIR=%APP%\.uv\python"
if exist "%UV%" goto ready
echo Installo uv...
set "UV_UNMANAGED_INSTALL=%APP%\.uv"
powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://astral.sh/uv/install.ps1 | iex"
if exist "%UV%" goto ready
echo Non riesco a installare uv: controlla la connessione.
goto failed

:ready
if not exist "%APP%\launcher\update.py" goto install
"%UV%" run --quiet --project "%APP%" --frozen python "%APP%\launcher\update.py" "%APP%"
goto start

:install
"%UV%" run --quiet --no-project "https://raw.githubusercontent.com/%REPO%/%EVE_BRANCH%/launcher/update.py" "%APP%"
if errorlevel 1 goto failed

:start
"%UV%" run --quiet --project "%APP%" --frozen python "%APP%\launcher\server.py" %*
if errorlevel 1 goto failed
exit /b 0

:failed
pause
exit /b 1
