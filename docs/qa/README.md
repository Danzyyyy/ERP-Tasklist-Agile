# Dokumentasi & Bukti Quality Assurance (QA) — Modul E-4

**QA Engineer:** Valdric (233040163)  
**Branch:** `quality-assurance` (bercabang bersih dari `main @ eab1a9f`)

Folder ini menyimpan laporan hasil pengujian independen, tabel test case, bug report terstruktur, log eksekusi mentah, dan screenshot bukti UI untuk tugas QA Modul E-4.

## Struktur Arsip

### 1. Pasca Minggu 10 — QA PR #14 (`E4-T71` s.d. `E4-T74`) + Status `E4-T75`
- **Laporan Lengkap QA & Bug Report (27 Test Case + 5 Bug Report):** [QA-PR14-Laporan-Valdric-E4-T71-T74.md](pr-14/QA-PR14-Laporan-Valdric-E4-T71-T74.md)
- **Ringkasan Review Komentar PR #14:** [PR14-QA-Review-Comment-Valdric.md](pr-14/PR14-QA-Review-Comment-Valdric.md)
- **Log Eksekusi & Hasil JSON:** [`pr-14/logs/`](pr-14/logs/)
  - `QA-T71-artisan-test-pr14.txt` & `QA-T71-phpunit-testdox-pr14.txt` — 80 tests passed, 515 assertions (`fajri @ 69a9ae1`)
  - `QA-T72-retest-tc03-au01-au06-pr14.txt` — Retest `TC-03`, `AU-01`, `AU-06`
  - `QA-T73-p18-p19-pr14.txt` — Uji live migrasi `P-18` & `P-19` `baseline_version` + `orphanedModules`
  - `QA-T74-regression-api-pr14.txt` & `QA-T74-ui-error-regression-pr14.txt` — Regression alur utama & cek pesan error `422`/`409`
- **Screenshot Bukti UI (8 file):** [`pr-14/screenshots/`](pr-14/screenshots/)
- **Keputusan QA PR #14:** **APPROVE WITH NOTES** (seluruh perbaikan inti `P-18`, `P-19`, `P-20` lulus independen; 5 temuan bersifat pre-existing / UI polish non-blocking).
- **Status `E4-T75` (Smoke Test Deploy PR #13 di Linode):** `TODO` (blocked hingga PR #14 merge & PR #13 selesai deploy ke Linode).

### 2. Minggu 10 — Integrasi Domain (`E4-T68` s.d. `E4-T70`)
- **Laporan QA Minggu 10:** [QA-Minggu10-Laporan-Valdric-E4-T68-T69-T70.md](minggu-10/QA-Minggu10-Laporan-Valdric-E4-T68-T69-T70.md)
- **Log & Audit DOM:** [`minggu-10/logs/`](minggu-10/logs/)
- **Screenshot Bukti UI (7 file):** [`minggu-10/screenshots/`](minggu-10/screenshots/)
