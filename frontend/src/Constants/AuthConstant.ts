// src/Constants/AuthConstant.ts
import type { UserRole } from "@/Types/auth";

export const AUTH_QUERY_KEYS = {
  all: ["auth"] as const,
  me: () => [...AUTH_QUERY_KEYS.all, "me"] as const,
  demoTokens: () => [...AUTH_QUERY_KEYS.all, "demoTokens"] as const,
};

export interface RoleDetailMeta {
  label: string;
  short: string;
  badgeTone: "amber" | "indigo" | "blue" | "cyan" | "emerald";
  authority: string;
}

export const ROLE_DETAILS: Record<UserRole, RoleDetailMeta> = {
  TECHNICAL_LEAD: {
    label: "Technical Lead (TL)",
    short: "TL",
    badgeTone: "amber",
    authority: "Dual-Approval Task Release & Otorisasi Sign-off Akhir (DONE)",
  },
  PROJECT_MANAGER: {
    label: "Project Manager (PM)",
    short: "PM",
    badgeTone: "indigo",
    authority: "Dual-Approval Task Release, Verifikasi Ceklis PM & Siklus Mingguan",
  },
  ASSIGNEE: {
    label: "Pelaksana (Assignee)",
    short: "PIC",
    badgeTone: "blue",
    authority: "Menarik tugas ke Dikerjakan, mengajukan ke Ditinjau, & pemeriksaan sesuai penugasan",
  },
  DEVELOPER: {
    label: "Developer",
    short: "DEV",
    badgeTone: "blue",
    authority: "Menarik tugas ke Dikerjakan dan mengajukan peninjauan",
  },
  TESTER: {
    label: "QA Tester",
    short: "QA",
    badgeTone: "cyan",
    authority: "Pengujian QA dan pencatatan temuan rework",
  },
  COO: {
    label: "Chief Operating Officer",
    short: "COO",
    badgeTone: "emerald",
    authority: "Pemantauan eksekutif portofolio dan progres deliverable",
  },
  CTO: {
    label: "Chief Technology Officer",
    short: "CTO",
    badgeTone: "emerald",
    authority: "Pemantauan arsitektur teknis dan kesiapan eksekusi",
  },
  ADMIN: {
    label: "Administrator",
    short: "ADM",
    badgeTone: "indigo",
    authority: "Akses administrasi dan pemantauan sistem",
  },
};
