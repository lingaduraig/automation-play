@echo off
setlocal
pushd "%~dp0" || exit /b 1

where npm.cmd >nul 2>&1
if errorlevel 1 (
    echo Install Node.js 22.12 or later, then run start.bat again.
    goto :failed
)

if "%~1"=="" if not defined HOST if not defined PORT (
    node -e "fetch('http://127.0.0.1:5173', {signal: AbortSignal.timeout(1000)}).then(r => r.text()).then(html => {process.exitCode = html.includes('\x3ctitle\x3ePlaywright Lab\x3c/title\x3e') ? 0 : 1}).catch(() => {process.exitCode = 1})"
    if not errorlevel 1 (
        echo Playwright Lab is already running at http://127.0.0.1:5173
        pause
        popd
        exit /b 0
    )
)

if exist "node_modules\.bin\vite.cmd" if exist "node_modules\.bin\playwright.cmd" goto :browsers
echo Installing project dependencies...
call npm.cmd ci
if errorlevel 1 goto :failed

:browsers
echo Checking Playwright browsers...
call "node_modules\.bin\playwright.cmd" install chromium firefox webkit
if errorlevel 1 goto :failed

echo Open the local address shown below. Press Ctrl+C to stop the server.
call npm.cmd run dev -- %*
if errorlevel 1 goto :failed
popd
exit /b 0

:failed
echo Playwright Lab could not start. See the message above for details.
popd
pause
exit /b 1
