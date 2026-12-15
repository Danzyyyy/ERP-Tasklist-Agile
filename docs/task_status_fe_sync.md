# Referensi Sinkronisasi Status & Enum Task Backend ➔ Frontend (Modul E-4 v1.6)

Dokumen ini menjadi acuan kontrak nilai enum, status lifecycle task, sub-tahap review, checklist PM, dan kode error backend E-4 agar Frontend dan Backend 100% sinkron.

---

## 1. Status Task (`status` / `TaskStatus`)

Backend hanya memakai **4 status kolom Kanban** + **1 status khusus pembatalan**.

| Nilai API (`status`) | Kolom Kanban? | Label Indonesia | Keterangan |
| :--- | :---: | :--- | :--- |
| `TODO` | Ya | Belum Dikerjakan | Tugas baru dibuat atau sudah rilis menunggu dikerjakan. Cek `releaseState` untuk membedakan `DRAFT` vs `RELEASED`. |
| `IN_PROGRESS` | Ya | Dikerjakan | Sedang dikerjakan assignee. Jika sebelumnya ditolak saat review, flag `is_rework` bernilai `true`. |
| `IN_REVIEW` | Ya | Ditinjau | Tugas masuk proses peninjauan 2 sub-tahap sesuai `task_type`. |
| `DONE` | Ya | Selesai | Final / immutable. Wajib melewati `pm-verify` (3 checklist) lalu `tl-signoff`. |
| `CANCELLED` | Tidak | Dibatalkan | Final / immutable. Hanya bisa diubah melalui `PATCH /api/v1/tasks/{taskId}/active-change` oleh `PROJECT_MANAGER` dengan `mom_reference_id` (D-3) & `reason`. |

> **Status Lama yang Sudah Dihapus**: `DRAFT`, `RELEASED`, `DEVELOPMENT`, `CODE_REVIEW`, dan `TESTING` **tidak lagi valid** sebagai nilai `status` pada `PATCH /api/v1/tasks/{id}/status`.

### Aturan Transisi Status (`PATCH /api/v1/tasks/{id}/status`)
- `TODO` (`releaseState === "RELEASED"`) ➔ `IN_PROGRESS`: wajib sudah ada `assignee_id` dan lolos cek dependensi (`HARD_BLOCK` menolak `422`, `WARNING` mengembalikan `409` kecuali `confirm_warnings: true`).
- `IN_PROGRESS` ➔ `IN_REVIEW`: boleh dilakukan oleh `ASSIGNEE` / `TECHNICAL_LEAD` / `PROJECT_MANAGER`.
- `IN_REVIEW` ➔ `DONE`: **tidak lewat drag-and-drop manual biasa** — gunakan `PATCH /tasks/{id}/pm-verify` (oleh `PROJECT_MANAGER`) lalu `PATCH /tasks/{id}/tl-signoff` (oleh `TECHNICAL_LEAD`).
- `DONE` & `CANCELLED`: bersifat final, segala percobaan perubahan status mengembalikan `422`.

---

## 2. Fase Rilis di Dalam `TODO` (`releaseState`)

Field turunan (computed attribute dari relasi `approvals`), **bukan** kolom enum database:

| Nilai (`releaseState`) | Arti | Perilaku UI / Guard Backend |
| :--- | :--- | :--- |
| `DRAFT` | Belum disetujui penuh oleh TL & PM | Tidak bisa di-assign (`422`) dan tidak bisa dipindah ke `IN_PROGRESS` (`422`). |
| `RELEASED` | Disetujui TL & PM (`APPROVED`) + lolos cek E-3 `execution-readiness` | Boleh di-assign dan dipindah ke `IN_PROGRESS`. |
| `REJECTED` | Ditolak oleh TL atau PM pada proses Dual-Approval | Tetap di `TODO`, perlu revisi/approval ulang. |

---

## 3. Tipe Task (`task_type`) & Sub-Tahap `IN_REVIEW` (`review_type`)

Urutan sub-tahap review di dalam `IN_REVIEW` ditentukan oleh `task_type` (Tahap 2 tidak bisa dikirim sebelum Tahap 1 berstatus `PASSED` pada siklus review aktif):

| `task_type` | Sub-Tahap 1 (`review_type`) | Sub-Tahap 2 (`review_type`) |
| :--- | :--- | :--- |
| `DEVELOPMENT` | `CODE_REVIEW` | `QA_TESTING` |
| `OPERATIONAL` | `RESULT_REVIEW` | `ACCEPTANCE_REVIEW` |
| `ADMINISTRATIVE` | `RESULT_REVIEW` | `ACCEPTANCE_REVIEW` |
| `OTHER` | `RESULT_REVIEW` | `ACCEPTANCE_REVIEW` |

