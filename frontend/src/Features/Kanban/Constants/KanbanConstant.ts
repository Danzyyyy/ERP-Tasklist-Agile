// src/Features/Kanban/Constants/KanbanConstant.ts
import type { KanbanColumnDef } from "../Types/KanbanType";

export const KANBAN_COLUMNS: readonly KanbanColumnDef[] = [
  {
    id: "TODO",
    title: "1. Belum Dikerjakan",
    step: 1,
    description: "Fase Disusun (menunggu Dual-Approval) dan Siap dikerjakan",
    tone: "indigo",
  },
  {
    id: "IN_PROGRESS",
    title: "2. Dikerjakan",
    step: 2,
    description: "Tugas sedang dikerjakan oleh pelaksana (Wajib PIC)",
    tone: "blue",
  },
  {
    id: "IN_REVIEW",
    title: "3. Ditinjau",
    step: 3,
    description: "Sub-tahap tinjauan hasil, pengujian QA, dan verifikasi kelayakan",
    tone: "purple",
  },
  {
    id: "DONE",
    title: "4. Selesai",
    step: 4,
    description: "Lulus ceklis PM & otorisasi pengesahan akhir oleh TL (Terminal)",
    tone: "emerald",
  },
] as const;

export const DEMO_DEVELOPERS = [
  {
    id: "01926df4-0003-7000-8000-000000000003",
    name: "Ariel (Frontend Dev)",
    role: "Frontend Developer",
  },
  {
    id: "01926df4-0005-7000-8000-000000000005",
    name: "Muhamad Fajri (Backend Dev)",
    role: "Backend Developer",
  },
];
