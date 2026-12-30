# ERP PT. Anaheim Nimbus Universal — Modul E-4: Tasklist & Eksekusi Agile

Sistem Monorepo terpadu untuk **Modul E-4: Tasklist dan Eksekusi Agile (Kelompok 4 / Kelas E)** — ERP Software PT. Anaheim Nimbus Universal (versi kontrak **Alur Sistem E-4 v1.5**).

Modul ini mengelola hierarki pekerjaan (*Module &rarr; Feature (opsional) &rarr; Task*), papan Kanban **4 kolom** (`TODO`, `IN_PROGRESS`, `IN_REVIEW`, `DONE`) ditambah status `CANCELLED` melalui change log MoM D-3, gerbang Dual-Approval TL & PM terintegrasi E-3 (`execution-readiness`), sub-tahap `IN_REVIEW` per `taskType`, ceklis PM 3 sub-item + sign-off TL, dependensi `HARD_BLOCK`/`WARNING`, siklus rollover mingguan, serta API downstream `API-K04-01` dan `API-K04-02`.

---

## Kepemilikan Data & Port Layanan

| Layanan | Port Default | Kepemilikan Data / Peran |
| :--- | :--- | :--- |
| **F-1 (Identitas & Auth)** | `4010` (Prism mock / service) | Pemilik akun, peran, dan penandatangan JWT **HS256** (`F1_JWT_SECRET`) |
| **D-1 (Project Intake)** | `3000` | Pemilik data proyek & status registrasi (`REGISTERED`, objek langsung tanpa amplop, WIB `+07:00`) |
| **E-3 (Planning & Readiness)** | `8000` (branch `dev`) | Pemilik baseline `APPROVED` (`planning-references`) & kesiapan eksekusi (`execution-readiness`) |
| **F-2 (SDM / Kepegawaian)** | `8080` | Pemilik data pegawai (`employeeId` untuk assignee) |
| **E-4 Backend (Laravel 13)** | `8001` | Pemilik modul, fitur, tugas, approval, review log, ceklis PM, dependensi, rollover & change log |
| **E-4 Frontend (React 18 + Vite)** | `5173` | Antarmuka Kanban, Tasklist, Approval, Review, Progres, & Proyek |

- **`projectId` Kanonis Demo:** `01924b1e-7f32-7a81-9b12-45e8a1234567`
- **Guard Hulu Fail-Closed:** Jika layanan hulu (D-1, E-3, F-1, F-2) tidak terjangkau saat operasi tulis/integrasi, E-4 menolak permintaan dengan **`503 UPSTREAM_UNAVAILABLE`** dan menyertakan `traceId` (`X-Trace-Id`), tanpa fallback mock.

---

## Prasyarat Sistem

- **Git**
- **PHP 8.3+** & **Composer** (teruji pada PHP 8.4.20)
- **Node.js 18+** & **npm** (teruji pada Node.js 22.17.0)
- Ekstensi PHP `pdo_sqlite` / `sqlite3` (atau PostgreSQL sesuai `.env`)

---

## Panduan Instalasi & Konfigurasi (Dari Nol)

### 1. Setup Backend (`backend/`)

```bash
cd backend
cp .env.example .env
composer install
php artisan key:generate
```

Lengkapi variabel environment penting di `backend/.env` (jangan pernah commit `.env`):

```ini
APP_URL=http://localhost:8001
DB_CONNECTION=sqlite

F1_SERVICE_URL=https://ppl-f-13948.containers.snapdeploy.app
F1_JWT_SECRET=<isi-secret-HS256-yang-sama-dengan-F1>
D1_SERVICE_URL=https://d1-project-intake.vercel.app/api/v1
E3_SERVICE_URL=https://e3.tubes.my.id/api/v1
E3_SERVICE_TOKEN=<token-service-untuk-E3-bila-perlu>
F2_SERVICE_URL=http://127.0.0.1:8080/api/v1
D1_ENFORCE_GUARD=true
```

Inisialisasi SQLite, jalankan migrasi, dan isi data demo PT Anaheim Nimbus Universal (**non-destruktif** — hindari `migrate:fresh`):

```bash
# Di Linux/macOS: touch database/database.sqlite
# Di PowerShell Windows: New-Item -ItemType File -Path database\database.sqlite -Force
php artisan migrate
php artisan db:seed
php artisan serve --host=127.0.0.1 --port=8001
```

### 2. Setup Frontend (`frontend/`)

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Pastikan `frontend/.env` menggunakan `VITE_API_BASE_URL=/api/v1` agar seluruh panggilan API diteruskan melalui Vite dev proxy ke E-4 Backend (`http://127.0.0.1:8001`).

Frontend berjalan di `http://localhost:5173`.

### Akun Login F-1 Lokal & Panduan Pengguna

