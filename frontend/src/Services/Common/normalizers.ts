// src/Services/Common/normalizers.ts
import type {
  ComplexityWeight,
  DeliverableProgress,
  DependencyType,
  ExecutionReadiness,
  Feature,
  Module,
  ModuleDeliverableBreakdown,
  PlanningReferences,
  ProjectItem,
  ReleaseState,
  ReviewResult,
  ReviewType,
  Task,
  TaskApproval,
  TaskApprovalResponse,
  TaskChangeLog,
  TaskDependencyItem,
  TaskPmChecklist,
  TaskReviewLog,
  TaskStatus,
  TaskType,
} from "@/Types/task";

type RawRecord = Record<string, any>;

function pick<T>(raw: RawRecord | null | undefined, camelKey: string, altKey?: string, fallback?: T): T {
  if (!raw) return fallback as T;
  if (raw[camelKey] !== undefined) return raw[camelKey] as T;
  if (altKey && raw[altKey] !== undefined) return raw[altKey] as T;
  return fallback as T;
}

function toNumber(val: unknown, fallback = 0): number {
  if (val === null || val === undefined || val === "") return fallback;
  const num = Number(val);
  return Number.isFinite(num) ? num : fallback;
}

export function normalizeApproval(raw: RawRecord): TaskApproval {
  return {
    id: String(raw.id ?? ""),
    taskId: String(pick(raw, "taskId", "task_id", "")),
    role: raw.role,
    status: raw.status,
    approverId: pick(raw, "approverId", "approver_id", null),
    approverName: pick(raw, "approverName", "approver_name", null),
    notes: raw.notes ?? null,
    actionedAt: pick(raw, "actionedAt", "actioned_at", null) ?? pick(raw, "approvedAt", "approved_at", null),
    createdAt: pick(raw, "createdAt", "created_at", null),
    updatedAt: pick(raw, "updatedAt", "updated_at", null),
  };
}

export function normalizeReviewLog(raw: RawRecord): TaskReviewLog {
  return {
    id: String(raw.id ?? ""),
    taskId: String(pick(raw, "taskId", "task_id", "")),
    reviewType: pick<ReviewType>(raw, "reviewType", "review_type", "CODE_REVIEW"),
    result: (raw.result ?? "PASSED") as ReviewResult,
    reviewerId: pick(raw, "reviewerId", "reviewer_id", null),
    reviewerName: pick(raw, "reviewerName", "reviewer_name", null),
    notes: raw.notes ?? null,
    reviewedAt: pick(raw, "reviewedAt", "reviewed_at", null),
    createdAt: String(pick(raw, "createdAt", "created_at", "")),
  };
}

export function normalizePmChecklist(raw: RawRecord): TaskPmChecklist {
  return {
    id: String(raw.id ?? ""),
    taskId: String(pick(raw, "taskId", "task_id", "")),
    itemKey: String(pick(raw, "itemKey", "item_key", "")),
    label: String(raw.label ?? ""),
    isChecked: Boolean(pick(raw, "isChecked", "is_checked", false)),
    checkedBy: pick(raw, "checkedBy", "checked_by", null),
    checkedAt: pick(raw, "checkedAt", "checked_at", null),
    notes: raw.notes ?? null,
    createdAt: pick(raw, "createdAt", "created_at", null),
    updatedAt: pick(raw, "updatedAt", "updated_at", null),
  };
}

export function normalizeDependency(raw: RawRecord): TaskDependencyItem {
  const rawPrereq = raw.prerequisiteTask ?? raw.prerequisite_task;
  return {
    id: String(raw.id ?? ""),
    taskId: String(pick(raw, "taskId", "task_id", "")),
    prerequisiteTaskId: String(pick(raw, "prerequisiteTaskId", "prerequisite_task_id", "")),
    dependencyType: pick<DependencyType>(raw, "dependencyType", "dependency_type", "HARD_BLOCK"),
    prerequisiteTask: rawPrereq
      ? {
          id: String(rawPrereq.id ?? ""),
          taskCode: String(pick(rawPrereq, "taskCode", "task_code", "")),
          title: String(rawPrereq.title ?? ""),
          status: (rawPrereq.status ?? "TODO") as TaskStatus,
        }
      : null,
    createdAt: pick(raw, "createdAt", "created_at", null),
    updatedAt: pick(raw, "updatedAt", "updated_at", null),
  };
}

