// src/Services/ApprovalService.ts
import { apiUtils } from "@/Services/Common/Base";
import {
  normalizeApproval,
  normalizeApprovalResponse,
  normalizeTask,
} from "@/Services/Common/normalizers";
import type { ApiResponse } from "@/Types/api";
import type { ApprovalPayload, Task, TaskApproval, TaskApprovalResponse } from "@/Types/task";

const ApprovalService = {
  getByTaskId: async (taskId: string): Promise<ApiResponse<TaskApprovalResponse>> => {
    const response = await apiUtils.get<ApiResponse<Record<string, unknown>>>(
      `/tasks/${taskId}/approvals`,
    );
    return {
      ...response.data,
      data: normalizeApprovalResponse(response.data.data || {}),
    };
  },

  submitApproval: async (
    taskId: string,
    payload: ApprovalPayload,
  ): Promise<ApiResponse<{ approval: TaskApproval; task: Task }>> => {
    const response = await apiUtils.post<
      ApiResponse<{ approval: Record<string, unknown>; task: Record<string, unknown> }>
    >(`/tasks/${taskId}/approvals`, payload);
    return {
      ...response.data,
      data: {
        approval: normalizeApproval(response.data.data?.approval || {}),
        task: normalizeTask(response.data.data?.task || {}),
      },
    };
  },
};

export default ApprovalService;
