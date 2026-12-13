# Laporan QA Minggu 10 — Integrasi Domain (E4-T68, E4-T69, E4-T70)

**Proyek:** ERP PT Anaheim Nimbus Universal — Modul E-4 (Tasklist & Eksekusi Agile)  
**Peran & Pelaksana QA:** Valdric (UI/UX & QA, NIM 233040163)  
**Fase:** Minggu 10 — Integrasi Domain (`Daftar_Tugas_Role`: E4-T68, E4-T69, E4-T70)  
**Tanggal Eksekusi Independen:** 13 Desember 2026 (21.47–21.51 WIB)  
**Draf Acuan yang Direview:** `Minggu10_Integrasi_Domain_E4.docx` beserta paket bukti eksisting `B-01` s.d. `B-14`  

---

## 1. Ringkasan Eksekutif & Lingkungan Pengujian Lokal

Pengujian independen QA Minggu 10 dijalankan secara penuh pada stack lokal 5 layanan nyata untuk memverifikasi tiga tugas QA Valdric pada `Daftar_Tugas_Role`: **(1) E4-T68** penulisan dan eksekusi test case uji ulang `TC-03`, `AU-01`, dan `AU-06`, **(2) E4-T69** verifikasi modul hasil seed baseline E-3 (`BL-301-111111` s.d. `BL-301-444444`) pada tampilan Kanban dan pencocokan 1-to-1 terhadap `planning-references` E-3, serta **(3) E4-T70** audit tampilan UI modul hasil seed di Kanban/Proyek/Tasklist dan review draf laporan Minggu 10 bagian QA. Seluruh pengujian memakai akun uji fiktif F-1 (`pm.uji`, `amaliyah.tl`, `dwi.saputra`) tanpa menampilkan atau menyimpan token JWT pada log maupun tangkapan layar.

| Komponen Layanan | Repositori & Commit SHA | Alamat Lokal | Mode Layanan |
| :--- | :--- | :--- | :--- |
| Modul E-4 Backend (Laravel 13, PHP 8.4.15) | `Danzyyyy/ERP-Tasklist-Agile` (`main` @ `eab1a9f`) | `http://127.0.0.1:8001/api/v1` | API nyata lokal (SQLite) |
| Modul E-4 Frontend (React 19 + Vite 8) | `Danzyyyy/ERP-Tasklist-Agile` (`main` @ `eab1a9f`) | `http://127.0.0.1:5173` | UI nyata lokal (proxy `/api`) |
| Modul F-1 Identitas & Hak Akses | `Izra29/PPL_F1` (`main` @ `4b7c6eb`) | `http://127.0.0.1:4010` | Server demo nyata F-1 (HS256) |
| Modul D-1 Project Intake | `iamhaekal23/d1-project-intake` (`main` @ `acd7ce8`) | `http://127.0.0.1:3000/api/v1` | API nyata lokal (Prisma SQLite lokal) |
| Modul E-3 Baseline & Perencanaan (v0.5.2) | `alfimiftanur/PPL_E-3` (`dev` @ `09b0c9f`) | `http://127.0.0.1:8000/api/v1` | API nyata lokal (SQLite; diuji UUID v7 & baseline `301`) |
| Modul F-2 Master SDM | Belum tersedia di stack lokal | `http://127.0.0.1:8080/api/v1` | Tidak tersedia (`GET /employees` fail-closed `503`) |

Sebagai baseline regresi otomatis pada `main @ eab1a9f`, seluruh suite PHPUnit dijalankan secara independen dan menghasilkan **73 passed (424 assertions)** dalam 8,54 detik (`QA-T68-phpunit-main-eab1a9f.txt`), identik dengan baseline Minggu 9.

---

## 2. E4-T68 — Test Case & Hasil Uji Ulang TC-03, AU-01, AU-06

