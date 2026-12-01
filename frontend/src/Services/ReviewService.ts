// src/Services/ReviewService.ts
import { apiUtils } from "@/Services/Common/Base";
import { normalizeReviewLog, normalizeTask } from "@/Services/Common/normalizers";
import type { ApiResponse } from "@/Types/api";
import type { PmChecklistItemKey, SubmitReviewPayload, Task, TaskReviewLog } from "@/Types/task";

export type PmChecklistPayload = Record<PmChecklistItemKey, boolean>;

const ReviewService = {
  submitReview: async (
    taskId: string,
    payload: SubmitReviewPayload,
  ): Promise<ApiResponse<{ log: TaskReviewLog; task: Task }>> => {
    const response = await apiUtils.post<
      ApiResponse<{ log: Record<string, unknown>; task: Record<string, unknown> }>
    >(`/tasks/${taskId}/reviews`, payload);
    return {
      ...response.data,
      data: {
        log: normalizeReviewLog(response.data.data?.log || {}),
        task: normalizeTask(response.data.data?.task || {}),
      },
    };
  },

  pmVerify: async (taskId: string, checklist?: PmChecklistPayload): Promise<ApiResponse<Task>> => {
    const response = await apiUtils.patch<ApiResponse<Record<string, unknown>>>(
      `/tasks/${taskId}/pm-verify`,
      checklist ? { checklist } : undefined,
    );
    return {
      ...response.data,
      data: normalizeTask(response.data.data || {}),
    };
  },

  tlSignoff: async (taskId: string): Promise<ApiResponse<Task>> => {
    const response = await apiUtils.patch<ApiResponse<Record<string, unknown>>>(
      `/tasks/${taskId}/tl-signoff`,
    );
    return {
      ...response.data,
      data: normalizeTask(response.data.data || {}),
    };
  },
};

export default ReviewService;