export function normalizeChangeLog(raw: RawRecord): TaskChangeLog {
  return {
    id: String(raw.id ?? ""),
    taskId: String(pick(raw, "taskId", "task_id", "")),
    actionType: String(pick(raw, "actionType", "action_type", "ACTIVE_CHANGE")),
    momReferenceId: pick(raw, "momReferenceId", "mom_reference_id", null),
    reason: raw.reason ?? null,
    oldValues: pick(raw, "oldValues", "old_values", null),
    newValues: pick(raw, "newValues", "new_values", null),
    changedById: pick(raw, "changedById", "changed_by_id", null),
    changedByName: pick(raw, "changedByName", "changed_by_name", null),
    createdAt: String(pick(raw, "createdAt", "created_at", "")),
  };
}

export function normalizeFeature(raw: RawRecord): Feature {
  const rawTasks = Array.isArray(raw.tasks) ? raw.tasks : undefined;
  return {
    id: String(raw.id ?? ""),
    moduleId: String(pick(raw, "moduleId", "module_id", "")),
    code: String(raw.code ?? ""),
    name: String(raw.name ?? ""),
    description: raw.description ?? null,
    tasks: rawTasks ? rawTasks.map(normalizeTask) : undefined,
    createdAt: pick(raw, "createdAt", "created_at", null),
    updatedAt: pick(raw, "updatedAt", "updated_at", null),
  };
}

export function normalizeModule(raw: RawRecord): Module {
  const rawFeatures = Array.isArray(raw.features) ? raw.features : undefined;
  const rawTasks = Array.isArray(raw.tasks) ? raw.tasks : undefined;

  return {
    id: String(raw.id ?? ""),
    projectId: String(pick(raw, "projectId", "project_id", "")),
    code: String(raw.code ?? ""),
    name: String(raw.name ?? raw.title ?? ""),
    description: raw.description ?? null,
    targetDeadline: pick(raw, "targetDeadline", "target_deadline", null),
    baselineId: pick(raw, "baselineId", "baseline_id", null),
    baselineItemId: pick(raw, "baselineItemId", "baseline_item_id", null),
    baselineItemType: pick(raw, "baselineItemType", "baseline_item_type", null),
    features: rawFeatures ? rawFeatures.map(normalizeFeature) : undefined,
    tasks: rawTasks ? rawTasks.map(normalizeTask) : undefined,
    createdAt: pick(raw, "createdAt", "created_at", null),
    updatedAt: pick(raw, "updatedAt", "updated_at", null),
  };
}

function deriveReleaseState(raw: RawRecord, approvals?: TaskApproval[]): ReleaseState {
  if (raw.releaseState === "DRAFT" || raw.releaseState === "RELEASED" || raw.releaseState === "REJECTED") {
    return raw.releaseState;
  }
  if (!approvals || approvals.length === 0) return "DRAFT";
  if (approvals.some((a) => a.status === "REJECTED")) return "REJECTED";
  const tlOk = approvals.some((a) => a.role === "TECHNICAL_LEAD" && a.status === "APPROVED");
  const pmOk = approvals.some((a) => a.role === "PROJECT_MANAGER" && a.status === "APPROVED");
  return tlOk && pmOk ? "RELEASED" : "DRAFT";
}

