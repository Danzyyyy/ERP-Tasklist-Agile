// src/Utils/taskUtils.ts
import type {
  ReleaseState,
  ReviewType,
  Task,
  TaskApproval,
  TaskReviewLog,
  TaskStatus,
  TaskType,
} from "@/Types/task";
import type { UserRole } from "@/Types/auth";

export function isExecutorRole(role?: UserRole | null): boolean {
  return role === "ASSIGNEE" || role === "DEVELOPER";
}

/**
 * Helper parsing inisial nama PIC / Tim yang bersih dari tanda kurung peran.
 */
export function getInitials(name?: string | null): string {
  if (!name || name === "Belum Ditugaskan") return "--";
  const clean = name.replace(/\([^)]*\)/g, "").trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 0) return "--";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

/**
 * Helper warna latar belakang inisial avatar secara deterministik.
 */
const TONE_PALETTE = ["indigo", "emerald", "purple", "blue", "amber", "slate"] as const;

export function getAvatarTone(
  initials: string,
): "indigo" | "emerald" | "purple" | "blue" | "amber" | "slate" {
  if (!initials || initials === "--" || initials === "—") return "slate";
  let sum = 0;
  for (let i = 0; i < initials.length; i++) {
    sum += initials.charCodeAt(i);
  }
  return TONE_PALETTE[sum % 5];
}

export function getAvatarBg(initials: string): string {
  switch (getAvatarTone(initials)) {
    case "indigo":
      return "bg-indigo-600 text-white";
    case "emerald":
      return "bg-emerald-600 text-white";
    case "purple":
      return "bg-purple-600 text-white";
    case "blue":
      return "bg-blue-600 text-white";
    case "amber":
      return "bg-amber-600 text-white";
    default:
      return "bg-slate-600 text-white";
  }
}

export function getTaskReviewLogs(task?: Task | null): TaskReviewLog[] {
  if (!task) return [];
  return task.reviewLogs ?? [];
}

/**
 * Menentukan fase rilis di dalam kolom TODO dari `releaseState` atau `approvals`.
 */
export function getReleaseState(task?: Task | null): ReleaseState {
  if (!task) return "DRAFT";
  if (task.releaseState) return task.releaseState;
  const approvals = task.approvals ?? [];
  if (approvals.some((a) => a.status === "REJECTED")) return "REJECTED";
  const tlOk = approvals.some((a) => a.role === "TECHNICAL_LEAD" && a.status === "APPROVED");
  const pmOk = approvals.some((a) => a.role === "PROJECT_MANAGER" && a.status === "APPROVED");
  return tlOk && pmOk ? "RELEASED" : "DRAFT";
}

export function getReleaseStateLabel(state: ReleaseState): string {
  switch (state) {
    case "RELEASED":
      return "Siap";
    case "REJECTED":
      return "Ditolak";
    case "DRAFT":
    default:
      return "Disusun";
  }
}

export function getTaskStatusLabel(status: TaskStatus, isRework?: boolean): string {
  if (status === "IN_PROGRESS" && isRework) return "Dikerjakan · Rework";
  switch (status) {
    case "TODO":
      return "Belum Dikerjakan";
    case "IN_PROGRESS":
      return "Dikerjakan";
    case "IN_REVIEW":
      return "Ditinjau";
    case "DONE":
      return "Selesai";
    case "CANCELLED":
      return "Dibatalkan";
    default:
      return status;
  }
}

export const REVIEW_TYPE_LABELS: Record<ReviewType, string> = {
  CODE_REVIEW: "Code Review (Pemeriksaan Kode)",
  QA_TESTING: "QA Testing (Pengujian Skenario & QA)",
  RESULT_REVIEW: "Result Review (Peninjauan Hasil Deliverable)",
  ACCEPTANCE_REVIEW: "Acceptance Review (Uji Penerimaan Akhir)",
};

export function getReviewTypeLabel(reviewType: ReviewType): string {
  return REVIEW_TYPE_LABELS[reviewType] ?? reviewType;
}

export function getExpectedReviewStages(taskType: TaskType = "DEVELOPMENT"): [ReviewType, ReviewType] {
  if (taskType === "DEVELOPMENT") {
    return ["CODE_REVIEW", "QA_TESTING"];
  }
  return ["RESULT_REVIEW", "ACCEPTANCE_REVIEW"];
}

export interface ReviewStageProgress {
  stages: [ReviewType, ReviewType];
  stage1Passed: boolean;
  stage2Passed: boolean;
  bothPassed: boolean;
  activeStage: ReviewType;
}

/**
 * Menghitung progres sub-tahap IN_REVIEW sejak penolakan (REJECTED) terakhir.
 */
