// src/Features/Kanban/Constants/KanbanConstant.ts
import type { KanbanColumnDef } from "../Types/KanbanType";

export const KANBAN_COLUMNS: readonly KanbanColumnDef[] = [
  {
    id: "TODO",
    title: "TODO",
    step: 1,
    description: "Fase DRAFT (menunggu Dual-Approval) dan RELEASED siap dikerjakan",
    tone: "indigo",
  },
  {
    id: "IN_PROGRESS",
    title: "IN_PROGRESS",
    step: 2,
    description: "Tugas sedang dikerjakan oleh pelaksana (Wajib PIC)",
    tone: "blue",
  },
  {
    id: "IN_REVIEW",
    title: "IN_REVIEW",
    step: 3,
    description: "Sub-tahap review, QA testing, dan verifikasi DoD",
    tone: "purple",
  },
  {
    id: "DONE",
    title: "DONE",
    step: 4,
    description: "Lulus ceklis PM & otorisasi pengesahan akhir oleh TL (Terminal)",
    tone: "emerald",
  },
] as const;
