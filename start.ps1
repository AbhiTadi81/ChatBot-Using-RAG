Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "       Knowora RAG SaaS Platform Launcher" -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Starting all 3 application services in dedicated windows..." -ForegroundColor Yellow

$rootDir = Split-Path -Parent $MyInvocation.MyCommand.Path

# 1. FastAPI AI microservice
Write-Host "[1/3] Launching FastAPI AI Microservice on port 8000..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$rootDir\ai-service'; python -m uvicorn app.main:app --host 127.0.0.1 --port 8000"

# 2. Node.js backend gateway
Write-Host "[2/3] Launching Node.js Backend Gateway on port 5000..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$rootDir\backend'; node server.js"

# 3. React Vite frontend
Write-Host "[3/3] Launching React Vite Frontend on port 3000..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$rootDir\frontend'; npm run dev"

Write-Host ""
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "All 3 services successfully launched!" -ForegroundColor Green
Write-Host "  -> Frontend:   http://localhost:3000" -ForegroundColor White
Write-Host "  -> Gateway:    http://localhost:5000/api/health" -ForegroundColor White
Write-Host "  -> AI Service: http://localhost:8000/docs" -ForegroundColor White
Write-Host "========================================================" -ForegroundColor Cyan
