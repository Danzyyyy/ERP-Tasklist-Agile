// src/Services/TaskService.ts
import { apiUtils } from "@/Services/Common/Base";
import { normalizeModule, normalizeTask } from "@/Services/Common/normalizers";
import { DEFAULT_PROJECT_ID } from "@/Constants/CommonConstant";
import type { ApiResponse, PaginationMeta } from "@/Types/api";
import type {
  Module,
  ProjectTaskQueryParams,
  Task,
  TaskQueryParams,
  TaskStatus,
} from "@/Types/task";
import type { CreateTaskOutput } from "@/Schemas/TaskSchema";

const TaskService = {
  getAll: async (params: TaskQueryParams = {}): Promise<ApiResponse<Task[]>> => {
    const response = await apiUtils.get<ApiResponse<Record<string, unknown>[]>>("/tasks", { params });
    return {
      ...response.data,
      data: Array.isArray(response.data.data) ? response.data.data.map(normalizeTask) : [],
    };
  },

  getProjectTasks: async (
    projectId = DEFAULT_PROJECT_ID,
    params: ProjectTaskQueryParams = {},
  ): Promise<ApiResponse<Task[]> & { meta?: PaginationMeta }> => {
    const response = await apiUtils.get<ApiResponse<Record<string, unknown>[]> & { meta?: PaginationMeta }>(
      `/projects/${projectId}/tasks`,
      { params },
    );
    return {
      ...response.data,
      data: Array.isArray(response.data.data) ? response.data.data.map(normalizeTask) : [],
    };
  },

  getHierarchy: async (projectId = DEFAULT_PROJECT_ID): Promise<ApiResponse<Module[]>> => {
    const response = await apiUtils.get<ApiResponse<Record<string, unknown>[]>>("/tasks/hierarchy", {
      params: { project_id: projectId },
    });
    return {
      ...response.data,
      data: Array.isArray(response.data.data) ? response.data.data.map(normalizeModule) : [],
    };
  },

  getById: async (id: string): Promise<ApiResponse<Task>> => {
    const response = await apiUtils.get<ApiResponse<Record<string, unknown>>>(`/tasks/${id}`);
    return {
      ...response.data,
      data: normalizeTask(response.data.data || {}),
    };
  },

  create: async (payload: CreateTaskOutput): Promise<ApiResponse<Task>> => {
    const response = await apiUtils.post<ApiResponse<Record<string, unknown>>>("/tasks", payload);
    return {
      ...response.data,
      data: normalizeTask(response.data.data || {}),
    };
  },

  updateStatus: async (
    id: string,
    status: TaskStatus,
    assigneeId?: string | null,
    assigneeName?: string | null,
    confirmWarnings?: boolean,
  ): Promise<ApiResponse<Task>> => {
    const response = await apiUtils.patch<ApiResponse<Record<string, unknown>>>(`/tasks/${id}/status`, {
      status,
      assignee_id: assigneeId,
      assignee_name: assigneeName,
      confirm_warnings: confirmWarnings,
    });
    return {
      ...response.data,
      data: normalizeTask(response.data.data || {}),
    };
  },

  assign: async (
    id: string,
    payload: {
      assigneeId?: string | null;
      assigneeName?: string | null;
      reviewerId?: string | null;
      reviewerName?: string | null;
      testerId?: string | null;
      testerName?: string | null;
    },
  ): Promise<ApiResponse<Task>> => {
    const response = await apiUtils.patch<ApiResponse<Record<string, unknown>>>(`/tasks/${id}/assign`, {
      assignee_id: payload.assigneeId,
      assignee_name: payload.assigneeName,
      reviewer_id: payload.reviewerId,
      reviewer_name: payload.reviewerName,
      tester_id: payload.testerId,
      tester_name: payload.testerName,
    });
    return {
      ...response.data,
      data: normalizeTask(response.data.data || {}),
    };
  },
};

export default TaskService;
