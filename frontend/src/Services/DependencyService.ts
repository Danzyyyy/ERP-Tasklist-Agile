// src/Services/DependencyService.ts
import { apiUtils } from "@/Services/Common/Base";
import type { ApiResponse } from "@/Types/api";

export type DependencyType = "HARD_BLOCK" | "WARNING";

export interface TaskDependencyItem {
  id: string;
  task_id: string;
  prerequisite_task_id: string;
  dependency_type: DependencyType;
  prerequisite_task?: {
    id: string;
    task_code: string;
    title: string;
    status: string;
  };
}

const DependencyService = {
  getAll: async (taskId: string): Promise<ApiResponse<TaskDependencyItem[]>> => {
    const response = await apiUtils.get<ApiResponse<TaskDependencyItem[]>>(
      `/tasks/${taskId}/dependencies`,
    );
    return response.data;
  },

  create: async (
    taskId: string,
    payload: { prerequisite_task_id: string; dependency_type: DependencyType },
  ): Promise<ApiResponse<TaskDependencyItem>> => {
    const response = await apiUtils.post<ApiResponse<TaskDependencyItem>>(
      `/tasks/${taskId}/dependencies`,
      payload,
    );
    return response.data;
  },

  remove: async (taskId: string, dependencyId: string): Promise<ApiResponse<null>> => {
    const response = await apiUtils.delete<ApiResponse<null>>(
      `/tasks/${taskId}/dependencies/${dependencyId}`,
    );
    return response.data;
  },
};

export default DependencyService;
