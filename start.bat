@echo off
echo ========================================================
echo       Knowora RAG SaaS Platform Launcher
echo ========================================================
echo.
echo Starting all 3 application services...
echo.

:: 1. Start FastAPI AI microservice in a new window
echo [1/3] Starting FastAPI Microservice on port 8000...
start "Knowora - FastAPI AI Service (Port 8000)" cmd /k "cd ai-service && python -m uvicorn app.main:app --host 127.0.0.1 --port 8000"

:: 2. Start Node.js Backend Gateway in a new window
echo [2/3] Starting Node.js Backend Gateway on port 5000...
start "Knowora - Node.js Gateway (Port 5000)" cmd /k "cd backend && node server.js"

:: 3. Start Vite Frontend in a new window
echo [3/3] Starting React Frontend on port 3000...
start "Knowora - React Frontend (Port 3000)" cmd /k "cd frontend && npm run dev"

echo.
echo ========================================================
echo All 3 services launched!
echo - Frontend:   http://localhost:3000
echo - Gateway:    http://localhost:5000/api/health
echo - AI Service: http://localhost:8000/docs
echo ========================================================
echo.
pause