- **Panduan Lengkap End-to-End:** Lihat [docs/USER_GUIDE_E4.md](docs/USER_GUIDE_E4.md).
- **Akun Seed F-1 Aktif (`Password123!`):**
  - `amaliyah.tl` (`TL` / `TECHNICAL_LEAD`) — Technical Lead
  - `dwi.saputra` (`EMPLOYEE` / `ASSIGNEE`) — Pelaksana
  - `maelani.tw` (`TW` / `ASSIGNEE`) — Technical Writer
  - `yuril.salsabila` (`COO`) — Chief Operating Officer
  - `super.admin` (`ADMIN`) — Super Admin

---

## Cara Menjalankan Pengujian

### Backend (PHPUnit)

```bash
cd backend
php artisan test
# atau pada Windows PowerShell:
php vendor/bin/phpunit
```

Cakupan test suite:
- `JwtAuthTest`: verifikasi HS256 lokal (`F1_JWT_SECRET`), cek `exp`/`nbf`, penolakan token palsu/kedaluwarsa (`401`), pemetaan role F-1 (`PM` &rarr; `PROJECT_MANAGER`, `TL` &rarr; `TECHNICAL_LEAD`, `EMPLOYEE`/`SPECIALIST` &rarr; `ASSIGNEE`), serta route `/auth/demo-tokens` tidak aktif (`404`).
- `D1GuardTest`: guard D-1 fail-closed (`503 UPSTREAM_UNAVAILABLE` bila D-1 mati, `201` bila `REGISTERED`, `422` bila status bukan `REGISTERED`).
- `TaskStatusMigrationTest`, `TaskReviewStagesTest`, `TaskValidationTest`: migrasi enum 4 status + rollback, sub-tahap `IN_REVIEW` per `taskType` (`CODE_REVIEW` &rarr; `QA_TESTING` vs `RESULT_REVIEW` &rarr; `ACCEPTANCE_REVIEW`), ceklis PM 3 sub-item, estimasi min `0.5` jam, dan tenggat H-1 kalender.
- `DownstreamContractTest` & `ProgressPerformanceTest`: kontrak JSON v1.5 `API-K04-01` (`deliverable-progress`) & `API-K04-02` (`projects/{projectId}/tasks`) dan benchmark query progres **p95 < 200ms**.
- `TaskDependencyTest`, `WeeklyRolloverAndChangeLogTest`, `E3PlanningReferencesTest`, `F2EmployeeClientTest`, `ExternalIntegrationTest`, `TaskReleaseWithE3ReadinessTest`.

### Frontend (Typecheck & Build)

```bash
cd frontend
npx tsc --noEmit
npm run build
```

---

## Cara Menjalankan Demo 5 Service

Dari direktori induk `D:\ERP` (PowerShell):

```powershell
.\run_demo_services.ps1
```

Script menjalankan migrasi non-destruktif (`php artisan migrate --force`) dan menyalakan 5 service secara berurutan dengan verifikasi port/HTTP:
1. **D-1** (`https://d1-project-intake.vercel.app/api/v1`)
2. **F-1 SnapDeploy** (`https://ppl-f-13948.containers.snapdeploy.app`)
3. **E-3** (`https://e3.tubes.my.id/api/v1`)
4. **E-4 Backend** (`http://127.0.0.1:8001/api/v1`)
5. **E-4 Frontend** (`http://localhost:5173`)

---

## Ringkasan Alur Bisnis & Endpoint Utama (v1.5)

1. **Auth & Identitas (F-1):** `POST /api/v1/auth/login`, `GET /api/v1/auth/me`, `GET /api/v1/identity/accounts/{accountId}`, `GET /api/v1/accounts/{accountId}/role`.
2. **Modul, Fitur & Baseline E-3:** `GET/POST /api/v1/modules`, `POST /api/v1/modules/{moduleId}/features`, `POST /api/v1/projects/{projectId}/modules/seed-from-baseline`, `GET /api/v1/projects/{projectId}/planning-references`.
3. **Tugas & Dual-Approval:** `GET/POST /api/v1/tasks`, `GET /api/v1/tasks/hierarchy`, `GET/POST /api/v1/tasks/{taskId}/approvals`, `PATCH /api/v1/tasks/{taskId}/assign` (terintegrasi F-2 `GET /api/v1/employees`).
4. **Kanban 4 Status & Review Sub-Stage:** `PATCH /api/v1/tasks/{id}/status` (`TODO`, `IN_PROGRESS`, `IN_REVIEW`, `DONE`), `POST /api/v1/tasks/{taskId}/reviews`, `PATCH /api/v1/tasks/{taskId}/pm-verify`, `PATCH /api/v1/tasks/{taskId}/tl-signoff`.
5. **Dependensi & Rollover:** `GET/POST/DELETE /api/v1/tasks/{taskId}/dependencies`, `POST /api/v1/projects/{projectId}/weekly-rollover`, `PATCH /api/v1/tasks/{taskId}/active-change` (wajib `mom_reference_id` D-3), `GET /api/v1/tasks/{taskId}/change-logs`.
6. **Kontrak Downstream:** `GET /api/v1/projects/{projectId}/deliverable-progress` (`API-K04-01`) dan `GET /api/v1/projects/{projectId}/tasks` (`API-K04-02`). Contoh payload berada di `docs/api/examples/`.
