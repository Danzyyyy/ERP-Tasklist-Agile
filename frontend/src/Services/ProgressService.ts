// src/Services/ProgressService.ts
import { apiUtils } from "@/Services/Common/Base";
import { DEFAULT_PROJECT_ID } from "@/Constants/CommonConstant";
import type { ProjectDeliverableResponse, ModuleProgressResponse } from "@/Types/task";

const ProgressService = {
  getDeliverableProgress: async (
    projectId = DEFAULT_PROJECT_ID,
  ): Promise<ProjectDeliverableResponse> => {
    const response = await apiUtils.get<ProjectDeliverableResponse>(
      `/projects/${projectId}/deliverable-progress`,
    );
    return response.data;
  },

  getModuleProgress: async (moduleId: string): Promise<ModuleProgressResponse> => {
    const response = await apiUtils.get<ModuleProgressResponse>(`/modules/${moduleId}/progress`);
    return response.data;
  },
};

export default ProgressService;

