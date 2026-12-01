// src/Types/api.ts

export interface ApiResponse<T = unknown> {
  success: boolean;
  status?: "success" | "error" | "warning" | string;
  code?: string | null;
  traceId?: string | null;
  message?: string | null;
  data: T;
  meta?: Record<string, unknown>;
}

export interface PaginationMeta {
  projectId?: string;
  total: number;
  page: number;
  limit: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: PaginationMeta;
}

export interface ApiValidationError {
  message: string;
  validationErrors?: Record<string, string>;
  allErrors?: string[];
  status: 422;
  code?: string;
  traceId?: string;
  isValidationError: true;
}

export interface DependencyWarningItem {
  dependencyId: string;
  prerequisiteTaskId: string;
  taskCode: string;
  title: string;
  status: string;
  dependencyType: "HARD_BLOCK" | "WARNING";
}

export interface ApiDependencyConflictError {
  message: string;
  status: 409;
  code: string;
  requiresConfirmation: boolean;
  warnings: DependencyWarningItem[];
  isDependencyConflict: true;
}

export interface StructuredApiError {
  message: string;
  status: number;
  code?: string;
  traceId?: string;
  validationErrors?: Record<string, string>;
  allErrors?: string[];
  isUpstreamUnavailable?: boolean;
  isApiError: true;
}
