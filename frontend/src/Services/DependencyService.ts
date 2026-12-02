// src/Services/DependencyService.ts
import { apiUtils } from "@/Services/Common/Base";
import { normalizeDependency } from "@/Services/Common/normalizers";
import type { ApiResponse } from "@/Types/api";
import type { DependencyType, TaskDependencyItem } from "@/Types/task";

export type { DependencyType, TaskDependencyItem };

const DependencyService = {
  getAll: async (taskId: string): Promise<ApiResponse<TaskDependencyItem[]>> => {
    const response = await apiUtils.get<ApiResponse<Record<string, unknown>[]>>(
      `/tasks/${taskId}/dependencies`,
    );
    return {
      ...response.data,
      data: Array.isArray(response.data.data) ? response.data.data.map(normalizeDependency) : [],
    };
  },

  create: async (
    taskId: string,
    payload: { prerequisiteTaskId: string; dependencyType: DependencyType },
  ): Promise<ApiResponse<TaskDependencyItem>> => {
    const response = await apiUtils.post<ApiResponse<Record<string, unknown>>>(
      `/tasks/${taskId}/dependencies`,
      {
        prerequisite_task_id: payload.prerequisiteTaskId,
        dependency_type: payload.dependencyType,
      },
    );
    return {
      ...response.data,
      data: normalizeDependency(response.data.data || {}),
    };
  },

  remove: async (taskId: string, dependencyId: string): Promise<ApiResponse<null>> => {
    const response = await apiUtils.delete<ApiResponse<null>>(
      `/tasks/${taskId}/dependencies/${dependencyId}`,
    );
    return response.data;
  },
};

export default DependencyService;
