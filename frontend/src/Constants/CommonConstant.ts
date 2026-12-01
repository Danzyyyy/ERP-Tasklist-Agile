// src/Constants/CommonConstant.ts

export const DEFAULT_PROJECT_ID = "01924b1e-7f32-7a81-9b12-45e8a1234567";
export const DEFAULT_PROJECT_NAME = "ERP Software PT. Anaheim Nimbus Universal";
export const DEFAULT_MODULE_CODE = "MOD-E4";
export const DEFAULT_MODULE_NAME = "Tasklist dan Eksekusi Agile";

export const COMPLEXITY_OPTIONS = [
  { value: "LOW", label: "Low Complexity (Bobot Rendah)" },
  { value: "MEDIUM", label: "Medium Complexity (Bobot Sedang)" },
  { value: "HIGH", label: "High Complexity (Bobot Tinggi)" },
] as const;

export const TASK_TYPE_OPTIONS = [
  { value: "DEVELOPMENT", label: "Development (Pengembangan Perangkat Lunak)" },
  { value: "OPERATIONAL", label: "Operational (Operasional & Deployment)" },
  { value: "ADMINISTRATIVE", label: "Administrative (Administrasi & Dokumentasi)" },
  { value: "OTHER", label: "Other (Lainnya)" },
] as const;

export const TASK_STATUS_OPTIONS = [
  { value: "ALL", label: "Semua Status" },
  { value: "TODO", label: "Belum Dikerjakan (TODO)" },
  { value: "IN_PROGRESS", label: "Dikerjakan (IN_PROGRESS)" },
  { value: "IN_REVIEW", label: "Ditinjau (IN_REVIEW)" },
  { value: "DONE", label: "Selesai (DONE)" },
  { value: "CANCELLED", label: "Dibatalkan (CANCELLED)" },
] as const;