export function normalizeTask(raw: RawRecord): Task {
  const rawApprovals = Array.isArray(raw.approvals) ? raw.approvals.map(normalizeApproval) : undefined;
  const rawReviewLogs = raw.reviewLogs ?? raw.review_logs;
  const rawChecklists = raw.pmChecklists ?? raw.pm_checklists;
  const rawDeps = Array.isArray(raw.dependencies) ? raw.dependencies.map(normalizeDependency) : undefined;
  const rawChangeLogs = raw.changeLogs ?? raw.change_logs;

  const mod = raw.module ? normalizeModule(raw.module) : null;
  const feat = raw.feature ? normalizeFeature(raw.feature) : null;

  const actualRaw = pick<unknown>(raw, "actualManHours", "actual_man_hours", null);

  return {
    id: String(raw.id ?? raw.taskId ?? ""),
    projectId: pick(raw, "projectId", "project_id", mod?.projectId ?? null),
    moduleId: String(pick(raw, "moduleId", "module_id", mod?.id ?? "")),
    moduleCode: pick(raw, "moduleCode", "module_code", mod?.code ?? null),
    moduleName: pick(raw, "moduleName", "module_name", mod?.name ?? null),
    featureId: pick(raw, "featureId", "feature_id", feat?.id ?? null),
    featureCode: pick(raw, "featureCode", "feature_code", feat?.code ?? null),
    featureName: pick(raw, "featureName", "feature_name", feat?.name ?? null),
    weeklyCycleId: pick(raw, "weeklyCycleId", "weekly_cycle_id", null),
    taskCode: String(pick(raw, "taskCode", "task_code", "")),
    title: String(raw.title ?? ""),
    description: raw.description ?? null,
    taskType: pick<TaskType>(raw, "taskType", "task_type", "DEVELOPMENT"),
    complexityWeight: pick<ComplexityWeight>(raw, "complexityWeight", "complexity_weight", "MEDIUM"),
    estimatedManHours: toNumber(pick(raw, "estimatedManHours", "estimated_man_hours", 0), 0),
    actualManHours: actualRaw !== null && actualRaw !== undefined ? toNumber(actualRaw, 0) : null,
    targetDeadline: String(pick(raw, "targetDeadline", "target_deadline", "")),
    startedAt: pick(raw, "startedAt", "started_at", null),
    completedAt: pick(raw, "completedAt", "completed_at", null),
    status: (raw.status ?? "TODO") as TaskStatus,
    releaseState: deriveReleaseState(raw, rawApprovals),
    isRework: Boolean(pick(raw, "isRework", "is_rework", raw.rework ?? false)),
    rolloverCount: toNumber(pick(raw, "rolloverCount", "rollover_count", 0), 0),
    assigneeId: pick(raw, "assigneeId", "assignee_id", null),
    assigneeName: pick(raw, "assigneeName", "assignee_name", null),
    reviewerId: pick(raw, "reviewerId", "reviewer_id", null),
    reviewerName: pick(raw, "reviewerName", "reviewer_name", null),
    testerId: pick(raw, "testerId", "tester_id", null),
    testerName: pick(raw, "testerName", "tester_name", null),
    isPmVerified: Boolean(pick(raw, "isPmVerified", "is_pm_verified", false)),
    pmVerifiedBy: pick(raw, "pmVerifiedBy", "pm_verified_by", null),
    pmVerifiedAt: pick(raw, "pmVerifiedAt", "pm_verified_at", null),
    isTlSigned: Boolean(pick(raw, "isTlSigned", "is_tl_signed", false)),
    tlSignedBy: pick(raw, "tlSignedBy", "tl_signed_by", null),
    tlSignedAt: pick(raw, "tlSignedAt", "tl_signed_at", null),
    createdBy: pick(raw, "createdBy", "created_by", null),
    createdAt: String(pick(raw, "createdAt", "created_at", "")),
    updatedAt: String(pick(raw, "updatedAt", "updated_at", "")),
    module: mod,
    feature: feat,
    approvals: rawApprovals,
    reviewLogs: Array.isArray(rawReviewLogs) ? rawReviewLogs.map(normalizeReviewLog) : undefined,
    pmChecklists: Array.isArray(rawChecklists) ? rawChecklists.map(normalizePmChecklist) : undefined,
    dependencies: rawDeps,
    changeLogs: Array.isArray(rawChangeLogs) ? rawChangeLogs.map(normalizeChangeLog) : undefined,
  };
}

export function normalizeApprovalResponse(raw: RawRecord): TaskApprovalResponse {
  return {
    taskId: String(pick(raw, "taskId", "task_id", "")),
    taskTitle: String(pick(raw, "taskTitle", "task_title", "")),
    taskStatus: String(pick(raw, "taskStatus", "task_status", "TODO")),
    releaseState: raw.releaseState,
    approvals: Array.isArray(raw.approvals) ? raw.approvals.map(normalizeApproval) : [],
  };
}

export function normalizeModuleBreakdown(raw: RawRecord): ModuleDeliverableBreakdown {
  return {
    moduleId: String(pick(raw, "moduleId", "module_id", "")),
    moduleCode: String(pick(raw, "moduleCode", "module_code", "")),
    moduleName: String(pick(raw, "moduleName", "module_name", "")),
    totalTasks: toNumber(raw.totalTasks, 0),
    completedTasks: toNumber(raw.completedTasks, 0),
    cancelledTasks: toNumber(raw.cancelledTasks, 0),
    totalEstimatedManHours: toNumber(raw.totalEstimatedManHours, 0),
    completedManHours: toNumber(raw.completedManHours, 0),
    progressPercentage: toNumber(raw.progressPercentage, 0),
  };
}

