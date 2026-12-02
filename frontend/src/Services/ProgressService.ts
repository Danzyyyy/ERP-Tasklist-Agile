// src/Services/ProgressService.ts
import { apiUtils } from "@/Services/Common/Base";
import { normalizeDeliverableProgress } from "@/Services/Common/normalizers";
import { DEFAULT_PROJECT_ID } from "@/Constants/CommonConstant";
import type { ApiResponse } from "@/Types/api";
import type { DeliverableProgress } from "@/Types/task";

const ProgressService = {
  getDeliverableProgress: async (
    projectId = DEFAULT_PROJECT_ID,
  ): Promise<ApiResponse<DeliverableProgress>> => {
    const response = await apiUtils.get<ApiResponse<Record<string, unknown>>>(
      `/projects/${projectId}/deliverable-progress`,
    );
    return {
      ...response.data,
      data: normalizeDeliverableProgress(response.data.data || {}),
    };
  },

  getModuleProgress: async (moduleId: string): Promise<ApiResponse<DeliverableProgress>> => {
    const response = await apiUtils.get<ApiResponse<Record<string, unknown>>>(
      `/modules/${moduleId}/progress`,
    );
    return {
      ...response.data,
      data: normalizeDeliverableProgress(response.data.data || {}),
    };
  },
};

export default ProgressService;