Tujuh kasus uji terstruktur ditulis dalam skrip `qa_retest_m10.py` dan dijalankan langsung terhadap stack lokal (`main @ eab1a9f`) untuk memverifikasi ulang tiga temuan terbuka Minggu 9 sesuai SRS v1.6 (`SR-08-01`, `DEC-06`, `DEC-20`, `R-04`). Hasil pengujian mengonfirmasi 100% bahwa pada commit baseline `main @ eab1a9f`, ketiga bug (`CARRY-TC03`, `CARRY-AU01`, `CARRY-AU06`) masih gagal dan belum tertutup hingga perbaikan P-20 di-merge.

| ID Kasus | Grup | Skenario & Input Uji | Hasil Diharapkan (SRS v1.6) | Hasil Aktual (`main @ eab1a9f`) | Status | Bukti |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **RET-TC03-01** | TC-03 (Negatif) | `PATCH /tasks/{TSK-ANU-004}/pm-verify` dengan body kosong `{}` memakai JWT `pm.uji` (`IN_REVIEW`, `is_pm_verified=false`) | Ditolak `HTTP 422` `code=PM_VERIFICATION_REQUIRED`; `is_pm_verified` tetap `false` | **HTTP 200**; `is_pm_verified` berubah menjadi `true` dengan 3/3 ceklis otomatis tercentang | **GAGAL** | `QA-T68-uji-ulang-tc03-au01-au06-valdric.txt` |
| **RET-TC03-02** | TC-03 (Batas) | `PATCH /tasks/{TSK-ANU-005}/pm-verify` dengan 2/3 ceklis `true` dan `REVIEW_AND_TEST_PASSED=false` | Ditolak `HTTP 422`; `is_pm_verified` tetap `false` | **HTTP 422** (`Semua 3 sub-item ceklis PM wajib dicentang...`); `is_pm_verified=false` | **LULUS** | `QA-T68-uji-ulang-tc03-au01-au06-valdric.txt` |
| **RET-TC03-03** | TC-03 (Positif) | `PATCH /tasks/{TSK-ANU-005}/pm-verify` dengan 3/3 ceklis lengkap `true` | `HTTP 200`; `is_pm_verified` berubah `true` | **HTTP 200**; `is_pm_verified=true` | **LULUS** | `QA-T68-uji-ulang-tc03-au01-au06-valdric.txt` |
| **RET-AU01-01** | AU-01 (Transisi Baru) | `PATCH /tasks/{TSK-ANU-004}/tl-signoff` oleh `amaliyah.tl` (`IN_REVIEW -> DONE`), lalu `GET /tasks/{id}/change-logs` | `tl-signoff` `HTTP 200` (`DONE`) dan `change-logs` memuat minimal 1 entri audit (aktor, status lama→baru, timestamp) | `tl-signoff` **HTTP 200** (`status=DONE`), tetapi `GET /change-logs` mengembalikan **0 entri (`[]`)** | **GAGAL** | `QA-T68-uji-ulang-tc03-au01-au06-valdric.txt` |
| **RET-AU01-02** | AU-01 (Seed Lama) | `GET /tasks/{id}/change-logs` untuk 3 task `DONE` seed (`TSK-ANU-001`, `002`, `003`) | Task `DONE` memiliki jejak transisi di `change-logs` | **3 dari 3 task `DONE` memiliki 0 entri** change-log | **GAGAL** | `QA-T68-uji-ulang-tc03-au01-au06-valdric.txt` |
| **RET-AU06-01** | AU-06 (Duplikat) | `POST /tasks/{TSK-ANU-005}/reviews` 2x berturut-turut dengan payload identik (`RESULT_REVIEW`, `PASSED`) oleh `amaliyah.tl` | Submit #1 `HTTP 200` (1 log); Submit #2 ditolak `HTTP 409 DUPLICATE_REVIEW`; total log tetap 1 | Submit #1 **HTTP 200** (`01a26fdf-ab6b-...`); Submit #2 **HTTP 200** (`01a26fdf-ac2d-...`); total log menjadi **2 duplikat** | **GAGAL** | `QA-T68-uji-ulang-tc03-au01-au06-valdric.txt` |
| **RET-AU06-02** | AU-06 (Rework) | `POST /reviews` (`ACCEPTANCE_REVIEW`, `REJECTED` + catatan) -> transisi balik `IN_REVIEW` -> submit ulang `RESULT_REVIEW` `PASSED` | `REJECTED` mengembalikan ke `IN_PROGRESS` + `is_rework=true` + reset `is_pm_verified`; review baru pasca rework `HTTP 200` | `REJECTED` **HTTP 200** (`IN_PROGRESS`, `is_rework=true`, `is_pm_verified=false`); review ulang **HTTP 200** | **LULUS** | `QA-T68-uji-ulang-tc03-au01-au06-valdric.txt` |

