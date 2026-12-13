# Laporan QA PR #14 (P-18, P-19, P-20) & Status Pra-Deploy PR #13 — Modul E-4

**QA Engineer:** Valdric (233040163)  
**Target PR:** [PR #14 — `fajri` → `main`](https://github.com/Danzyyyy/ERP-Tasklist-Agile/pull/14) (Commit HEAD: `69a9ae15c91638f69df19a6a8e453e9c4bc5f342`)  
**Cakupan Tugas:** `E4-T71`, `E4-T72`, `E4-T73`, `E4-T74` (Pasca Minggu 10 - QA PR) + Status Blocker `E4-T75` (PR #13 Linode)  
**Tanggal Eksekusi:** 13 Desember 2026 (23:30–23:55 WIB)  
**Lingkungan Pengujian:** Pengujian independen lokal 5 layanan terintegrasi (`F-1 :4010`, `D-1 :3000`, `E-3 :8000`, `E-4 Backend :8001` branch `fajri @ 69a9ae1`, `E-4 Frontend :5173`) + Chromium Playwright E2E.

---

## 1. Ringkasan Eksekutif & Keputusan QA

| Tugas | Judul | Status Pengujian | Ringkasan Hasil Aktual |
|---|---|---|---|
| **E4-T71** | Verifikasi independen PR #14 (`P-18`/`P-19`/`P-20`) | **LULUS** | `php artisan test` & `phpunit --testdox` di branch `fajri @ 69a9ae1`: **80 passed, 515 assertions, 0 failed** (`2.65s`). |
| **E4-T72** | Retest `TC-03`, `AU-01`, `AU-06` di PR #14 | **LULUS (1 catatan minor)** | `TC-03` 5/5 LULUS (`422 PM_VERIFICATION_REQUIRED`, 3/3 lolos); `AU-01` seluruh transisi s.d. `DONE` tercatat (catatan: nama aktor masih generik `"User"`); `AU-06` duplikat siklus sama ditolak `409 DUPLICATE_REVIEW`, siklus 2 pasca-rework lolos. |
| **E4-T73** | Uji `P-18` migrasi `projectId` + `P-19` `baseline_version` | **LULUS** | `P-18`: clean seed `0` legacy ID, migrasi memindahkan `PROJ-ERP-01` & `PRJ-001` ke UUID kanonis `01924b1e-7f32-7a81-9b12-45e8a1234567` dengan task tetap terhubung (`total=14`). `P-19`: seed v1 → re-seed v2 menyimpan & memperbarui `baseline_version` (`1→2`), 12 task lama utuh, item terhapus terlapor di `orphanedModules` (`taskCount=4`) tanpa terhapus otomatis. |
| **E4-T74** | Regression alur utama + cek UI pesan error `422`/`409` | **LULUS (dengan 2 bug pre-existing + catatan UI)** | Alur `TODO→IN_PROGRESS→IN_REVIEW→DONE`, jalur `CANCELLED` (MoM wajib), dual-approval `TL→PM`, dan tampilan pesan error `422` & `409` di UI **tampil jelas (tidak diam saja)**. Ditemukan 2 bug non-PR14 (`PM→TL` reverse approval saat `E3_SERVICE_TOKEN` kosong & counter `0 Tugas` di halaman Proyek) serta catatan UI minor. |
| **E4-T75** | Smoke test deploy PR #13 di Linode | **BLOCKED (Menunggu Merge & Deploy)** | Per 13 Des 2026 23:53 WIB: **PR #14 (`state=open, merged=False`)** dan **PR #13 (`state=open, merged=False`)** belum di-merge maupun di-deploy ke Linode. Tetap berstatus `TODO` hingga prasyarat selesai. |

**Rekomendasi QA untuk PR #14:** **APPROVE WITH NOTES (Layak Merge ke `main`)**  
Seluruh perbaikan inti yang dijanjikan pada PR #14 (`P-18`, `P-19`, `P-20`: `TC-03`, `AU-01`, `AU-06`, `AU-05`) telah diverifikasi secara independen dan berfungsi sesuai ekspektasi. Seluruh temuan pada bagian Bug Report bersifat non-blocking / pre-existing (di luar regresi PR #14) dan disarankan ditindaklanjuti pada PR terpisah setelah PR #14 merge dan PR #13 deploy ke Linode.

---

## 2. Detail Hasil Pengujian Per Tugas

### 2.1 E4-T71 — Verifikasi Independen `php artisan test` pada Branch `fajri` (`69a9ae1`)

- Branch diambil langsung dari remote (`origin/fajri`, commit `69a9ae1`, 3 commit di atas `main @ eab1a9f`: `73617e3`, `624b467`, `69a9ae1`; 13 file berubah, `+989/-92`).
- Pengujian dijalankan mandiri dengan PHP 8.3 (konfigurasi bersih, SQLite in-memory testing):
  - `php artisan test`: **80 passed (515 assertions)**, durasi `2.65s`.
  - `vendor/bin/phpunit --testdox`: **80 tests, 515 assertions**, 0 failures, 0 errors, 0 skipped.
- Mencakup suite baru PR #14:
  - `LegacyProjectIdMigrationTest` (3 test — migrasi `PROJ-ERP-01`/`PRJ-001` & clean seed)
  - `BaselineRevisionSeedingTest` (3 test — `baseline_version` v1→v2 & `orphanedModules`)
  - `AuditFixesTest` (7 test — `TC-03`, `AU-01`, `AU-06`, `AU-05`)
  - Serta seluruh 67 test existing lainnya (semua lulus tanpa regresi).
- Bukti mentah: `QA-T71-artisan-test-pr14.txt` dan `QA-T71-phpunit-testdox-pr14.txt`.

### 2.2 E4-T72 — Retest Live `TC-03`, `AU-01`, `AU-06` pada PR #14

Pengujian dijalankan terhadap backend E-4 live (`:8001`) dengan token JWT nyata dari F-1 (`:4010`) — akun `pm.uji` (`PM`), `amaliyah.tl` (`TL`), dan `dwi.saputra` (`STAFF`):

1. **`TC-03` (`PATCH /api/v1/tasks/{id}/pm-verify`) — LULUS 5/5:**
   - Body `{}` → **HTTP 422 `PM_VERIFICATION_REQUIRED`**, `is_pm_verified` tetap `false`.
   - Body `{"checklist": {}}` → **HTTP 422 `PM_VERIFICATION_REQUIRED`**.
   - Body `{"checklist": []}` → **HTTP 422 `PM_VERIFICATION_REQUIRED`**.
   - Body checklist 2/3 (`REVIEW_AND_TEST_PASSED: false`) → **HTTP 422 `PM_VERIFICATION_REQUIRED`** dengan pesan spesifik item yang belum terpenuhi.
   - Body checklist lengkap 3/3 (`true` semua) → **HTTP 200**, `is_pm_verified = true`.
2. **`AU-01` (`GET /api/v1/tasks/{id}/change-logs`) — LULUS dengan catatan minor:**
   - Transisi penuh `TSK-ANU-010` (`TODO → IN_PROGRESS → IN_REVIEW → DONE` via `tl-signoff`) menghasilkan **3 entri** lengkap di `change-logs`: `TODO->IN_PROGRESS`, `IN_PROGRESS->IN_REVIEW`, dan `IN_REVIEW->DONE`, masing-masing berisi `old_values`, `new_values`, `changed_by_id` (UUID akun F-1 valid), dan timestamp `created_at`.
   - **Verifikasi Nama Aktor (sesuai instruksi QA):** `changed_by_name` pada **3/3 entri masih tercatat generik `"User"`** (begitu juga `reviewer_name`, `pm_verified_by`, `tl_signed_by`). Penyebabnya: `VerifyJwtToken.php:144` mengambil `$payload['name'] ?? $payload['username'] ?? 'User'`, sedangkan JWT dari F-1 hanya menyertakan klaim `accountId` dan `roleCode`. Dicatat sebagai `BUG-PR14-01`.
   - *Observasi tambahan:* `pmVerify` tidak menulis baris `TaskChangeLog` tersendiri (hanya transisi status, `signOffTl`, `rework`, dan `activeChange` yang menulis ke `task_change_logs`).
3. **`AU-06` (`POST /api/v1/tasks/{id}/reviews`) — LULUS 2/2:**
   - Submit ke-1 `RESULT_REVIEW` (`PASSED`) pada `TSK-ANU-005` → **HTTP 200** (`review_cycle = 1`, id `01a27041-1916-7335-aa61-862db94a1bae`).
   - Submit duplikat ke-2 oleh pemeriksa sama di siklus 1 → **HTTP 409 `DUPLICATE_REVIEW`** mengembalikan `existingLog.id` yang sama; total baris `task_review_logs` tetap **1** (tidak menambah log baru).
   - Setelah `ACCEPTANCE_REVIEW = REJECTED` → status otomatis kembali ke `IN_PROGRESS` (`is_rework = true`) dan tercatat di `task_change_logs` (`rework`), lalu maju kembali ke `IN_REVIEW`: submit `RESULT_REVIEW` baru berhasil **HTTP 200 (`review_cycle = 2`)**, dan duplikat pada siklus 2 kembali ditolak **HTTP 409 `DUPLICATE_REVIEW`**.
- Bukti mentah: `QA-T72-retest-tc03-au01-au06-pr14.txt`.

### 2.3 E4-T73 — Uji Live `P-18` (Migrasi `projectId`) & `P-19` (`baseline_version` + `orphanedModules`)

1. **`P-18` — LULUS 2/2:**
   - **Clean Seed:** `php artisan migrate:fresh --seed` menghasilkan `0` modul ber-`project_id` `PROJ-ERP-01`/`PRJ-001` dan `3` modul langsung memakai UUID kanonis `01924b1e-7f32-7a81-9b12-45e8a1234567`.
   - **Simulasi Migrasi DB Lama:** Setelah rollback 3 migrasi PR #14, disisipkan 2 modul legacy (`MOD-LEG-01` → `PROJ-ERP-01`, `MOD-LEG-02` → `PRJ-001`) beserta 2 task terhubung (`TSK-LEG-001`, `TSK-LEG-002`). Setelah `php artisan migrate`, modul legacy menjadi `0`, kedua modul berpindah ke UUID kanonis `01924b1e-7f32-7a81-9b12-45e8a1234567`, kedua task tetap terhubung melalui `module_id` dan langsung muncul di `GET /api/v1/projects/01924b1e-7f32-7a81-9b12-45e8a1234567/tasks` (`HTTP 200`, `total = 14`).
2. **`P-19` — LULUS 2/2:**
   - **Seed Baseline v1 (E-3 live `:8000`):** `POST /projects/{id}/modules/seed-from-baseline` → **HTTP 201**, `baselineId = "301"`, `baselineVersion = 1`, `seededCount = 4`, `orphanedModules = []`. Seluruh 4 modul di DB menyimpan `baseline_version = 1`.
   - *Observasi kode modul pada DB pre-seeded:* Modul yang sudah dibuat oleh `DatabaseSeeder` (`MOD-E4-CORE`, `MOD-E4-API`, `MOD-E4-OPS`) mempertahankan kode lamanya karena `ModuleController.php:184` tidak menimpa kolom `code` saat memperbarui modul existing; hanya modul baru ke-4 mendapat `BL-301-444444`.
   - **Re-seed Baseline v2 (1 item di-rename, 1 item ber-4 task dihapus dari E-3):** `POST seed-from-baseline` → **HTTP 201**, `baselineVersion = 2`, `seededCount = 3`. Tiga modul tersisa terbarui menjadi `baseline_version = 2` (termasuk nama baru `[REVISI V2]`), item yang dihapus (`01924b1e-7f32-7b01-8c01-333333333333` / `MOD-E4-OPS`) terlapor di `orphanedModules` (`lastBaselineVersion = 1`, `taskCount = 4`), modul yatim **tidak dihapus** (`4` modul tetap di DB), dan seluruh **12 task lama tetap utuh**.
- Bukti mentah: `QA-T73-p18-p19-pr14.txt`.

### 2.4 E4-T74 — Regression Alur Utama & Verifikasi UI Pesan Error `422` / `409`

- **Regression API (`QA-T74-regression-api-pr14.txt`):**
  - Alur utama `TODO → IN_PROGRESS → IN_REVIEW → PM Verify 3/3 → TL Sign-off → DONE` berjalan mulus dan menaikkan progres proyek (`43.48% → 46.38%`, `completedTasks 3 → 4`).
  - Jalur `CANCELLED` via `PATCH /tasks/{id}/active-change`: ditolak **HTTP 422** bila tanpa `mom_reference_id`, berhasil **HTTP 200** dengan `mom_reference_id`, mencatat log `CANCELLED` + referensi MoM, serta mengeluarkan tugas dari denominator progres (`totalTasks 11 → 10`, `cancelledTasks 1 → 2`, progres `46.38% → 50.79%`).
  - Dual-Approval PM & TL: urutan **TL → PM** lolos (`0-approval: 422`, `TL-only: 422`, `TL+PM: 200`, lanjut `IN_PROGRESS: 200`). Namun urutan balik **PM → TL** gagal **HTTP 422 (`Token tidak ada atau tidak valid.`)** saat `E3_SERVICE_TOKEN` kosong (dicatat sebagai `BUG-PR14-03`).
  - Guard state machine & dependensi: `HARD_BLOCK = 422`, lompat `TODO → DONE = 422`, `TL sign-off` tanpa `PM verify = 422`, `WARNING = 409 DEPENDENCY_WARNING_CONFIRMATION_REQUIRED` dan lolos `200` setelah `confirm_warnings = true`.
- **Verifikasi UI Live Chromium Playwright (`QA-T74-ui-error-regression-pr14.txt`):**
  - **Pesan Error HTTP 422 di UI:**
    1. Submit form *Buat Tugas Baru* dengan kode duplikat `TSK-ANU-001` → backend membalas `HTTP 422` dan UI menampilkan **toast merah** (`"The task code has already been taken."`), **pesan error inline merah** tepat di bawah field `Kode Tugas`, serta banner peringatan form (bukan diam saja). Bukti: `qa_t74_ui_error_422_toast.png`.
    2. Klik *Mulai Pengerjaan* pada `TSK-ANU-011` (`HARD_BLOCK` oleh `TSK-ANU-004`) → backend `HTTP 422` menampilkan modal blocker merah **`Diblokir Dependensi Prasyarat (HARD_BLOCK)`** lengkap dengan daftar prasyarat. Bukti: `qa_t74_ui_error_422_hardblock.png`.
    3. Pada `PmChecklistSection` (`TSK-ANU-005`), tombol **`Validasi Kelayakan PM (3/3)`** otomatis terkunci (`disabled`) saat 0/3 maupun 2/3 item dicentang. Bukti: `qa_t74_ui_pm_checklist_guard.png`.
  - **Pesan Error HTTP 409 di UI:**
    1. Submit review duplikat (`RESULT_REVIEW`) pada `TSK-ANU-005` oleh pemeriksa yang sama di siklus 1 → backend membalas **`HTTP 409 DUPLICATE_REVIEW`** dan UI menampilkan **toast merah jelas**: `"Peninjauan RESULT_REVIEW pada siklus ke-1 oleh pemeriksa ini sudah tercatat."` (tidak diam saja). *Catatan teknis:* console mencatat 1 unhandled promise rejection karena `mutateAsync` pada `TaskDetailModal.tsx:270` tidak dibungkus `try/catch` (`BUG-PR14-05`). Bukti: `qa_t74_ui_error_409_duplicate_review.png`.
    2. Klik *Mulai Pengerjaan* pada `TSK-ANU-008` (`WARNING` oleh `TSK-ANU-007`) → backend `HTTP 409` menampilkan modal konfirmasi kuning **`Peringatan Dependensi Prasyarat (WARNING)`** dengan tombol *Tetap Lanjutkan*. Bukti: `qa_t74_ui_error_409_warning.png`.
  - **Kanban & Audit Trail & Halaman Proyek:**
    - Kanban menampilkan 4 modul hasil seed di dropdown filter (`BL-301-444444`, `MOD-E4-API`, `MOD-E4-CORE`, `MOD-E4-OPS`) dan 11 kartu aktif (`qa_t74_kanban_pr14.png`).
    - `AuditTrailTimeline` pada `TSK-ANU-010` (`DONE`) menampilkan 3 entri transisi lengkap s.d. `DONE`, namun menampilkan `Oleh: User` serta badge enum mentah `STATUS_TRANSITION` (`qa_t74_ui_audit_trail.png`).
    - Halaman Proyek tab *Modul & Deliverable* masih menampilkan `0 Tugas` pada keempat kartu modul (`qa_t74_projects_pr14.png`, dicatat sebagai `BUG-PR14-02`).

---

## 3. Tabel Test Case Lengkap (27 Skenario)

| ID | Grup | Skenario Pengujian | Expected | Actual | Status |
|---|---|---|---|---|---|
| `PR14-UNIT-01` | E4-T71 / Unit | Eksekusi mandiri `php artisan test` & `phpunit --testdox` di branch `fajri @ 69a9ae1` | Seluruh test suite lulus tanpa gagal/error | 80 tests, 515 assertions, 0 failed (`2.65s`) | **PASS** |
| `PR14-TC03-01` | E4-T72 / TC-03 | `PATCH /pm-verify` dengan body kosong `{}` | HTTP 422 `PM_VERIFICATION_REQUIRED`; `is_pm_verified=false` | HTTP 422 `PM_VERIFICATION_REQUIRED`; `is_pm_verified=false` | **PASS** |
| `PR14-TC03-02` | E4-T72 / TC-03 | `PATCH /pm-verify` dengan `{"checklist":{}}` | HTTP 422 `PM_VERIFICATION_REQUIRED` | HTTP 422 `PM_VERIFICATION_REQUIRED` | **PASS** |
| `PR14-TC03-03` | E4-T72 / TC-03 | `PATCH /pm-verify` dengan `{"checklist":[]}` | HTTP 422 `PM_VERIFICATION_REQUIRED` | HTTP 422 `PM_VERIFICATION_REQUIRED` | **PASS** |
| `PR14-TC03-04` | E4-T72 / TC-03 | `PATCH /pm-verify` checklist 2/3 (`REVIEW_AND_TEST_PASSED: false`) | HTTP 422 `PM_VERIFICATION_REQUIRED` menyebut item kurang | HTTP 422 `PM_VERIFICATION_REQUIRED` menyebut `REVIEW_AND_TEST_PASSED` | **PASS** |
| `PR14-TC03-05` | E4-T72 / TC-03 | `PATCH /pm-verify` checklist lengkap 3/3 (`true` semua) | HTTP 200; `is_pm_verified=true` | HTTP 200; `is_pm_verified=true` | **PASS** |
| `PR14-AU01-01` | E4-T72 / AU-01 | Semua transisi `TODO→IN_PROGRESS→IN_REVIEW→DONE` tercatat di `change-logs` | 3 entri transisi lengkap (status lama→baru, aktor ID, timestamp) | HTTP 200; 3 entri tercatat lengkap hingga `IN_REVIEW→DONE` | **PASS** |
| `PR14-AU01-02` | E4-T72 / AU-01 | Cek nama aktor di `change-logs` (tidak generik `"User"`) | Nama aktor menampilkan nama/username asli akun F-1 | 3/3 entri masih `changed_by_name="User"` (`BUG-PR14-01`) | **FAIL (Minor)** |
| `PR14-AU06-01` | E4-T72 / AU-06 | Submit review duplikat pada siklus yang sama | Submit #1 HTTP 200; Submit #2 HTTP 409 `DUPLICATE_REVIEW`, log tetap 1 | Submit #1 HTTP 200 (`cycle=1`); Submit #2 HTTP 409 `DUPLICATE_REVIEW`; total log=1 | **PASS** |
| `PR14-AU06-02` | E4-T72 / AU-06 | Setelah `REJECTED` + rework, submit review baru di siklus 2 | Rework `IN_PROGRESS` (`is_rework=true`); siklus 2 HTTP 200; duplikat siklus 2 HTTP 409 | Rework HTTP 200 (`is_rework=true`); siklus 2 HTTP 200 (`cycle=2`); duplikat siklus 2 HTTP 409 | **PASS** |
| `PR14-P18-01` | E4-T73 / P-18 | Clean `migrate:fresh --seed` tanpa legacy `project_id` | `COUNT(PROJ-ERP-01, PRJ-001) = 0` | `legacy=0`; 3 modul langsung memakai UUID kanonis | **PASS** |
| `PR14-P18-02` | E4-T73 / P-18 | Migrasi modul `PROJ-ERP-01` & `PRJ-001` ke UUID kanonis + relasi task | `legacy=0`; 2 modul pindah ke UUID kanonis; 2 task utuh di API proyek | `legacy=0`; 2 modul migrasi; 2 task utuh & tampil (`total=14`) | **PASS** |
| `PR14-P19-01` | E4-T73 / P-19 | Seed baseline v1 menyimpan `baseline_version=1` | HTTP 201; `baselineVersion=1` di API & DB (4 modul); `orphaned=[]` | HTTP 201; `baselineVersion=1` pada 4/4 modul; `orphaned=0` | **PASS** |
| `PR14-P19-02` | E4-T73 / P-19 | Re-seed v1 → v2: update `baseline_version`, jaga task lama, lapor `orphanedModules` | HTTP 201; 3 modul→v2; 1 item hapus di `orphanedModules` tanpa hapus modul/task | HTTP 201; 3 modul v2; `MOD-E4-OPS` di `orphanedModules` (`lastBaselineVersion=1, taskCount=4`); 12 task utuh | **PASS** |
| `PR14-REG-01` | E4-T74 / API | Regression alur utama `TODO→IN_PROGRESS→IN_REVIEW→DONE` + progres | 4 langkah HTTP 200; status `DONE`; progres naik | 4 langkah HTTP 200; `DONE`; `completedTasks 3→4`; progres `43.48%→46.38%` | **PASS** |
| `PR14-REG-02` | E4-T74 / API | Regression jalur `CANCELLED` via `/active-change` + MoM | Tanpa MoM 422; dengan MoM 200 `CANCELLED`, log tercatat, denominator turun | Tanpa MoM 422; dengan MoM 200 `CANCELLED`, log MoM ada, `totalTasks 11→10`, progres `46.38%→50.79%` | **PASS** |
| `PR14-REG-03A` | E4-T74 / API | Dual-Approval PM & TL urutan **TL → PM** | 0-approval 422; TL-only 422; TL+PM 200 → `IN_PROGRESS` 200 | 0-approval 422; TL-only 422; TL+PM 200 → `IN_PROGRESS` 200 | **PASS** |
| `PR14-REG-03B` | E4-T74 / API | Dual-Approval PM & TL urutan balik **PM → TL** (tanpa `E3_SERVICE_TOKEN`) | Kedua approval HTTP 200 & tugas rilis | PM HTTP 200, namun TL approve kedua gagal **HTTP 422** (`Token tidak ada atau tidak valid.`) (`BUG-PR14-03`) | **FAIL (Medium)** |
| `PR14-REG-04` | E4-T74 / API | Guard state machine & dependensi (`422` & `409`) | `HARD_BLOCK=422`; skip `TODO→DONE=422`; TL signoff tanpa PM=422; `WARNING=409→confirm 200` | `HARD_BLOCK=422`; skip=422; TL signoff tanpa PM=422; `WARNING=409→confirm 200` | **PASS** |
| `PR14-UI-01` | E4-T74 / UI | Kanban modul hasil seed di browser | 4 modul tampil di dropdown & kartu terbaca jelas | 4 modul tampil (`BL-301-444444`, `MOD-E4-*`), 11 kartu aktif (ellipsis tanpa `title` di kartu) | **PASS** |
| `PR14-UI-02` | E4-T74 / UI | `AuditTrailTimeline` pada `TSK-ANU-010` (`DONE`) di modal detail | 3 entri transisi tampil jelas dengan nama aktor | 3 entri tampil s.d. `DONE`, namun `Oleh: User` & badge raw `STATUS_TRANSITION` (`BUG-PR14-01`/`05`) | **PASS (catatan)** |
| `PR14-UI-03A` | E4-T74 / UI | Pesan error `HTTP 422` di UI (form Buat Tugas kode duplikat) | Toast & pesan inline 422 tampil jelas (tidak diam) | HTTP 422 menampilkan toast merah & error inline merah `"The task code has already been taken."` | **PASS** |
| `PR14-UI-03B` | E4-T74 / UI | Guard ceklis PM pada `PmChecklistSection` | Tombol Validasi PM (3/3) disabled saat 0/3 & 2/3 | Disabled `true` pada 0/3 dan 2/3 item | **PASS** |
| `PR14-UI-04` | E4-T74 / UI | Pesan error `HTTP 409 DUPLICATE_REVIEW` di UI (concurrent submit) | Toast error 409 tampil jelas (tidak diam) tanpa console error | Toast merah tampil jelas (`"Peninjauan RESULT_REVIEW pada siklus ke-1 oleh pemeriksa ini sudah tercatat."`); 1 unhandled rejection di console (`BUG-PR14-05`) | **PASS (catatan)** |
| `PR14-UI-05A` | E4-T74 / UI | Pesan error `HTTP 422 HARD_BLOCK` di UI (`TSK-ANU-011`) | Modal blocker merah `DependencyGuardModal` tampil jelas | `PATCH /status` 422 menampilkan modal merah `HARD_BLOCK` menyebut `TSK-ANU-004` | **PASS** |
| `PR14-UI-05B` | E4-T74 / UI | Pesan error `HTTP 409 WARNING` di UI (`TSK-ANU-008`) | Modal konfirmasi kuning `DependencyGuardModal` tampil jelas | `PATCH /status` 409 menampilkan modal kuning `WARNING` menyebut `TSK-ANU-007` | **PASS** |
| `PR14-UI-06` | E4-T74 / UI | Counter tugas per modul di Halaman Proyek (`Modul & Deliverable`) | Modul dengan tugas menampilkan jumlah aktual (>0) | Keempat modul tampil **`0 Tugas`** (`BUG-PR14-02`) | **FAIL (Low-Med)** |

---

## 4. Bug Report Terstruktur

### BUG-PR14-01 — Nama Aktor Audit Trail & Sign-Off Masih Tercatat Generik `"User"`
- **Severity:** Medium (Non-blocking merge PR #14; keterbatasan integrasi hulu F-1)
- **Terkait Test Case:** `PR14-AU01-02`, `PR14-UI-02`
- **Langkah Reproduksi:**
  1. Login menggunakan akun nyata F-1 (`pm.uji` atau `amaliyah.tl`) ke backend E-4.
  2. Transisikan tugas (`TSK-ANU-010`) dari `TODO → IN_PROGRESS → IN_REVIEW`, lakukan `pm-verify`, dan `tl-signoff` hingga `DONE`.
  3. Panggil `GET /api/v1/tasks/{id}/change-logs` atau buka `TaskDetailModal` di UI.
- **Expected:** `changed_by_name`, `pm_verified_by`, `tl_signed_by`, dan `reviewer_name` menampilkan nama/username asli aktor (mis. `"PM Uji"` / `"Amaliyah TL"`).
- **Actual:** Seluruh entri menampilkan **`"User"`** (di UI tertulis `Verifikasi PM: User`, `Sign-Off Akhir TL: User`, `Oleh: User`), meskipun `changed_by_id` sudah menyimpan UUID akun F-1 yang benar.
- **Akar Masalah & Saran:** JWT dari F-1 hanya berisi `accountId` dan `roleCode`, sehingga `VerifyJwtToken.php:144` jatuh ke fallback `'User'`. Disarankan melakukan lookup/cache identitas ke F-1 (`GET /identity/accounts/{accountId}`) atau menyertakan `name`/`username` di klaim JWT F-1 (atau minimal fallback berdasarkan label peran seperti `"Project Manager"` / `"Technical Lead"`).

### BUG-PR14-02 — Counter Jumlah Tugas di Halaman Proyek (`Modul & Deliverable`) Selalu `0 Tugas`
- **Severity:** Low–Medium (Pre-existing, bukan regresi PR #14)
- **Terkait Test Case:** `PR14-UI-06`
- **Langkah Reproduksi:**
  1. Login sebagai `pm.uji`, buka menu **Proyek** → tab **Modul & Deliverable**.
  2. Amati angka jumlah tugas di kanan atas keempat kartu modul (`MOD-E4-CORE`, `MOD-E4-API`, `MOD-E4-OPS`, `BL-301-444444`).
- **Expected:** Modul yang memiliki tugas menampilkan jumlah aktual (mis. `4 Tugas`, `4 Tugas`, `4 Tugas`, `0 Tugas`).
- **Actual:** Seluruh 4 modul menampilkan **`0 Tugas`** (`qa_t74_projects_pr14.png`).
- **Akar Masalah & Saran:** `ModuleController::index()` (`ModuleController.php:26`) hanya memanggil `Module::with('features')` tanpa `withCount('tasks')` (atau relasi `tasks`), sehingga `ProjectsPage.tsx:392` menghitung panjang array kosong. Tambahkan `withCount('tasks')` di backend dan gunakan `tasks_count` di frontend.

### BUG-PR14-03 — Dual-Approval Urutan Balik (`PM → TL`) Gagal HTTP 422 Saat `E3_SERVICE_TOKEN` Tidak Diset
- **Severity:** Medium (Pre-existing di `ExternalIntegrationService`, bukan regresi PR #14)
- **Terkait Test Case:** `PR14-REG-03B`
- **Langkah Reproduksi:**
  1. Pastikan `E3_SERVICE_TOKEN` kosong di `.env` E-4 (konfigurasi default).
  2. Buat tugas baru (`POST /api/v1/tasks`) pada proyek kanonis.
  3. Approve pertama oleh **PM** (`POST /tasks/{id}/approvals` dengan token `pm.uji`) → HTTP 200.
  4. Approve kedua oleh **TL** (`POST /tasks/{id}/approvals` dengan token `amaliyah.tl`).
- **Expected:** HTTP 200 dan tugas ter-rilis (`RELEASED`), mengingat endpoint live E-3 `GET /execution-readiness` sendiri menerima token `TL` dengan HTTP 200.
- **Actual:** Backend membalas **HTTP 422**: `{"message":"Token tidak ada atau tidak valid.","errors":{"execution_readiness":["Token tidak ada atau tidak valid."]}}`.
- **Akar Masalah & Saran:** `ExternalIntegrationService::resolveE3Token()` (`ExternalIntegrationService.php:70-74`) tidak memasukkan role `TL` dalam `E3_ALLOWED_ROLES` dan membuang token caller menjadi `config('services.e3.token')` (kosong), sehingga panggilan ke E-3 dikirim tanpa header Bearer token. Solusi: tambahkan `'TL'`/`'TECHNICAL_LEAD'` ke `E3_ALLOWED_ROLES` atau pastikan `E3_SERVICE_TOKEN` terisi di server produksi/staging.

### BUG-PR14-04 — Label Badge Raw Enum di `AuditTrailTimeline` & Nama Modul Kartu Kanban Terpotong Tanpa Tooltip
- **Severity:** Low (UI Polish)
- **Terkait Test Case:** `PR14-UI-01`, `PR14-UI-02`
- **Langkah Reproduksi:**
  1. Buka Kanban Board (`qa_t74_kanban_pr14.png`) dan arahkan kursor ke baris nama modul pada kartu (11 kartu terpotong `...` dengan `scrollW=379px > clientW=220px`, `hasTitle=false`).
  2. Buka detail `TSK-ANU-010` (`qa_t74_ui_audit_trail.png`) dan periksa badge entri Audit Trail.
- **Expected:** Nama modul panjang memiliki atribut `title` tooltip; badge Audit Trail menampilkan label ramah pengguna (mis. *Transisi Status*, *Sign-Off TL*, *Rework*).
- **Actual:** Kartu Kanban tidak memiliki `title` tooltip; `AuditTrailTimeline.tsx` belum memetakan `STATUS_TRANSITION`, `TL_SIGNOFF`, dan `REWORK` pada `ACTION_META` sehingga tampil sebagai raw enum `STATUS_TRANSITION`.

### BUG-PR14-05 — Unhandled Promise Rejection di Console Browser Saat Review Membalas HTTP 409
- **Severity:** Low (Teknis Frontend — UI toast sendiri tetap tampil dengan benar)
- **Terkait Test Case:** `PR14-UI-04`
- **Langkah Reproduksi:**
  1. Buka `TaskDetailModal` pada tugas `IN_REVIEW` (`TSK-ANU-005`) sebagai `pm.uji`.
  2. Submit review `RESULT_REVIEW` melalui tab/request lain dengan akun yang sama, lalu klik tombol **Lolos RESULT_REVIEW** di modal yang masih terbuka.
- **Expected:** Toast merah HTTP 409 tampil jelas tanpa unhandled rejection di console.
- **Actual:** Toast merah tampil jelas (`"Peninjauan RESULT_REVIEW pada siklus ke-1 oleh pemeriksa ini sudah tercatat."`), namun `TaskDetailModal.tsx:270` (dan `useReviewForm.ts:84`) memanggil `await submitReviewMutation.mutateAsync(...)` tanpa `try/catch`, sehingga memunculkan `unhandledrejection` di console. Solusi: gunakan `.mutate(...)` atau bungkus `mutateAsync` dalam `try/catch`.

---

## 5. Status E4-T75 — Smoke Test Deploy PR #13 di Linode

Berdasarkan pemeriksaan langsung GitHub API pada **13 Desember 2026, 23:53 WIB**:
- **PR #14** (`fajri → main`, SHA `69a9ae1`): `state = open`, `merged = False`.
- **PR #13** (`Danzyyyy-patch-1 → main`, SHA `dc21379`, `.github/workflows/deploy.yml` native deploy ke Linode `erp-anaheim`): `state = open`, `merged = False`.

Sesuai definisi tugas `E4-T75` (*"Dikerjakan setelah PR #14 merge dan PR #13 deploy ke Linode selesai"*), **E4-T75 belum dapat dieksekusi** dan dipertahankan pada status **`TODO`** sampai PR #14 selesai di-merge dan PR #13 selesai di-deploy ke server Linode. Setelah deploy aktif, QA akan langsung menjalankan smoke test (`frontend live`, `API 401 tanpa login`, retest `TC-03`/`AU-01`/`AU-06` di server, dan mencatat *known limitation* upstream F-1).

---

## 6. Lampiran Bukti Pengujian (`bukti-qa-pr14`)

1. `QA-T71-artisan-test-pr14.txt` — Log lengkap `php artisan test` (80 passed, 515 assertions)
2. `QA-T71-phpunit-testdox-pr14.txt` — Output detail per-kasus `vendor/bin/phpunit --testdox`
3. `QA-T72-retest-tc03-au01-au06-pr14.txt` — Log retest live `TC-03`, `AU-01`, `AU-06`
4. `QA-T73-p18-p19-pr14.txt` — Log uji live migrasi `P-18` & re-seed `P-19` (`baseline_version` + `orphanedModules`)
5. `QA-T74-regression-api-pr14.txt` — Log regression API alur utama, `CANCELLED`, dual-approval, dan guard `422`/`409`
6. `QA-T74-ui-error-regression-pr14.txt` — Log Playwright E2E UI & verifikasi error `422`/`409`
7. `qa_t74_kanban_pr14.png` — Screenshot Kanban modul hasil seed pada PR #14
8. `qa_t74_projects_pr14.png` — Screenshot Halaman Proyek tab Modul & Deliverable (`BUG-PR14-02`: `0 Tugas`)
9. `qa_t74_ui_audit_trail.png` — Screenshot `AuditTrailTimeline` pada `TSK-ANU-010` (`DONE`, 3 entri, `Oleh: User`)
10. `qa_t74_ui_error_422_toast.png` — Screenshot pesan error `HTTP 422` tampil jelas (toast + inline field)
11. `qa_t74_ui_pm_checklist_guard.png` — Screenshot guard ceklis PM (tombol disabled saat 2/3 dicentang)
12. `qa_t74_ui_error_409_duplicate_review.png` — Screenshot pesan error `HTTP 409 DUPLICATE_REVIEW` tampil jelas di toast UI
13. `qa_t74_ui_error_422_hardblock.png` — Screenshot modal blocker `HTTP 422 HARD_BLOCK` di UI
14. `qa_t74_ui_error_409_warning.png` — Screenshot modal konfirmasi `HTTP 409 WARNING` di UI
