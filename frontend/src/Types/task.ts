// src/Types/task.ts

export type ComplexityWeight = "LOW" | "MEDIUM" | "HIGH";

export type TaskType = "DEVELOPMENT" | "OPERATIONAL" | "ADMINISTRATIVE" | "OTHER";

// Keep existing statuses until F-03 while ensuring TaskStatus supports all values cleanly
export type TaskStatus =
  | "DRAFT"
  | "RELEASED"
  | "DEVELOPMENT"
  | "CODE_REVIEW"
  | "TESTING"
  | "TODO"
  | "IN_PROGRESS"
  | "IN_REVIEW"
  | "DONE"
  | "CANCELLED";

export type ReleaseState = "DRAFT" | "RELEASED" | "REJECTED";

export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";

export type ReviewType =
  | "CODE_REVIEW"
  | "QA_TESTING"
  | "TESTING"
  | "RESULT_REVIEW"
  | "ACCEPTANCE_REVIEW";

export type ReviewResult = "PASSED" | "REJECTED";

export type DependencyType = "HARD_BLOCK" | "WARNING";

export type PmChecklistItemKey =
  | "DELIVERABLE_MATCHES_SCOPE"
  | "REVIEW_AND_TEST_PASSED"
  | "DOCUMENTATION_AND_HANDOVER_READY";

export interface TaskApproval {
  id: string;
  taskId: string;
  role: "TECHNICAL_LEAD" | "PROJECT_MANAGER";
  status: ApprovalStatus;
  approverId?: string | null;
  approverName?: string | null;
  notes?: string | null;
  actionedAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface TaskReviewLog {
  id: string;
  taskId: string;
  reviewType: ReviewType;
  result: ReviewResult;
  reviewerId?: string | null;
  reviewerName?: string | null;
  notes?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
}

export interface TaskPmChecklist {
  id: string;
  taskId: string;
  itemKey: PmChecklistItemKey | string;
  label: string;
  isChecked: boolean;
  checkedBy?: string | null;
  checkedAt?: string | null;
  notes?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface PrerequisiteTaskSummary {
  id: string;
  taskCode: string;
  title: string;
  status: TaskStatus;
}

export interface TaskDependencyItem {
  id: string;
  taskId: string;
  prerequisiteTaskId: string;
  dependencyType: DependencyType;
  prerequisiteTask?: PrerequisiteTaskSummary | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface TaskChangeLog {
  id: string;
  taskId: string;
  actionType: "ROLLOVER" | "RETURN_TO_BACKLOG" | "ACTIVE_CHANGE" | "CANCELLED" | string;
  momReferenceId?: string | null;
  reason?: string | null;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  changedById?: string | null;
  changedByName?: string | null;
  createdAt: string;
}

export interface Feature {
  id: string;
  moduleId: string;
  code: string;
  name: string;
  description?: string | null;
  tasks?: Task[];
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface Module {
  id: string;
  projectId: string;
  code: string;
  name: string;
  description?: string | null;
  targetDeadline?: string | null;
  baselineId?: string | null;
  baselineItemId?: string | null;
  baselineItemType?: string | null;
  features?: Feature[];
  tasks?: Task[];
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface Task {
  id: string;
  projectId?: string | null;
  moduleId: string;
  moduleCode?: string | null;
  moduleName?: string | null;
  featureId?: string | null;
  featureCode?: string | null;
  featureName?: string | null;
  weeklyCycleId?: string | null;
  taskCode: string;
  title: string;
  description?: string | null;
  taskType: TaskType;
  complexityWeight: ComplexityWeight;
  estimatedManHours: number;
  actualManHours?: number | null;
  targetDeadline: string;
  startedAt?: string | null;
  completedAt?: string | null;
  status: TaskStatus;
  releaseState: ReleaseState;
  isRework: boolean;
  rolloverCount: number;
  assigneeId?: string | null;
  assigneeName?: string | null;
  reviewerId?: string | null;
  reviewerName?: string | null;
  testerId?: string | null;
  testerName?: string | null;
  isPmVerified: boolean;
  pmVerifiedBy?: string | null;
  pmVerifiedAt?: string | null;
  isTlSigned: boolean;
  tlSignedBy?: string | null;
  tlSignedAt?: string | null;
  createdBy?: string | null;
  createdAt: string;
  updatedAt: string;

  // Relations (all normalized to camelCase)
  module?: Module | null;
  feature?: Feature | null;
  approvals?: TaskApproval[];
  reviewLogs?: TaskReviewLog[];
  pmChecklists?: TaskPmChecklist[];
  dependencies?: TaskDependencyItem[];
  changeLogs?: TaskChangeLog[];
}

export interface ModuleDeliverableBreakdown {
  moduleId: string;
  moduleCode: string;
  moduleName: string;
  totalTasks: number;
  completedTasks: number;
  cancelledTasks: number;
  totalEstimatedManHours: number;
  completedManHours: number;
  progressPercentage: number;
}

export interface DeliverableProgress {
  projectId: string;
  totalTasks: number;
  completedTasks: number;
  cancelledTasks: number;
  totalEstimatedManHours: number;
  completedManHours: number;
  progressPercentage: number;
  moduleBreakdown: ModuleDeliverableBreakdown[];
}

export interface TaskQueryParams {
  status?: string;
  module_id?: string;
  feature_id?: string;
  search?: string;
}

export interface ProjectTaskQueryParams {
  status?: string;
  taskType?: TaskType;
  moduleId?: string;
  page?: number;
  limit?: number;
}

export interface ModuleQueryParams {
  project_id?: string;
}

export interface ApprovalPayload {
  status: "APPROVED" | "REJECTED";
  notes?: string;
}

export interface TaskApprovalResponse {
  taskId: string;
  taskTitle: string;
  taskStatus: TaskStatus | string;
  releaseState?: ReleaseState;
  approvals: TaskApproval[];
}

export interface SubmitReviewPayload {
  review_type: ReviewType;
  result: ReviewResult;
  notes?: string;
}

export interface ProjectDeliverableResponse {
  status: string;
  message?: string;
  data: DeliverableProgress;
}

export interface ModuleProgressResponse {
  status: string;
  message?: string;
  data: DeliverableProgress;
}

export interface ProjectItem {
  projectId: string;
  canonicalCode: string;
  projectName: string;
  clientId: string;
  clientName: string;
  amEmployeeId?: string | null;
  amName?: string | null;
  pmEmployeeId?: string | null;
  pmName?: string | null;
  startDate?: string | null;
  targetEndDate?: string | null;
  documentsComplete: boolean;
  poReceived: boolean;
  status: string;
  active?: boolean;
  moduleCount: number;
  taskCount: number;
  source?: string;
}

export interface ProjectQueryParams {
  status?: string;
  q?: string;
  page?: number;
  limit?: number;
}

export interface ProjectGuardResponse {
  status: string;
  code?: string | null;
  projectId: string;
  allowed: boolean;
  projectStatus: string;
  message: string;
  data?: unknown;
}

export interface ExecutionReadiness {
  projectId: string;
  kickoffId?: string | null;
  momId?: string | null;
  status: string;
  completedAt?: string | null;
  readyForExecution: boolean;
  source?: string;
}

export interface BaselineItem {
  baselineItemId: string;
  name: string;
  type: "SCOPE" | "TIMELINE" | string;
}

export interface PlanningReferences {
  projectId: string;
  baselineId: string;
  baselineVersion: number;
  approvedAt?: string | null;
  planId?: string | null;
  baselineItems: BaselineItem[];
  targetProgress?: Array<{ date: string; progress: number }>;
}