export function normalizeDeliverableProgress(raw: RawRecord): DeliverableProgress {
  const breakdown = Array.isArray(raw.moduleBreakdown)
    ? raw.moduleBreakdown.map(normalizeModuleBreakdown)
    : [];

  return {
    projectId: String(pick(raw, "projectId", "project_id", "")),
    totalTasks: toNumber(raw.totalTasks, 0),
    completedTasks: toNumber(raw.completedTasks, 0),
    cancelledTasks: toNumber(raw.cancelledTasks, 0),
    totalEstimatedManHours: toNumber(raw.totalEstimatedManHours, 0),
    completedManHours: toNumber(raw.completedManHours, 0),
    progressPercentage: toNumber(raw.progressPercentage, 0),
    moduleBreakdown: breakdown,
  };
}

export function normalizeProject(raw: RawRecord): ProjectItem {
  return {
    projectId: String(raw.projectId ?? raw.id ?? ""),
    canonicalCode: String(raw.canonicalCode ?? ""),
    projectName: String(raw.projectName ?? raw.name ?? ""),
    clientId: String(raw.clientId ?? ""),
    clientName: String(raw.clientName ?? ""),
    amEmployeeId: raw.amEmployeeId ?? null,
    amName: raw.amName ?? null,
    pmEmployeeId: raw.pmEmployeeId ?? null,
    pmName: raw.pmName ?? null,
    startDate: raw.startDate ?? null,
    targetEndDate: raw.targetEndDate ?? null,
    documentsComplete: Boolean(raw.documentsComplete),
    poReceived: Boolean(raw.poReceived),
    status: String(raw.status ?? ""),
    active: raw.active,
    moduleCount: toNumber(raw.moduleCount, 0),
    taskCount: toNumber(raw.taskCount, 0),
    source: raw.source,
  };
}

export function normalizeExecutionReadiness(raw: RawRecord): ExecutionReadiness {
  const rawBaseline =
    raw.baseline && typeof raw.baseline === "object" ? (raw.baseline as RawRecord) : null;
  const rawBaselineId =
    raw.baselineId ?? raw.baseline_id ?? rawBaseline?.baselineId ?? rawBaseline?.id ?? null;
  const rawBaselineVersion =
    raw.baselineVersion ??
    raw.baseline_version ??
    rawBaseline?.baselineVersion ??
    rawBaseline?.version ??
    null;
  const parsedBaselineVersion =
    rawBaselineVersion !== null && rawBaselineVersion !== undefined && rawBaselineVersion !== ""
      ? Number(rawBaselineVersion)
      : NaN;

  return {
    projectId: String(raw.projectId ?? raw.project_id ?? ""),
    kickoffId: raw.kickoffId ?? raw.kickoff_id ?? null,
    momId: raw.momId ?? raw.mom_id ?? null,
    baselineId:
      rawBaselineId !== null && rawBaselineId !== undefined && String(rawBaselineId).trim() !== ""
        ? String(rawBaselineId)
        : null,
    baselineVersion: Number.isFinite(parsedBaselineVersion) ? parsedBaselineVersion : null,
    status: String(raw.status ?? ""),
    completedAt: raw.completedAt ?? raw.completed_at ?? null,
    readyForExecution: Boolean(raw.readyForExecution ?? raw.ready_for_execution),
    source: raw.source,
  };
}

export function normalizePlanningReferences(raw: RawRecord): PlanningReferences {
  return {
    projectId: String(raw.projectId ?? ""),
    baselineId: String(raw.baselineId ?? ""),
    baselineVersion: toNumber(raw.baselineVersion, 1),
    approvedAt: raw.approvedAt ?? null,
    planId: raw.planId ?? null,
    baselineItems: Array.isArray(raw.baselineItems)
      ? raw.baselineItems.map((item: RawRecord) => ({
          baselineItemId: String(item.baselineItemId ?? ""),
          name: String(item.name ?? ""),
          type: String(item.type ?? "SCOPE"),
        }))
      : [],
    targetProgress: Array.isArray(raw.targetProgress) ? raw.targetProgress : undefined,
  };
}
