# logs.ps1
# สคริปต์สำหรับดู logs ของ AppLearn Docker Containers

param(
    [string]$Service = "",
    [switch]$NoFollow,
    [int]$Tail = 50
)

Write-Host "===========================================" -ForegroundColor Cyan
Write-Host "  AppLearn Docker Logs" -ForegroundColor Cyan
Write-Host "===========================================" -ForegroundColor Cyan
Write-Host ""

# ตรวจสอบว่า Docker Desktop รันอยู่หรือไม่
$dockerRunning = docker info 2>$null
if (-not $?) {
    Write-Host "❌ Docker Desktop ไม่ได้รันอยู่!" -ForegroundColor Red
    exit 1
}

# ตรวจสอบว่าอยู่ในโฟลเดอร์โปรเจคหรือไม่
if (-not (Test-Path "docker-compose.yml")) {
    Write-Host "❌ ไม่พบไฟล์ docker-compose.yml" -ForegroundColor Red
    Write-Host "   กรุณารันสคริปต์นี้ในโฟลเดอร์โปรเจค" -ForegroundColor Red
    exit 1
}

# แสดง logs
if ($Service -ne "") {
    Write-Host "📋 กำลังแสดง logs ของ: $Service" -ForegroundColor Yellow
    Write-Host "   (กด Ctrl+C เพื่อออก)" -ForegroundColor Gray
    Write-Host ""
    
    if ($NoFollow) {
        docker compose logs --tail=$Tail $Service
    } else {
        docker compose logs -f --tail=$Tail $Service
    }
} else {
    Write-Host "📋 กำลังแสดง logs ของทุก services" -ForegroundColor Yellow
    Write-Host "   (กด Ctrl+C เพื่อออก)" -ForegroundColor Gray
    Write-Host ""
    
    if ($NoFollow) {
        docker compose logs --tail=$Tail
    } else {
        docker compose logs -f --tail=$Tail
    }
}

Write-Host ""
Write-Host "💡 เคล็ดลับ:" -ForegroundColor Yellow
Write-Host "   ดู logs ของ service เดียว:  .\logs.ps1 -Service backend" -ForegroundColor Gray
Write-Host "   ดู logs แบบไม่ติดตาม:        .\logs.ps1 -NoFollow" -ForegroundColor Gray
Write-Host "   ดู logs 100 บรรทัดล่าสุด:    .\logs.ps1 -Tail 100" -ForegroundColor Gray
Write-Host ""