export function getReviewStageStatus(task?: Task | null): ReviewStageProgress {
  const stages = getExpectedReviewStages(task?.taskType ?? "DEVELOPMENT");
  const logs = [...getTaskReviewLogs(task)].sort((a, b) => {
    const ta = new Date(a.reviewedAt || a.createdAt || 0).getTime();
    const tb = new Date(b.reviewedAt || b.createdAt || 0).getTime();
    return ta - tb;
  });

  let stage1Passed = false;
  let stage2Passed = false;

  for (const log of logs) {
    if (log.result === "REJECTED") {
      stage1Passed = false;
      stage2Passed = false;
    } else if (log.result === "PASSED") {
      if (log.reviewType === stages[0]) {
        stage1Passed = true;
      } else if (log.reviewType === stages[1] && stage1Passed) {
        stage2Passed = true;
      }
    }
  }

  const activeStage = !stage1Passed ? stages[0] : stages[1];
  return {
    stages,
    stage1Passed,
    stage2Passed,
    bothPassed: stage1Passed && stage2Passed,
    activeStage,
  };
}

/**
 * Menentukan apakah task berada dalam status REWORK aktif (kembali ke IN_PROGRESS setelah penolakan review).
 */
export function isTaskRework(task?: Task | null): boolean {
  if (!task) return false;
  if (task.isRework) return true;
  if (task.status !== "IN_PROGRESS") return false;
  return getTaskReviewLogs(task).some((log) => log.result === "REJECTED");
}

/**
 * Mengambil nama PIC / Pelaksana tugas secara aman dengan fallback terstandarisasi.
 */
export function getTaskAssigneeName(task?: Task | null): string {
  if (!task) return "Belum Ditugaskan";
  if (task.assigneeName && task.assigneeName.trim()) return task.assigneeName;
  return "Belum Ditugaskan";
}

/**
 * Mengambil nilai actual man-hours sesuai kontrak camelCase (`actualManHours`).
 */
export function getTaskActualManHours(task?: Task | null): number {
  if (!task) return 0;
  return task.actualManHours ?? 0;
}

/**
 * Mengambil timestamp aksi approval (`actionedAt` dari backend) dengan fallback aman.
 */
export function getApprovalTimestamp(approval?: TaskApproval | null): string | null {
  if (!approval) return null;
  return approval.actionedAt ?? approval.createdAt ?? null;
}

/**
 * Peta transisi status Kanban 4 tahap (v1.5):
 * - TODO (fase Siap/RELEASED) -> IN_PROGRESS
 * - IN_PROGRESS -> IN_REVIEW
 * - IN_REVIEW -> IN_PROGRESS (via reject/rework) | DONE (via sign-off)
 * - DONE & CANCELLED bersifat terminal (terkunci permanen)
 */
export const ALLOWED_KANBAN_TRANSITIONS: Record<TaskStatus, readonly TaskStatus[]> = {
  TODO: ["IN_PROGRESS"],
  IN_PROGRESS: ["IN_REVIEW"],
  IN_REVIEW: ["IN_PROGRESS", "DONE"],
  DONE: [],
  CANCELLED: [],
} as const;

export const KANBAN_TRANSITION_ROLES: Partial<
  Record<`${TaskStatus}->${TaskStatus}`, readonly UserRole[]>
> = {
  "TODO->IN_PROGRESS": ["ASSIGNEE", "DEVELOPER", "TECHNICAL_LEAD", "PROJECT_MANAGER"],
  "IN_PROGRESS->IN_REVIEW": ["ASSIGNEE", "DEVELOPER", "TECHNICAL_LEAD", "PROJECT_MANAGER"],
  "IN_REVIEW->IN_PROGRESS": ["TECHNICAL_LEAD", "PROJECT_MANAGER"],
  "IN_REVIEW->DONE": ["PROJECT_MANAGER", "TECHNICAL_LEAD"],
};

export function canTransitionKanbanStatus(from: TaskStatus, to: TaskStatus): boolean {
  if (from === to) return false;
  return ALLOWED_KANBAN_TRANSITIONS[from]?.includes(to) ?? false;
}

export function canRolePerformKanbanTransition(
  role: UserRole | null | undefined,
  from: TaskStatus,
  to: TaskStatus,
  task?: Task | null,
): boolean {
  if (!role || !canTransitionKanbanStatus(from, to)) return false;
  if (role === "TESTER") return false;
  if (from === "TODO" && task && getReleaseState(task) !== "RELEASED") {
    return false;
  }
  const allowedRoles = KANBAN_TRANSITION_ROLES[`${from}->${to}`];
  if (!allowedRoles) return false;
  return allowedRoles.includes(role);
}

