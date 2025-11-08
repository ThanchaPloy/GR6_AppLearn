# คู่มือการรัน AppLearn ด้วย Docker (ภาษาไทย)

> **สรุปสถานะปัจจุบัน** (8 พ.ย. 2568):  
> - ✅ PocketBase, Backend, Frontend รันได้ผ่าน `docker-compose` แล้ว  
> - ✅ ล็อกอินผ่าน Dashboard ได้ (http://localhost:8090/_/)  
> - ⚠️  Backend authenticate กับ PocketBase ล้มเหลว (ปัญหา timing / network เชื่อมต่อ) — ดูวิธีแก้ด้านล่าง

---

## เริ่มต้นใช้งาน

### 1. ติดตั้ง Docker Desktop
- ดาวน์โหลดและติดตั้ง [Docker Desktop for Windows](https://www.docker.com/products/docker-desktop/)
- เปิด Docker Desktop แล้วรอให้ Docker Engine รัน

### 2. เข้าโฟลเดอร์โปรเจค
```powershell
cd "C:\projects\App-Learn"
```

### 3. สร้างและเริ่มรัน containers
```powershell
docker compose up --build -d
```

คำอธิบาย:
- `--build`: สร้าง images ใหม่ (backend, frontend, pocketbase)
- `-d`: รันใน background (detached mode)

### 4. ตรวจสอบสถานะ
```powershell
docker compose ps
```

ควรเห็น 3 containers:
- `app-learn-pocketbase-1` (พอร์ต 8090)
- `app-learn-backend-1` (พอร์ต 3002)
- `app-learn-frontend-1` (พอร์ต 5173 → 80 ภายใน container)

---

## การเข้าถึงบริการ

| บริการ | URL | คำอธิบาย |
|--------|-----|---------|
| **Frontend (เว็บแอป)** | http://localhost:5173 | หน้าแอปพลิเคชัน (React + Vite) |
| **PocketBase Dashboard** | http://localhost:8090/_/ | แดชบอร์ดจัดการฐานข้อมูล + ผู้ใช้ |
| **Backend API** | http://localhost:3002 | REST API สำหรับ backend (Express) |

---

## ข้อมูลสำคัญ

### Superuser / Admin Credentials
- **Email**: `66050762@kmitl.ac.th`
- **Password**: `Ploy1234`

ใช้สำหรับ:
- ล็อกอินที่ PocketBase Dashboard (http://localhost:8090/_/)
- Backend authenticate อัตโนมัติผ่าน environment variables:
  - `PB_ADMIN_EMAIL=66050762@kmitl.ac.th`
  - `PB_ADMIN_PASS=Ploy1234`

**หมายเหตุ**: Superuser นี้ถูกสร้างผ่าน CLI command:
```bash
docker compose exec pocketbase /pocketbase/pocketbase superuser upsert "66050762@kmitl.ac.th" "Ploy1234" --dir /pb_data
```

### ข้อมูล PocketBase (`pb_data`)
- **ที่ตั้ง**: `C:\projects\App-Learn\pocketbase\pb_data`
- **ความสำคัญ**: โฟลเดอร์นี้เก็บฐานข้อมูล SQLite ทั้งหมด (users, classes, assignments, etc.)
- **การสำรอง**: ใช้ `robocopy` หรือ copy ปกติเพื่อสำรอง pb_data ก่อนทำการเปลี่ยนแปลงใหญ่

**คำแนะนำ**: ถ้าต้องการใช้ข้อมูลจาก OneDrive repo เดิม:
```powershell
# สำรอง pb_data ปัจจุบัน (ถ้ามี)
Rename-Item "C:\projects\App-Learn\pocketbase\pb_data" "pb_data.bak_$(Get-Date -Format 'yyyyMMdd_HHmm')"

# คัดลอกจาก OneDrive
robocopy "C:\Users\Asus\OneDrive - KMITL\Desktop\KMITL\3rd year\App-Lean\pocketbase\pb_data" "C:\projects\App-Learn\pocketbase\pb_data" /MIR

# รีสตาร์ท pocketbase
docker compose restart pocketbase
```

---

## คำสั่งที่ใช้บ่อย

### ดู Logs
```powershell
# ดู logs ทั้งหมด
docker compose logs -f

# ดู logs เฉพาะ service
docker compose logs -f pocketbase
docker compose logs -f backend
docker compose logs -f frontend

# ดู logs ล่าสุด 200 บรรทัด
docker compose logs --tail 200 backend
```

### รีสตาร์ท Services
```powershell
# รีสตาร์ททุก service
docker compose restart

# รีสตาร์ทเฉพาะ backend
docker compose restart backend
```

### หยุดและลบ Containers
```powershell
# หยุด containers (ข้อมูล pb_data ยังคงอยู่)
docker compose down

# หยุดและลบ volumes (ระวัง: จะลบข้อมูล pb_data ด้วย!)
docker compose down -v
```

### Rebuild Images
```powershell
# rebuild และสตาร์ทใหม่
docker compose up --build -d
```

---

## ปัญหาที่พบและวิธีแก้

### 1. Backend ไม่สามารถ Authenticate กับ PocketBase ได้

**อาการ**:
```
[pbAdminClient] admin auth failed - manual: fetch failed
[pbAdminClient] admin auth failed - manual: The requested resource wasn't found.
```

**สาเหตุ**:
- Backend start เร็วกว่า PocketBase พร้อมรับ request (timing issue)
- หรือ endpoint `/api/admins/auth-with-password` ไม่มีใน PocketBase version นี้

**วิธีแก้ชั่วคราว**:
1. รีสตาร์ท backend หลังจาก pocketbase รันได้แล้ว:
   ```powershell
   docker compose restart backend
   ```

2. ตรวจสอบ logs ของ backend:
   ```powershell
   docker compose logs --tail 200 backend | Select-String "auth"
   ```

**วิธีแก้ถาวร** (เพิ่ม healthcheck):

แก้ไข `docker-compose.yml` เพิ่ม healthcheck ให้ pocketbase:
```yaml
services:
  pocketbase:
    # ... existing config
    healthcheck:
      test: ["CMD", "wget", "--quiet", "--tries=1", "--spider", "http://localhost:8090/api/health"]
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 10s

  backend:
    # ... existing config
    depends_on:
      pocketbase:
        condition: service_healthy
```

แล้วรันใหม่:
```powershell
docker compose down
docker compose up --build -d
```

### 2. Port ชนกัน (Address already in use)

**วิธีแก้**:
```powershell
# ดู process ที่ใช้พอร์ต
Get-NetTCPConnection -LocalPort 8090 -ErrorAction SilentlyContinue
Get-NetTCPConnection -LocalPort 3002 -ErrorAction SilentlyContinue
Get-NetTCPConnection -LocalPort 5173 -ErrorAction SilentlyContinue

# หยุด process (แทน PID ด้วยหมายเลขจริง)
Stop-Process -Id <PID> -Force
```

หรือแก้พอร์ตใน `docker-compose.yml`:
```yaml
services:
  frontend:
    ports:
      - "8080:80"  # เปลี่ยนจาก 5173 เป็น 8080
```

### 3. OneDrive ล็อกไฟล์ (Cannot move/copy)

**วิธีแก้**: ใช้ robocopy แทน Move-Item/Copy-Item:
```powershell
robocopy "SOURCE_PATH" "DEST_PATH" /MIR /Z /R:3 /W:5
```

---

## โครงสร้างโปรเจค

```
C:\projects\App-Learn\
├── docker-compose.yml          # Main compose file
├── docker-compose.override.yml # Local overrides (env vars, build context)
├── pocketbase/
│   ├── Dockerfile              # Build PocketBase image (downloads linux binary)
│   └── pb_data/                # Database + storage (mounted into container)
│       ├── data.db             # Main SQLite database
│       ├── logs.db             # Logs database
│       └── storage/            # Uploaded files
├── backend/
│   ├── Dockerfile              # Node 18 alpine + Express
│   ├── .env                    # Backend environment variables
│   ├── package.json
│   └── src/
│       ├── server.js           # Main Express server
│       └── pbAdminClient.js    # PocketBase admin auth client
└── fontend/
    ├── Dockerfile              # Multi-stage: Vite build -> Nginx serve
    ├── src/                    # React components
    └── public/                 # Static assets
```

---

## FAQ

**Q: จะเปลี่ยนรหัสผ่าน admin ได้อย่างไร?**  
A: ใช้คำสั่ง:
```bash
docker compose exec pocketbase /pocketbase/pocketbase superuser upsert "66050762@kmitl.ac.th" "NEW_PASSWORD" --dir /pb_data
```
แล้วอัพเดต `PB_ADMIN_PASS` ใน `docker-compose.override.yml` และรีสตาร์ท backend.

**Q: จะสร้าง superuser เพิ่มได้อย่างไร?**  
A: ใช้คำสั่งเดียวกัน แต่เปลี่ยนอีเมล:
```bash
docker compose exec pocketbase /pocketbase/pocketbase superuser upsert "NEW_EMAIL@example.com" "PASSWORD" --dir /pb_data
```

**Q: ทำไม backend ใช้ volume mount (`./backend:/usr/src/app`)?**  
A: เพื่อให้ hot-reload ใช้งานได้ตอนพัฒนา (แก้โค้ดแล้ว container จะรีโหลดอัตโนมัติ). สำหรับ production ควรลบ volume mount นี้ออก.

**Q: จะลบข้อมูล pb_data ทั้งหมดและเริ่มใหม่ได้อย่างไร?**  
A:
```powershell
docker compose down
Remove-Item "C:\projects\App-Learn\pocketbase\pb_data" -Recurse -Force
docker compose up -d
# สร้าง superuser ใหม่
docker compose exec pocketbase /pocketbase/pocketbase superuser upsert "66050762@kmitl.ac.th" "Ploy1234" --dir /pb_data
```

---

## ติดต่อ / Issues

หากพบปัญหาหรือมีคำถาม:
1. ดู logs ของ service ที่เกิดปัญหา: `docker compose logs -f <service_name>`
2. ตรวจสอบว่า Docker Desktop รันอยู่และมี resource เพียงพอ
3. รีสตาร์ท containers: `docker compose restart`

---

**เวอร์ชันเอกสาร**: 1.0  
**อัพเดทล่าสุด**: 8 พฤศจิกายน 2568
