# stop.ps1
# สคริปต์สำหรับหยุด AppLearn Docker Containers

param(
    [switch]$Remove,
    [switch]$CleanVolumes
)

Write-Host "===========================================" -ForegroundColor Cyan
Write-Host "  หยุด AppLearn Docker Containers" -ForegroundColor Cyan
Write-Host "===========================================" -ForegroundColor Cyan
Write-Host ""

# ตรวจสอบว่า Docker Desktop รันอยู่หรือไม่
Write-Host "[1/2] ตรวจสอบ Docker Desktop..." -ForegroundColor Yellow
$dockerRunning = docker info 2>$null
if (-not $?) {
    Write-Host "❌ Docker Desktop ไม่ได้รันอยู่!" -ForegroundColor Red
    Write-Host "   Containers อาจถูกปิดไปแล้ว" -ForegroundColor Gray
    exit 1
}
Write-Host "✅ Docker Desktop รันอยู่" -ForegroundColor Green
Write-Host ""

# ตรวจสอบว่าอยู่ในโฟลเดอร์โปรเจคหรือไม่
if (-not (Test-Path "docker-compose.yml")) {
    Write-Host "❌ ไม่พบไฟล์ docker-compose.yml" -ForegroundColor Red
    Write-Host "   กรุณารันสคริปต์นี้ในโฟลเดอร์โปรเจค" -ForegroundColor Red
    exit 1
}

# หยุด containers
Write-Host "[2/2] หยุด Docker Containers..." -ForegroundColor Yellow

if ($CleanVolumes) {
    Write-Host "   ⚠️  กำลังลบ volumes (ข้อมูลในฐานข้อมูลจะหายไป!)" -ForegroundColor Red
    $confirm = Read-Host "   พิมพ์ 'yes' เพื่อยืนยัน"
    if ($confirm -eq "yes") {
        docker compose down -v
        Write-Host "✅ หยุดและลบ volumes เรียบร้อย" -ForegroundColor Green
    } else {
        Write-Host "❌ ยกเลิกการลบ volumes" -ForegroundColor Yellow
        docker compose down
        Write-Host "✅ หยุด containers เรียบร้อย" -ForegroundColor Green
    }
} elseif ($Remove) {
    Write-Host "   (ลบ containers และ networks)" -ForegroundColor Gray
    docker compose down --remove-orphans
    Write-Host "✅ หยุดและลบ containers เรียบร้อย" -ForegroundColor Green
} else {
    docker compose down
    Write-Host "✅ หยุด containers เรียบร้อย" -ForegroundColor Green
}

Write-Host ""

# แสดงข้อความยืนยัน
Write-Host "===========================================" -ForegroundColor Cyan
Write-Host "  ✅ AppLearn หยุดทำงานแล้ว" -ForegroundColor Green
Write-Host "===========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "💡 เคล็ดลับ:" -ForegroundColor Yellow
Write-Host "   เริ่มรันใหม่:        .\start.ps1" -ForegroundColor Gray
Write-Host "   ลบ containers:       .\stop.ps1 -Remove" -ForegroundColor Gray
Write-Host "   ลบ volumes (ข้อมูล): .\stop.ps1 -CleanVolumes" -ForegroundColor Gray
Write-Host ""