/**
 * Menentukan apakah role memiliki minimal satu transisi valid dari status kartu saat ini.
 */
export function canRoleDragKanbanCard(
  role: UserRole | null | undefined,
  status: TaskStatus,
  task?: Task | null,
): boolean {
  if (!role || status === "DONE" || status === "CANCELLED") return false;
  if (role === "TESTER") return false;
  if (status === "TODO" && task && getReleaseState(task) !== "RELEASED") return false;
  if (isExecutorRole(role) && status !== "TODO" && status !== "IN_PROGRESS") return false;
  return ALLOWED_KANBAN_TRANSITIONS[status].some((target) =>
    canRolePerformKanbanTransition(role, status, target, task),
  );
}

export function getKanbanLockHint(
  role: UserRole | null | undefined,
  status: TaskStatus,
  task?: Task | null,
): string | null {
  if (status === "DONE" || status === "CANCELLED") return "Terkunci";
  if (status === "TODO" && task && getReleaseState(task) !== "RELEASED") {
    return "Menunggu Dual-Approval";
  }
  if (canRoleDragKanbanCard(role, status, task)) return null;
  if (role === "TESTER") return "Gunakan Review Modal";
  if (status === "IN_REVIEW") return "Menunggu Review / DoD";
  return "Akses Terbatas";
}

export function getTransitionRejectionReason(
  from: TaskStatus,
  to: TaskStatus,
  role?: UserRole | null,
  task?: Task | null,
): string {
  if (from === "DONE" || from === "CANCELLED") {
    return `Tugas yang telah berstatus ${from} bersifat final dan tidak dapat diubah kembali.`;
  }
  if (from === "TODO" && task && getReleaseState(task) !== "RELEASED") {
    return "Tugas masih pada fase Disusun (DRAFT) dan belum lolos Dual-Approval rilis TL & PM.";
  }
  if (role === "TESTER") {
    return "Peran Tester tidak berwenang memindahkan kolom tugas secara manual. Gunakan modal peninjauan.";
  }
  if (isExecutorRole(role)) {
    if (from === "IN_REVIEW") {
      return "Akses ditolak. Pelaksana tidak berwenang mengubah status tugas yang sedang dalam tahap Ditinjau (IN_REVIEW).";
    }
    if (to === "DONE") {
      return "Hanya peran Technical Lead yang berwenang mengesahkan tugas menjadi Selesai (DONE) melalui otorisasi sign-off.";
    }
  }
  if (!canTransitionKanbanStatus(from, to)) {
    if (from === "TODO" && to !== "IN_PROGRESS") {
      return "Transisi tidak valid. Tugas Belum Dikerjakan (TODO) harus masuk ke Dikerjakan (IN_PROGRESS) terlebih dahulu.";
    }
    if (from === "IN_PROGRESS" && to !== "IN_REVIEW") {
      return "Tugas yang sedang Dikerjakan (IN_PROGRESS) harus diajukan ke Ditinjau (IN_REVIEW) sebelum Selesai.";
    }
    return `Transisi status dari ${from} ke ${to} tidak diizinkan oleh aturan alur kerja 4 tahap.`;
  }

  if (role && !canRolePerformKanbanTransition(role, from, to, task)) {
    return `Akses ditolak. Peran ${role} tidak berwenang memindahkan tugas dari ${from} ke ${to}.`;
  }

  return `Transisi status dari ${from} ke ${to} tidak diizinkan.`;
}

export function canCreateTaskRole(role?: UserRole | null): boolean {
  return role === "TECHNICAL_LEAD" || role === "PROJECT_MANAGER";
}

export function canManageHierarchyRole(role?: UserRole | null): boolean {
  return role === "TECHNICAL_LEAD" || role === "PROJECT_MANAGER";
}

export function canApproveReleaseRole(role?: UserRole | null): boolean {
  return role === "TECHNICAL_LEAD" || role === "PROJECT_MANAGER";
}

export function canRoleSubmitReview(
  role: UserRole | null | undefined,
  reviewType: ReviewType,
  task?: Task | null,
  userId?: string | null,
): boolean {
  if (!role) return false;
  const isStageOne = reviewType === "CODE_REVIEW" || reviewType === "RESULT_REVIEW";
  if (task && userId) {
    const assignedId = isStageOne ? task.reviewerId : task.testerId;
    if (assignedId && assignedId === userId) return true;
  }
  if (role === "TECHNICAL_LEAD" || role === "PROJECT_MANAGER") return true;
  if (role === "TESTER" && !isStageOne) return true;
  return false;
}