### Hasil Review (`result` pada `POST /api/v1/tasks/{taskId}/reviews`)
- `PASSED` — sub-tahap lulus, status task tetap `IN_REVIEW` (atau siap lanjut ke `pm-verify` setelah Sub-Tahap 2 lulus).
- `REJECTED` — `notes` **wajib diisi** (`422` jika kosong). Task otomatis kembali ke `IN_PROGRESS`, `is_rework: true`, `is_pm_verified` di-reset ke `false`, dan siklus review berikutnya (`review_cycle`) otomatis bertambah `+1`.

---

## 4. Enum Pendukung Lainnya

- **`approvals[].status` (`ApprovalStatus`)**: `PENDING`, `APPROVED`, `REJECTED`
- **`complexity_weight` (`ComplexityWeight`)**: `LOW`, `MEDIUM`, `HIGH`
- **`dependency_type` (`DependencyType`)**: `HARD_BLOCK`, `WARNING`
- **Role hasil mapping JWT F-1 ➔ E-4**:
  - `PM` ➔ `PROJECT_MANAGER`
  - `TL` ➔ `TECHNICAL_LEAD`
  - `EMPLOYEE` / `SPECIALIST` ➔ `ASSIGNEE`
  - `TESTER` / `QA` ➔ `TESTER`

---

## 5. Key Wajib PM Checklist (`PATCH /api/v1/tasks/{taskId}/pm-verify`)

Body `checklist` **wajib dikirim** dan ketiga key berikut harus bernilai `true` (logika AND):

```json
{
  "checklist": {
    "DELIVERABLE_MATCHES_SCOPE": true,
    "REVIEW_AND_TEST_PASSED": true,
    "DOCUMENTATION_AND_HANDOVER_READY": true
  }
}
```

Jika body kosong atau salah satu item `false`/hilang, backend mengembalikan `422` dengan `code: "PM_VERIFICATION_REQUIRED"`.

---

## 6. Kode Error Khusus untuk Penanganan UI Frontend

| HTTP Status | `code` | Kondisi | Aksi yang Disarankan di FE |
| :---: | :--- | :--- | :--- |
| `401` | — | Token JWT hilang / tidak valid / kedaluwarsa | Hapus sesi lokal & redirect ke halaman Login. |
| `403` | `E3_UNVERIFIED` / — | Role tidak punya izin aksi atau E-3 belum terverifikasi | Tampilkan notifikasi akses ditolak sesuai `message`. |
| `409` | `DUPLICATE_REVIEW` | Reviewer yang sama mengirim `review_type` sama dua kali di `review_cycle` yang sama | Tampilkan info review sudah tercatat (jangan submit ulang). |
| `409` | `DEPENDENCY_WARNING_CONFIRMATION_REQUIRED` | Prasyarat `WARNING` belum `DONE` saat pindah ke `IN_PROGRESS` | Tampilkan modal konfirmasi; jika user lanjut, kirim ulang dengan `confirm_warnings: true`. |
| `422` | `PM_VERIFICATION_REQUIRED` | Checklist 3 item PM kosong atau belum semua dicentang | Sorot item ceklis yang belum dicentang. |
| `422` | `BASELINE_NOT_APPROVED` / `PROJECT_NOT_REGISTERED` | Proyek belum `REGISTERED` di D-1 atau belum ada baseline `APPROVED` di E-3 | Tampilkan banner peringatan status proyek hulu. |
| `503` | `UPSTREAM_UNAVAILABLE` | Layanan hulu (F-1 / D-1 / E-3 / F-2) sedang tidak terjangkau (fail-closed) | Tampilkan banner gangguan layanan eksternal & tombol coba lagi. |

---

## 7. Snippet TypeScript Siap Pakai untuk FE

```ts
export type TaskStatus = "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "DONE" | "CANCELLED";
export type KanbanColumnStatus = "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "DONE";
export type ReleaseState = "DRAFT" | "RELEASED" | "REJECTED";
export type TaskType = "DEVELOPMENT" | "OPERATIONAL" | "ADMINISTRATIVE" | "OTHER";
export type ReviewType = "CODE_REVIEW" | "QA_TESTING" | "RESULT_REVIEW" | "ACCEPTANCE_REVIEW";
export type ReviewResult = "PASSED" | "REJECTED";
export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";
export type ComplexityWeight = "LOW" | "MEDIUM" | "HIGH";
export type DependencyType = "HARD_BLOCK" | "WARNING";

export type PmChecklistItemKey =
  | "DELIVERABLE_MATCHES_SCOPE"
  | "REVIEW_AND_TEST_PASSED"
  | "DOCUMENTATION_AND_HANDOVER_READY";
```