**Analisis Akar Penyebab & Catatan Tambahan E4-T68:**

- **Total Eksekusi `main @ eab1a9f`:** 7 kasus uji — **3 Lulus** (`RET-TC03-02`, `RET-TC03-03`, `RET-AU06-02`) dan **4 Gagal** (`RET-TC03-01`, `RET-AU01-01`, `RET-AU01-02`, `RET-AU06-01`). Hasil ini konsisten penuh dengan `B-11` (`RET-01`, 10 Des 2026 00.39 WIB).
- **Akar penyebab terkonfirmasi pada kode `main @ eab1a9f`:** `TaskStateMachineService::verifyPm()` hanya memvalidasi bila `$checklistItems !== null`, `signOffTl()`/`transitionStatus()` belum memanggil penulisan `TaskChangeLog`, dan `processReview()` langsung memanggil `TaskReviewLog::create()` tanpa unique constraint `(task_id, review_cycle, review_type, reviewer_id)`.
- **Temuan kualitas audit tambahan:** Pada `task_review_logs` (`RET-AU06-01`), field `reviewer_name` tercatat generik **`"User"`** (bukan `Amaliyah (TL)`) karena payload JWT F-1 hanya mengirim `accountId` dan `roleCode` tanpa klaim `name`. Hal yang sama juga teramati pada bukti `B-13` (`RET-02b`) untuk `changed_by_name: "User"`.
- **Keterkaitan pasca P-20:** Perbaikan P-20 (commit lokal `83a1f9f` yang diverifikasi pada `B-12`–`B-14`, dan selanjutnya diajukan dalam PR #14 branch `fajri`) akan diverifikasi ulang secara terpisah pada tugas fase Pasca Minggu 10 (`E4-T71` s.d. `E4-T74`).

---

## 3. E4-T69 — Verifikasi Modul Hasil Seed Baseline E-3 di Kanban

Verifikasi dilakukan melalui dua lapisan: **(1) pencocokan API 1-to-1** antara `GET /api/v1/projects/01924b1e-7f32-7a81-9b12-45e8a1234567/planning-references` (E-3 `:8000`) dengan hasil `POST .../modules/seed-from-baseline` dan `GET /api/v1/modules` (E-4 `:8001`), serta **(2) pemeriksaan langsung di browser** (`http://127.0.0.1:5173`) pada halaman **Agile Board (Kanban)**, filter dropdown **"Semua Modul"**, dan halaman **Proyek → Tab Modul & Deliverable**.

| Kode Modul E-4 | `baseline_item_id` (E-3 = E-4) | Tipe | Nama di E-3 (`planning-references`) | Nama di E-4 (API & UI) | Status Cocok | Tampil di Kanban |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `BL-301-111111` | `01924b1e-7f32-7b01-8c01-111111111111` | `SCOPE` | Modul Registrasi & Rekam Medis Pasien | Modul Registrasi & Rekam Medis Pasien | **COCOK 100%** | Dropdown (`BL-301-111111`) + 4 kartu di board |
| `BL-301-222222` | `01924b1e-7f32-7b01-8c01-222222222222` | `SCOPE` | Integrasi Modul Farmasi & Kasir | Integrasi Modul Farmasi & Kasir | **COCOK 100%** | Dropdown (`BL-301-222222`) + 4 kartu di board |
| `BL-301-333333` | `01924b1e-7f32-7b01-8c01-333333333333` | `TIMELINE` | Fase Desain & Persiapan Lingkungan | Fase Desain & Persiapan Lingkungan | **COCOK 100%** | Dropdown (`BL-301-333333`) + 3 kartu di board (1 CANCELLED di luar board) |
| `BL-301-444444` | `01924b1e-7f32-7b01-8c01-444444444444` | `TIMELINE` | Fase Implementasi & Pengujian UAT | Fase Implementasi & Pengujian UAT | **COCOK 100%** | Dropdown (`BL-301-444444`) — `0 tugas di board` (modul baru tanpa task) |

**Hasil Verifikasi Kunci E4-T69:**

- **Integritas Seed & Data:** `POST /api/v1/projects/01924b1e-7f32-7a81-9b12-45e8a1234567/modules/seed-from-baseline` mengembalikan **HTTP 201** (`seededCount: 4`). Tiga modul lama (`MOD-E4-CORE/API/OPS`) ter-update di tempat menjadi `BL-301-111111` s.d. `BL-301-333333` tanpa mengubah UUID maupun menghapus tugas (total tetap 12 tugas proyek, 11 tugas aktif tampil di Kanban dan 1 tugas `CANCELLED` tersembunyi sesuai aturan). Modul ke-4 (`BL-301-444444`) terbuat baru dan muncul di dropdown filter Kanban serta halaman Proyek.
- **Filter Kanban Terverifikasi Live:** Memilih `BL-301-111111` di dropdown Kanban menyaring papan secara akurat menjadi **4 tugas di board** (`qa_t69_kanban_filter_bl301_111111.png`); memilih `BL-301-444444` menampilkan **0 tugas di board** (`qa_t69_kanban_filter_bl301_444444.png`).
- **Temuan Drift E-3 `dev @ 09b0c9f` (UUID v7):** Ketika diuji langsung pada basis data E-3 hasil `migrate:fresh --seed` (`09b0c9f`), E-3 mengembalikan `baselineId` bertipe UUID v7 36 karakter (`01a26fdc-4501-72b0-a475-64b08c5fbc79`), bukan `"301"`. Akibatnya, formula E-4 `BL-{$baselineId}-{$suffix}` menghasilkan kode 46 karakter (`BL-01a26fdc-4501-72b0-a475-64b08c5fbc79-111111`). Pada skenario baseline `"301"` (sesuai `E3/data/seed.json` & skenario Minggu 10), keempat kode `BL-301-111111` s.d. `BL-301-444444` cocok 100%.

---

## 4. E4-T70 (Bagian A) — Daftar Temuan UI Tampilan Modul Hasil Seed

Audit dilakukan langsung pada browser Chrome headless (Playwright DOM measurement + inspeksi visual) pada viewport `1280x800` dan `1440x900` di halaman Kanban, Modal Detail Tugas, Proyek (`Modul & Deliverable`), dan Tasklist.

| ID Temuan | Lokasi / Komponen | Prioritas | Deskripsi Temuan Aktual (Terukur di DOM & Screenshot) | Rekomendasi Perbaikan | Bukti |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **UI-01** | Kanban Card (`KanbanCard.tsx:123`) | **P2 (Low)** | **11 dari 11 kartu** memotong baris nama modul + fitur dengan elipsis (`...`), mis. `"Modul Registrasi & Rekam Medis Pa..."` (`391–398px > 198px` pada `1280x800`) dan **tidak memiliki atribut `title` tooltip**, sehingga pengguna tidak bisa membaca nama modul penuh saat hover. | Tambahkan atribut `title={`${moduleLabel}${featureLabel ? ' · ' + featureLabel : ''}`}` atau izinkan `line-clamp-2` / pisahkan baris modul dan fitur. | `qa_t69_kanban_1280x800.png`, `QA-T69-T70-ui-dom-audit-valdric.txt` |
| **UI-02** | Kanban Card & Filter (`KanbanCard.tsx`, `KanbanFilterBar.tsx:44`) | **P2 (Low)** | **0 dari 11 kartu** Kanban (dan Modal Detail Tugas) menampilkan kode modul (`BL-301-111111` s.d. `BL-301-444444`); sebaliknya, dropdown `"Semua Modul"` di Kanban **hanya menampilkan kode (`BL-301-111111`) tanpa nama modul**. Pengguna harus memetakan kode ↔ nama secara manual antar halaman. | Tampilkan format `BL-301-111111 — Modul Registrasi...` pada dropdown filter dan tampilkan badge/prefix kode modul kecil di kartu atau modal detail. | `qa_t69_kanban_filter_bl301_111111.png`, `qa_t70_kanban_task_detail.png` |
| **UI-03** | Kanban Board Layout (`KanbanPage.tsx:135`) | **P2 (Medium)** | Pada viewport laptop standar **`1280x800`** dengan sidebar terbuka, 4 kolom Kanban (`min-w-[250px]` × 4 + gap) membutuhkan lebar `1048px` di dalam kontainer `976px` (**overflow horizontal `72px`**). Akibatnya kolom **4. Selesai terpotong di sisi kanan** (judul kartu & badge `✓ SELESAI` terpotong `✓ S...`). Pada `1440x900`, `overflowPx = 0` dan seluruh 4 kolom tampil utuh. | Turunkan `lg:min-w-[250px]` menjadi `lg:min-w-[220px]` atau gunakan grid 4 kolom responsif agar 4 kolom muat penuh di `1280x800` tanpa horizontal clipping. | `qa_t69_kanban_1280x800.png` vs `qa_t69_kanban_1440x900.png` |
| **UI-04** | Kanban Card Footer (`KanbanCard.tsx:174`) | **P2 (Low)** | Pada `1280x800`, **3 dari 11 kartu** (`TSK-ANU-009` dengan `🔒 Menunggu Dual-Approval`, `TSK-ANU-004` & `TSK-ANU-005` dengan `Menunggu Tinjauan`) mengalami pemotongan teks footer kiri hingga **nama PIC tinggal 1 huruf** (`21 Des · H...`, `22 Des · N...`) atau tanggal terpotong (`27 Des...`). Status badge (`Siap`, `Disusun`, `Rework`, `Menunggu Tinjauan`) sendiri tetap terbaca baik. | Pindahkan label status panjang (`Menunggu Dual-Approval`, `Menunggu Tinjauan`) ke baris badge atas atau gunakan layout 2 baris pada footer kartu. | `qa_t69_kanban_1280x800.png`, `QA-T69-T70-ui-dom-audit-valdric.txt` |
| **UI-05** | Proyek → Modul & Deliverable (`ProjectsPage.tsx:392` + `ModuleController::index`) | **P1/P2 (Medium — Bug Data UI)** | **Keempat kartu modul hasil seed menampilkan `0 Tugas`** (`BL-301-111111: 0 Tugas · 2 Fitur`, `BL-301-222222: 0 Tugas · 1 Fitur`, `BL-301-333333: 0 Tugas · 1 Fitur`), padahal di Kanban dan Tasklist modul `BL-301-111111` memiliki **4 Tugas**. Penyebab terkonfirmasi: `GET /api/v1/modules` hanya memuat `with('features')` tanpa `tasks`/`withCount('tasks')`, sedangkan `ProjectsPage.tsx` membaca `m.tasks?.length || 0`. Temuan ini juga tampak pada bukti eksisting `B-07` (`shot_b01_projects.png`). | Tambahkan `->withCount('tasks')` pada `ModuleController::index` dan tampilkan `m.tasksCount ?? m.tasks?.length ?? 0` di `ProjectsPage.tsx`. | `qa_t69_projects_modules_1280x800.png` vs `qa_t70_tasklist_1280x800.png` |
| **UI-06** | Integrasi Seed E-3 UUID v7 (`ModuleController::seedFromBaseline:171`) | **P1 (Medium — Drift Kontrak)** | E-3 `dev @ 09b0c9f` pada DB bersih menghasilkan `baselineId` UUID v7 (36 karakter), membuat E-4 menghasilkan kode modul **46 karakter** (`BL-01a26fdc-4501-72b0-a475-64b08c5fbc79-111111`) yang melampaui lebar dropdown `w-40` Kanban dan badge modul di halaman Proyek. | Persingkat prefix `baselineId` saat membentuk kode tampilan (mis. 6–8 karakter akhir UUID atau `BL-V{version}-{suffix}`) sambil menyimpan `baseline_id` UUID lengkap di kolom database. | `QA-T69-verifikasi-seed-e3-e4-valdric.txt` |
| **UI-07** | Kanban Empty State (`KanbanPage.tsx`) | **Info (Low)** | Ketika filter Kanban diarahkan ke modul `BL-301-444444` (0 tugas), seluruh 4 kolom tampil kosong tanpa pesan kontekstual yang menjelaskan bahwa modul hasil seed tersebut belum memiliki tugas. | Tambahkan banner/empty-state informatif saat `filteredTasks.length === 0` karena filter modul. | `qa_t69_kanban_filter_bl301_444444.png` |
| **UI-08** | Tasklist Tree (`TaskTreeRow.tsx`) | **Info (Low)** | Di halaman Tasklist, nama modul + kode (`BL-301-111111 Modul Registrasi & Rekam Medis Pasien · 2 Fitur · 4 Tugas`) dan status (`SELESAI`, `DIKERJAKAN · REWORK`, `BELUM DIKERJAKAN`) tampil sangat jelas; hanya kode tugas (`TSK-ANU-001`) terbungkus 2 baris (`TSK-ANU-` / `001`). | Tambahkan class `whitespace-nowrap` pada sel kode tugas di Tasklist. | `qa_t70_tasklist_1280x800.png` |

**Catatan Keterbacaan Status & Console Error:** Seluruh indikator status di Kanban (`1. Belum Dikerjakan`, `2. Dikerjakan`, `3. Ditinjau`, `4. Selesai`, badge `Siap`/`Disusun`/`Rework`, serta modal detail `STATUS: IN_REVIEW`) terbaca dengan kontras baik. Tidak ada error HTTP `>=400` di luar `GET /api/v1/employees` (`503 UPSTREAM_UNAVAILABLE`, fail-closed karena layanan F-2 memang belum tersedia).

---

## 5. E4-T70 (Bagian B) — Review Draf `Minggu10_Integrasi_Domain_E4.docx` Bagian QA

Review menyeluruh telah dilakukan terhadap dokumen `Dokumen/Minggu10_Integrasi_Domain_E4.docx` dan seluruh bukti `B-01` s.d. `B-14` di folder Google Drive `Bukti Minggu 10 E-4`. Secara umum struktur laporan Minggu 10 sudah sesuai template, jujur memisahkan status `main` vs lokal P-20, dan seluruh tautan `B-01` s.d. `B-14` sudah diunggah ke Drive. Namun ditemukan **6 catatan review QA** yang perlu diperhatikan sebelum finalisasi/tindak lanjut:

| ID Review | Bagian pada Draf Minggu 10 | Temuan Review QA | Status / Rekomendasi Tindak Lanjut |
| :--- | :--- | :--- | :--- |
| **REV-QA-01** | Tabel *Kesiapan layanan dan batas hasil* (baris E5 dan D3) | Masih tertulis *"Belum diuji; menunggu review E-5 atas API E-4 (dokumen ini) dan uji baca D3"*, bertentangan dengan bagian *Posisi pengujian* dan *Konfirmasi kelompok pasangan* (Arya Raihan Hanif, 9 Des 2026) yang menyatakan E-5 sudah dry run live 8 Des 2026 dan memberi review tertulis. | Perbarui status E-5 pada tabel Kesiapan Layanan menjadi *"Sudah diuji E-5 (dry run live 8 Des 2026 + review 9 Des 2026); D3 belum uji baca"*. |
| **REV-QA-02** | *Kesiapan layanan* & *Rekap pengujian dan bukti* | Tabel *Kesiapan layanan* hanya mencantumkan E-4 `main @ eab1a9f`, sedangkan bukti `B-12` s.d. `B-14` berasal dari commit lokal P-20 `83a1f9f (belum push)`. Selain itu, tabel *Rekap pengujian* hanya mencantumkan 4 baris (`INT-01/02/03/01b`) dan belum merekap baris `RET-01`, `RET-02`/`RET-02b`, serta uji negatif `execution-readiness` 401/403 (`B-08`–`B-10`). | Cantumkan kedua commit uji (`main @ eab1a9f` vs lokal `83a1f9f`) secara eksplisit pada tabel Kesiapan Layanan dan tambahkan baris rekap `RET-01` (gagal), `RET-02/02b` (lulus lokal), serta `INT-02b/c` (403/401 E-3) di tabel Rekap Pengujian. |
| **REV-QA-03** | Bukti `B-12` (`RET-02`) & `B-13` (`RET-02b`) — Validasi `AU-01` & Aktor Generik | Pada `B-12` (`RET-02`), `taskA` sudah berstatus `DONE` sebelum skrip berjalan sehingga `checklist 3/3` dan `tl-signoff` mendapat HTTP 422 (`HASIL AU-01: PERLU DICEK`). `B-13` (`RET-02b`) melengkapi jalur positif `TC-03` pada `taskB` (HTTP 200), namun belum melakukan `tl-signoff` baru pada `taskB`. Selain itu, raw JSON `B-13` menampilkan `"changed_by_name":"User"` (generik), sejalan dengan temuan `reviewer_name: "User"` pada uji QA independen. | Catat keterbatasan `changed_by_name: "User"` secara eksplisit dan pastikan pada verifikasi PR #14 (`E4-T72`) dilakukan pengujian end-to-end `pm-verify` + `tl-signoff` pada task `IN_REVIEW` yang segar sekaligus mengecek nama aktor di `change-logs`. |
| **REV-QA-04** | *Daftar bug integrasi* (`BUG-E3-EMPTY`) & *Pemeriksaan sebelum mengumpulkan* | Baris `BUG-E3-EMPTY` masih berisi placeholder **`Terbuka; target [isi E-3]`**, sehingga item ceklis ke-5 (*"Semua bug/penghambat memiliki pemilik, prioritas, status dan target"*) masih belum tercentang (`[ ]`). | Konfirmasi tanggal target penyelesaian dengan PIC E-3 (Alfi Mifta Nurhakim) untuk mengganti `[isi E-3]`, lalu centang item ke-5 sebelum pengumpulan final. |
| **REV-QA-05** | *Daftar bug* & *Kontribusi anggota* (baris Valdric) | Draf hanya menyebut pemotongan nama modul (`...`) di Kanban sebagai temuan kosmetik. Audit independen QA menemukan **bug data UI `0 Tugas`** pada seluruh modul di halaman Proyek (`UI-05`, bahkan terlihat di `B-07`), **overflow horizontal 72px** kolom Selesai di `1280x800` (`UI-03`), **tanpa tooltip** (`UI-01`), **PIC terpotong 1 huruf** (`UI-04`), dan **drift kode 46 karakter** terhadap E-3 UUID v7 `09b0c9f` (`UI-06`). | Lampirkan temuan `UI-01` s.d. `UI-08` sebagai hasil resmi E4-T70 dan masukkan `UI-05` serta `UI-06` ke backlog tindak lanjut Frontend/Backend. |
| **REV-QA-06** | *Indeks bukti* & *Tindak lanjut E-5* | Tautan Drive untuk `B-01` s.d. `B-14` sudah tercantum (menjawab catatan (3) E-5), namun paket bukti QA independen Valdric (skrip test case, log hasil, screenshot Kanban/filter/Proyek/Tasklist, serta dokumen laporan QA ini) perlu ditambahkan ke indeks bukti agar kontribusi individu QA (`Sub-CPMK 03.1`) dapat ditelusuri langsung. | Tambahkan rujukan folder `Bukti Minggu 10 E-4 / QA_Valdric_Minggu10` dan Google Doc Laporan QA Minggu 10 Valdric pada indeks bukti. |

---

## 6. Indeks Bukti QA Independen Valdric (`bukti-minggu10-live`)

Seluruh berkas bukti di bawah ini tersimpan di lokal (`c:\proyek perangkat lunak\bukti-minggu10-live\`) dan diunggah ke Google Drive `PPL - E4 / Bukti Minggu 10 E-4 / QA_Valdric_Minggu10`:

| ID Bukti | Nama Berkas | Tugas Terkait | Isi / Bagian yang Dibuktikan |
| :--- | :--- | :--- | :--- |
| **QA-B01** | `qa_retest_m10.py` | E4-T68 | Skrip test case otomatis uji ulang 7 kasus `TC-03`, `AU-01`, `AU-06` (token disamarkan) |
| **QA-B02** | `QA-T68-uji-ulang-tc03-au01-au06-valdric.txt` | E4-T68 | Log eksekusi live pada `main @ eab1a9f`: 3 lulus, 4 gagal (`CARRY-TC03`, `CARRY-AU01`, `CARRY-AU06` terkonfirmasi) |
| **QA-B03** | `QA-T68-phpunit-main-eab1a9f.txt` | E4-T68 | Hasil PHPUnit baseline pada `main @ eab1a9f`: 73 tests, 424 assertions passed |
| **QA-B04** | `qa_verify_seed_m10.py` & `QA-T69-verifikasi-seed-e3-e4-valdric.txt` | E4-T69 | Skrip & log pencocokan 1-to-1 `planning-references` E-3 vs `modules` E-4 (uji UUID v7 `09b0c9f` + baseline `301` `BL-301-111111..444444`) |
| **QA-B05** | `qa_t69_kanban_1280x800.png` | E4-T69, E4-T70 | Screenshot Kanban live `1280x800`: modul hasil seed tampil, bukti truncating nama modul (`UI-01`), PIC terpotong (`UI-04`), dan clipping kolom `4. Selesai` (`UI-03`) |
| **QA-B06** | `qa_t69_kanban_1440x900.png` | E4-T69, E4-T70 | Screenshot Kanban live `1440x900`: 4 kolom tampil utuh (`overflowPx=0`) |
| **QA-B07** | `qa_t69_kanban_filter_bl301_111111.png` | E4-T69 | Screenshot filter Kanban pada modul `BL-301-111111` (4 tugas tampil akurat) |
| **QA-B08** | `qa_t69_kanban_filter_bl301_444444.png` | E4-T69, E4-T70 | Screenshot filter Kanban pada modul `BL-301-444444` (0 tugas di board, bukti modul ke-4 terdaftar di Kanban) |
| **QA-B09** | `qa_t69_projects_modules_1280x800.png` | E4-T69, E4-T70 | Screenshot Proyek → Modul & Deliverable: 4 modul `BL-301-111111..444444` nama lengkap + bukti bug tampilan `0 Tugas` (`UI-05`) |
| **QA-B10** | `qa_t70_kanban_task_detail.png` | E4-T70 | Screenshot Modal Detail Tugas `TSK-ANU-005` dari Kanban: nama modul penuh & status `IN_REVIEW` terbaca jelas |
| **QA-B11** | `qa_t70_tasklist_1280x800.png` | E4-T70 | Screenshot Tasklist: bukti pembanding `BL-301-111111` menampilkan `2 Fitur · 4 Tugas` (membuktikan bug `0 Tugas` di halaman Proyek) |
| **QA-B12** | `qa_kanban_ui_audit.mjs` & `QA-T69-T70-ui-dom-audit-valdric.txt` | E4-T69, E4-T70 | Skrip Playwright & log pengukuran DOM kuantitatif seluruh kartu Kanban, dropdown modul, overflow kolom, halaman Proyek, dan console error |
