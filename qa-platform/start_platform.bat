@echo off
echo Starting Hilton Web QA Validator Platform...

:: Start Backend
start "QA-Backend" cmd /c "cd server && npm install && node index.js"

:: Start Frontend
start "QA-Frontend" cmd /c "cd client && npm install && npm run dev"

:: Wait a moment for servers to initialize
timeout /t 5 >nul

:: Automatically open browser
echo Opening Hilton QA Validator in your browser...
start http://localhost:5173

echo.
echo Platform is launching! 
echo.
pause
