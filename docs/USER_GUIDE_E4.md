# Panduan Pengguna End-to-End — Modul E-4: Tasklist & Eksekusi Agile (v1.5)

Dokumen ini menjelaskan cara menggunakan aplikasi frontend Modul E-4 (Tasklist & Eksekusi Agile) secara menyeluruh sesuai kontrak **Alur Sistem E-4 v1.5**.

---

## 1. Gambaran Umum Fitur v1.5

Modul E-4 mengelola eksekusi proyek dari struktur deliverable hingga penyelesaian akhir tugas:
1. **Hierarki Pekerjaan:** Proyek &rarr; Modul (dapat berasal dari baseline E-3 `APPROVED`) &rarr; Fitur *(opsional)* &rarr; Tugas.
2. **Papan Kanban 4 Kolom:** `TODO` (**Belum Dikerjakan**), `IN_PROGRESS` (**Dikerjakan**), `IN_REVIEW` (**Ditinjau**), dan `DONE` (**Selesai**), ditambah status `CANCELLED` (**Dibatalkan**) yang hanya dipicu melalui perubahan scope berbasis **MoM (D-3)**.
3. **Dual-Approval Release Gate (`TODO`):** Tugas berfase `Disusun (DRAFT)` atau `Ditolak` wajib mendapat persetujuan dari **Technical Lead (TL)** dan **Project Manager (PM)** serta memenuhi guard kesiapan eksekusi E-3 sebelum berubah fase menjadi `Siap (RELEASED)`.
4. **Sub-Tahap `IN_REVIEW` Berbasis `taskType`:**
   - **Tugas Teknis (`CODE_BACKEND`, `CODE_FRONTEND`, `DESIGN_UI`):**
     1) `CODE_REVIEW` (Code Review) &rarr; 2) `QA_TESTING` (QA Testing)
   - **Tugas Non-Kode (`CONTENT_COPY`, `DOCUMENTATION`, `INFRASTRUCTURE`, `GENERAL`):**
     1) `RESULT_REVIEW` (Tinjau Hasil) &rarr; 2) `ACCEPTANCE_REVIEW` (Uji Terima)
   - Bila ada sub-tahap yang ditolak (`REVISE`), tugas otomatis kembali ke `IN_PROGRESS` dengan tanda **REWORK** (`isRework: true`).
5. **Gerbang Definition of Done (`DONE`) Dua Langkah:**
   - **Gerbang 1 — Verifikasi PM:** Project Manager memeriksa dan mengonfirmasi **3 sub-item ceklis PM** secara lengkap.
   - **Gerbang 2 — Sign-off TL:** Technical Lead mengesahkan status akhir menjadi `DONE` (hanya aktif setelah `isPmVerified === true`).
6. **Dependensi Tugas:** Relasi prasyarat `HARD_BLOCK` (memblokir keras jika prasyarat belum `DONE` dengan HTTP `422`) atau `WARNING` (meminta konfirmasi eksplisit lewat modal guard HTTP `409`).
7. **Siklus Mingguan & Audit Trail MoM:** Penutupan siklus oleh PM (`ROLLOVER` atau `RETURN_TO_BACKLOG`), perubahan tugas aktif atau pembatalan tugas wajib disertai nomor referensi **MoM** (`mom_reference_id`) dan alasan tertulis yang terekam pada timeline audit trail.
8. **Laporan Progres Deliverable (`API-K04-01`):** Mengonsumsi rasio realisasi jam kerja & rincian per modul langsung dari backend (`progressPercentage`, `moduleBreakdown`, `cancelledTasks`).

---

## 2. Matriks Peran & Hak Akses

| Peran UI (F-1 `roleCode`) | Tanggung Jawab & Akses Utama |
| :--- | :--- |
| **Technical Lead (`TECHNICAL_LEAD` / `TL`)** | Membuat modul/fitur/tugas, Dual-Approval rilis `TODO`, mengajukan peninjauan, mengesahkan sub-tahap Code/Result Review, **Gerbang 2 TL Sign-Off (`DONE`)**, mengelola dependensi. |
| **Project Manager (`PROJECT_MANAGER` / `PM`)** | Membuat modul/fitur/tugas, Dual-Approval rilis `TODO`, **Gerbang 1 Verifikasi Ceklis PM (3 item)**, **Penutupan Siklus Mingguan (Rollover)**, **Perubahan / Pembatalan Tugas Aktif (MoM)**, mengelola dependensi. |
| **Pelaksana (`ASSIGNEE` / `DEVELOPER` / `TESTER` / `EMPLOYEE` / `TW`)** | Mengambil tugas `RELEASED` ke `IN_PROGRESS`, mengajukan `IN_PROGRESS` ke `IN_REVIEW`, dan mengisi review tahap 1/2 bila ditunjuk sebagai `reviewerId` atau `testerId`. |
| **Eksekutif / Admin (`COO` / `CTO` / `ADMIN`)** | Memantau Dashboard, Proyek, Tasklist, Kanban, Reviews, dan Laporan Eksekutif (read-only sesuai kebijakan RBAC). |

---

## 3. Cara Masuk Sistem (Autentikasi F-1 Nyata)

Frontend terhubung ke backend E-4 (`/api/v1/auth/login`) yang memverifikasi kredensial langsung terhadap layanan **F-1 Identity Service**:
1. Buka halaman `/login`.
2. Masukkan **Username atau Email** dan **Password** akun F-1 yang aktif.
3. Klik **Masuk ke Workspace**.

