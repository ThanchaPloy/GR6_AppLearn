# start.ps1
# สคริปต์สำหรับเริ่มรัน AppLearn Docker Containers

param(
    [switch]$Build,
    [switch]$NoBuild,
    [switch]$Logs
)

Write-Host "===========================================" -ForegroundColor Cyan
Write-Host "  เริ่มรัน AppLearn Docker Containers" -ForegroundColor Cyan
Write-Host "===========================================" -ForegroundColor Cyan
Write-Host ""

# ตรวจสอบว่า Docker Desktop รันอยู่หรือไม่
Write-Host "[1/4] ตรวจสอบ Docker Desktop..." -ForegroundColor Yellow
$dockerRunning = docker info 2>$null
if (-not $?) {
    Write-Host "Docker Desktop ไม่ได้รันอยู่!" -ForegroundColor Red
    Write-Host "กรุณาเปิด Docker Desktop แล้วลองใหม่อีกครั้ง" -ForegroundColor Red
    exit 1
}
Write-Host "Docker Desktop รันอยู่" -ForegroundColor Green
Write-Host ""

# ตรวจสอบว่าอยู่ในโฟลเดอร์โปรเจคหรือไม่
if (-not (Test-Path "docker-compose.yml")) {
    Write-Host "ไม่พบไฟล์ docker-compose.yml" -ForegroundColor Red
    Write-Host "กรุณารันสคริปต์นี้ในโฟลเดอร์โปรเจค" -ForegroundColor Red
    exit 1
}

# สร้างและเริ่มรัน containers
Write-Host "[2/4] เริ่มรัน Docker Containers..." -ForegroundColor Yellow

if ($Build) {
    Write-Host "(กำลัง build images ใหม่...)" -ForegroundColor Gray
    docker compose up --build -d
} elseif ($NoBuild) {
    Write-Host "(ไม่ build ใช้ images เดิม)" -ForegroundColor Gray
    docker compose up -d --no-build
} else {
    docker compose up -d
}

if ($LASTEXITCODE -ne 0) {
    Write-Host "เกิดข้อผิดพลาดในการรัน Docker Compose" -ForegroundColor Red
    exit 1
}

Write-Host "Containers กำลังรัน" -ForegroundColor Green
Write-Host ""

# รอให้ services พร้อม
Write-Host "[3/4] รอให้ services พร้อม..." -ForegroundColor Yellow
Start-Sleep -Seconds 5

# ตรวจสอบสถานะ containers
Write-Host "[4/4] ตรวจสอบสถานะ containers..." -ForegroundColor Yellow
docker compose ps
Write-Host ""

# แสดง URLs
Write-Host "===========================================" -ForegroundColor Cyan
Write-Host "AppLearn พร้อมใช้งานแล้ว!" -ForegroundColor Green
Write-Host "===========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Frontend (เว็บแอป):" -ForegroundColor White
Write-Host "http://localhost:5173" -ForegroundColor Cyan
Write-Host ""
Write-Host "PocketBase Dashboard:" -ForegroundColor White
Write-Host "http://localhost:8090/_/" -ForegroundColor Cyan
Write-Host "Email: 66050762@kmitl.ac.th" -ForegroundColor Gray
Write-Host "Pass:  Ploy1234" -ForegroundColor Gray
Write-Host ""
Write-Host "Backend API:" -ForegroundColor White
Write-Host "http://localhost:3002" -ForegroundColor Cyan
Write-Host ""

# ถ้าต้องการดู logs
if ($Logs) {
    Write-Host "===========================================" -ForegroundColor Cyan
    Write-Host "กำลังแสดง logs (กด Ctrl+C เพื่อออก)..." -ForegroundColor Yellow
    Write-Host "===========================================" -ForegroundColor Cyan
    Write-Host ""
    docker compose logs -f
} else {
    Write-Host "เคล็ดลับ:" -ForegroundColor Yellow
    Write-Host "ดู logs:     .\logs.ps1" -ForegroundColor Gray
    Write-Host "หยุดรัน:     .\stop.ps1" -ForegroundColor Gray
    Write-Host "Build ใหม่:  .\start.ps1 -Build" -ForegroundColor Gray
    Write-Host ""
}
