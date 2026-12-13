## QA Review PR #14 (`fajri` @ `69a9ae1`) — E4-T71 s.d. E4-T74

**Keputusan QA:** **APPROVE WITH NOTES** (layak merge ke `main`; temuan di bawah bersifat pre-existing / minor non-blocking untuk tindak lanjut PR berikutnya).

### 1. Verifikasi Independen Test Suite (E4-T71)
Checkout lokal branch `fajri` (`69a9ae1`) dan eksekusi mandiri `php artisan test` + `vendor/bin/phpunit --testdox`:
- **Hasil aktual:** **80 tests passed, 515 assertions, 0 failures** (`2.65s`).
- Seluruh suite baru (`LegacyProjectIdMigrationTest`, `BaselineRevisionSeedingTest`, `AuditFixesTest`) dan 67 test existing lulus tanpa regresi.

### 2. Retest Live `TC-03`, `AU-01`, `AU-06` (E4-T72)
Diuji live terhadap 5 layanan lokal (`F-1`, `D-1`, `E-3`, `E-4 Backend PR #14`, `E-4 Frontend`):
- **`TC-03` (`pmVerify`) — PASS (5/5):** `{}` / `{"checklist":{}}` / `{"checklist":[]}` / checklist 2/3 seluruhnya ditolak **HTTP 422 `PM_VERIFICATION_REQUIRED`** (`is_pm_verified` tetap `false`); checklist lengkap 3/3 lolos **HTTP 200** (`is_pm_verified=true`).
- **`AU-01` (`change-logs`) — PASS dengan catatan minor:** Transisi `TODO -> IN_PROGRESS -> IN_REVIEW -> DONE` (via `tl-signoff`) tercatat lengkap (3 entri: status lama→baru, `changed_by_id` UUID F-1, timestamp). **Catatan:** `changed_by_name` masih tercatat generik `"User"` pada 3/3 entri karena JWT F-1 hanya menyertakan `accountId` & `roleCode` sehingga `VerifyJwtToken.php:144` jatuh ke fallback `'User'`.
- **`AU-06` (`DUPLICATE_REVIEW`) — PASS (2/2):** Submit duplikat oleh pemeriksa yang sama di siklus 1 ditolak **HTTP 409 `DUPLICATE_REVIEW`** tanpa menambah baris log (`total=1`, mengembalikan `existingLog.id`). Setelah `REJECTED` → rework `IN_PROGRESS` (`is_rework=true`) → `IN_REVIEW`, submit baru di siklus 2 lolos **HTTP 200 (`review_cycle=2`)**, dan duplikat di siklus 2 kembali ditolak **HTTP 409**.

### 3. Uji Live `P-18` & `P-19` (E4-T73)
- **`P-18` (Migrasi `projectId`) — PASS (2/2):** Clean `migrate:fresh --seed` menghasilkan **0** modul legacy (`PROJ-ERP-01`/`PRJ-001`). Simulasi rollback + injeksi 2 modul legacy (`PROJ-ERP-01` & `PRJ-001`) dengan 2 task terhubung lalu `php artisan migrate` memindahkan keduanya ke UUID kanonis `01924b1e-7f32-7a81-9b12-45e8a1234567` dengan relasi task tetap utuh (`GET /projects/.../tasks` mengembalikan `total=14`).
- **`P-19` (`baseline_version` & `orphanedModules`) — PASS (2/2):** Seed E-3 v1 menyimpan `baseline_version=1` pada 4/4 modul (`seededCount=4`, `orphanedModules=[]`). Re-seed setelah E-3 berpindah ke v2 (1 item rename, 1 item ber-4 task dihapus) memperbarui 3 modul tersisa menjadi `baseline_version=2`, melaporkan modul terhapus (`MOD-E4-OPS`) di `orphanedModules` (`lastBaselineVersion=1`, `taskCount=4`), tidak menghapus modul yatim, dan mempertahankan seluruh 12 task lama.

### 4. Regression Alur Utama & Cek Pesan Error `422`/`409` di UI (E4-T74)
- **API Regression:** Alur penuh `TODO → IN_PROGRESS → IN_REVIEW → DONE` (+ progres `43.48%→46.38%`), jalur `CANCELLED` wajib MoM (+ eksklusi denominator `11→10`), dual-approval `TL→PM`, dan guard `HARD_BLOCK (422)` / `WARNING (409)` seluruhnya **PASS**.
- **UI Pesan Error `422` & `409` (Playwright live):**
  - `HTTP 422` tampil jelas di UI (toast merah + inline error form pada duplikat `task_code`; modal merah `DependencyGuardModal` pada `HARD_BLOCK`; tombol ceklis PM disabled sebelum 3/3 dicentang).
  - `HTTP 409 DUPLICATE_REVIEW` tampil jelas di toast merah UI (`"Peninjauan RESULT_REVIEW pada siklus ke-1 oleh pemeriksa ini sudah tercatat."`), tidak diam saja; `HTTP 409 WARNING` tampil jelas di modal konfirmasi kuning.

### 5. Temuan / Bug Non-Blocking (Untuk Tindak Lanjut Setelah Merge)
1. **[Medium] Aktor audit trail masih `"User"` (`VerifyJwtToken.php:144`):** Karena JWT F-1 tidak memuat `name`/`username`, tampilan UI menunjukkan `Oleh: User` / `Verifikasi PM: User` / `Sign-Off Akhir TL: User`.
2. **[Medium — Pre-existing] Urutan balik Dual-Approval `PM → TL` gagal HTTP 422 saat `E3_SERVICE_TOKEN` kosong:** `ExternalIntegrationService::resolveE3Token()` membuang token `TL` dan fallback ke `E3_SERVICE_TOKEN` kosong sehingga E-3 membalas 401 (padahal E-3 live menerima token `TL` dengan HTTP 200). Urutan `TL → PM` bekerja normal.
3. **[Low-Med — Pre-existing] Halaman Proyek (`Modul & Deliverable`) menampilkan `0 Tugas` pada seluruh kartu modul:** `ModuleController::index()` belum memuat `withCount('tasks')`.
4. **[Low — UI Polish]** (a) `AuditTrailTimeline.tsx` belum memetakan `STATUS_TRANSITION`/`TL_SIGNOFF`/`REWORK` pada `ACTION_META`; (b) `TaskDetailModal.tsx:270` & `useReviewForm.ts:84` memanggil `mutateAsync()` tanpa `try/catch` sehingga muncul 1 unhandled rejection di console saat 409 (meski toast tampil normal); (c) nama modul panjang di kartu Kanban terpotong ellipsis tanpa atribut `title`.

*Catatan E4-T75:* Smoke test Linode (`PR #13`) siap dijalankan segera setelah PR #14 di-merge dan PR #13 selesai deploy.  
**Bukti & Laporan Lengkap QA (27 test case, log mentah, 8 screenshot):**
- Laporan Google Docs: https://docs.google.com/document/d/1ygIYgDuLvBCjCXex4OC22djQDxbDebhG4MqrvxMGlvA/edit
- Folder Bukti Google Drive (`QA_PR14_Valdric`): https://drive.google.com/drive/folders/1JubzHgyEWkDnVMpSX6VZs8LMVxvZ5hyg