### Akun Seed Lokal F-1 (`Password123!`)
- `amaliyah.tl` (`TL` / `TECHNICAL_LEAD`) — Technical Lead
- `dwi.saputra` (`EMPLOYEE` / `ASSIGNEE`) — Pelaksana Operasional
- `maelani.tw` (`TW` / `ASSIGNEE`) — Technical Writer
- `yuril.salsabila` (`COO`) — Chief Operating Officer
- `super.admin` (`ADMIN`) — Super Admin
*(Catatan: akun `amaliyah` berstatus `locked` dan `icha.aprilia` berstatus `inactive` pada seed F-1 untuk pengujian skenario penolakan akun.)*

---

## 4. Alur Kerja End-to-End

1. **Portofolio Proyek (`/projects`) & Modul (`/modules`):**
   - Pastikan proyek aktif (default kanonis: `01924b1e-7f32-7a81-9b12-45e8a1234567`) berstatus `REGISTERED` di D-1.
   - Buat Modul baru (opsional terhubung dengan referensi baseline `APPROVED` dari E-3) dan tambahkan Fitur bila diperlukan.
2. **Tasklist & Persetujuan Rilis (`/tasks`):**
   - Klik **Buat Tugas Baru**, pilih **Modul**, **Tipe Tugas (`taskType`)**, **Estimasi Jam Kerja** (minimal `0.5` jam), **Target Deadline** (mengikuti H-1 batas modul bila tersedia), **PIC/Pelaksana** dari daftar F-2, serta **Prasyarat Dependensi** opsional.
   - TL dan PM menekan **Setujui Rilis** pada modal detail/approval hingga fase tugas berubah menjadi `RELEASED`.
3. **Eksekusi Kanban 4 Kolom (`/kanban`):**
   - Pelaksana memindahkan tugas `RELEASED` ke **Dikerjakan (`IN_PROGRESS`)**.
   - Jika terdapat prasyarat `HARD_BLOCK` yang belum `DONE`, sistem menampilkan modal blokir (`422`).
   - Jika terdapat prasyarat `WARNING` yang belum `DONE`, modal konfirmasi (`409`) meminta persetujuan eksplisit sebelum tetap memulai pekerjaan.
   - Setelah pengerjaan selesai, pindahkan tugas ke **Ditinjau (`IN_REVIEW`)**.
4. **Peninjauan Kualitas & Definition of Done (`/reviews`):**
   - Sub-tahap 1 dan Sub-tahap 2 tampil otomatis sesuai `taskType` tugas.
   - Tetapkan/tugaskan **Reviewer** & **Tester** bila perlu, lalu kirim keputusan **Lolos (`PASS`)** atau **Perlu Revisi (`REVISE`)**.
   - Setelah dua sub-tahap lolos, **PM** melengkapi **3 item ceklis verifikasi PM**.
   - Setelah ceklis PM terverifikasi (`isPmVerified`), tombol **Sahkan ke DONE** terbuka untuk **TL** sebagai Gerbang 2.
5. **Penutupan Siklus Mingguan & Perubahan MoM (`/tasks`, `/kanban`, Detail Tugas):**
   - **Penutupan Siklus (Khusus PM):** Buka tombol **Penutupan Siklus**, isi label siklus target (mis. `Week-48`), pilih `ROLLOVER` atau `RETURN_TO_BACKLOG` per tugas (atau massal), lalu kirim.
   - **Perubahan Tugas Aktif / Pembatalan MoM (Khusus PM):** Pada Detail Tugas, klik **Ubah / Batalkan (MoM)**, isi **Referensi MoM** dan **Alasan**, lalu ubah atribut tugas atau centang **Batalkan Tugas (`CANCELLED`)**.
   - Semua perubahan tercatat di bagian **Riwayat Perubahan & Audit Trail** pada modal detail tugas.
6. **Dashboard (`/`) & Laporan Eksekutif (`/reports`):**
   - Pantau persentase deliverable proyek (`progressPercentage`), breakdown jam selesai per modul (`moduleBreakdown`), jumlah tugas dibatalkan (`cancelledTasks`), dan tugas berisiko H-1.

---

## 5. Penanganan Kesalahan (Error Handling)

Setiap halaman dilengkapi banner error terstruktur (`ApiErrorBanner`) yang menampilkan kode error, `Trace ID`, dan tombol **Coba Lagi**:
- **`401 Unauthorized`:** Token tidak valid atau kedaluwarsa; sesi dibersihkan otomatis dan pengguna diarahkan ke halaman `/login`.
- **`403 Forbidden`:** Peran saat ini tidak memiliki hak akses (mis. non-PM mencoba rollover atau non-TL mencoba sign-off).
- **`409 Conflict`:** Konfirmasi dibutuhkan untuk dependensi `WARNING` yang belum `DONE`.
- **`422 Unprocessable Entity`:** Validasi gagal (mis. estimasi < 0.5 jam, deadline melewati modul, dependensi `HARD_BLOCK` belum selesai, atau TL sign-off sebelum ceklis PM lengkap).
- **`503 UPSTREAM_UNAVAILABLE`:** Layanan hulu terkait (F-1, D-1, E-3, atau F-2) sedang tidak aktif/terjangkau; sistem menolak secara aman (*fail-closed*) tanpa membuat data palsu.
