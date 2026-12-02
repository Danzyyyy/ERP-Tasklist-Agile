// src/Services/ProjectService.ts
import { apiUtils } from "@/Services/Common/Base";
import {
  normalizeExecutionReadiness,
  normalizePlanningReferences,
  normalizeProject,
} from "@/Services/Common/normalizers";
import type { ApiResponse } from "@/Types/api";
import type {
  ExecutionReadiness,
  PlanningReferences,
  ProjectGuardResponse,
  ProjectItem,
  ProjectQueryParams,
} from "@/Types/task";

const ProjectService = {
  getAll: async (params?: ProjectQueryParams): Promise<ApiResponse<ProjectItem[]>> => {
    const response = await apiUtils.get<ApiResponse<Record<string, unknown>[]>>("/projects", { params });
    return {
      ...response.data,
      data: Array.isArray(response.data.data) ? response.data.data.map(normalizeProject) : [],
    };
  },

  getById: async (projectId: string): Promise<ApiResponse<ProjectItem>> => {
    const response = await apiUtils.get<ApiResponse<Record<string, unknown>>>(`/projects/${projectId}`);
    return {
      ...response.data,
      data: normalizeProject(response.data.data || {}),
    };
  },

  getGuard: async (projectId: string): Promise<ProjectGuardResponse> => {
    const response = await apiUtils.get<ProjectGuardResponse>(`/projects/${projectId}/guard`);
    return response.data;
  },

  getExecutionReadiness: async (projectId: string): Promise<ApiResponse<ExecutionReadiness>> => {
    const response = await apiUtils.get<ApiResponse<Record<string, unknown>>>(
      `/projects/${projectId}/execution-readiness`,
    );
    return {
      ...response.data,
      data: normalizeExecutionReadiness(response.data.data || {}),
    };
  },

  getPlanningReferences: async (projectId: string): Promise<ApiResponse<PlanningReferences>> => {
    const response = await apiUtils.get<ApiResponse<Record<string, unknown>>>(
      `/projects/${projectId}/planning-references`,
    );
    return {
      ...response.data,
      data: normalizePlanningReferences(response.data.data || {}),
    };
  },
};

export default ProjectService;
