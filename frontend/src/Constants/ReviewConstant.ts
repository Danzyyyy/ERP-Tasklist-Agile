// src/Constants/ReviewConstant.ts
import type { PmChecklistItemKey } from "@/Types/task";

export const REVIEW_QUERY_KEYS = {
  all: ["reviews"] as const,
  byTask: (taskId: string) => [...REVIEW_QUERY_KEYS.all, "task", taskId] as const,
};

export const PM_CHECKLIST_DEFAULT_ITEMS: Array<{ key: PmChecklistItemKey; label: string }> = [
  {
    key: "DELIVERABLE_MATCHES_SCOPE",
    label: "Hasil sesuai ruang lingkup dan spesifikasi tugas",
  },
  {
    key: "REVIEW_AND_TEST_PASSED",
    label: "Seluruh tahap peninjauan dan pengujian telah lulus",
  },
  {
    key: "DOCUMENTATION_AND_HANDOVER_READY",
    label: "Dokumentasi dan bukti penyelesaian telah lengkap",
  },
];
