// src/Services/ModuleService.ts
import { apiUtils } from "@/Services/Common/Base";
import { DEFAULT_PROJECT_ID } from "@/Constants/CommonConstant";
import type { ApiResponse } from "@/Types/api";
import type { Module, Feature, DeliverableProgress, ModuleQueryParams } from "@/Types/task";
import type { CreateModuleOutput, CreateFeatureOutput } from "@/Schemas/ModuleSchema";

const ModuleService = {
  getAll: async (
    params: ModuleQueryParams = { project_id: DEFAULT_PROJECT_ID },
  ): Promise<ApiResponse<Module[]>> => {
    const response = await apiUtils.get<ApiResponse<Module[]>>("/modules", { params });
    return response.data;
  },

  create: async (payload: CreateModuleOutput): Promise<ApiResponse<Module>> => {
    const response = await apiUtils.post<ApiResponse<Module>>("/modules", payload);
    return response.data;
  },

  createFeature: async (
    moduleId: string,
    payload: Omit<CreateFeatureOutput, "module_id">,
  ): Promise<ApiResponse<Feature>> => {
    const response = await apiUtils.post<ApiResponse<Feature>>(
      `/modules/${moduleId}/features`,
      payload,
    );
    return response.data;
  },

  getProgress: async (moduleId: string): Promise<ApiResponse<DeliverableProgress>> => {
    const response = await apiUtils.get<ApiResponse<DeliverableProgress>>(
      `/modules/${moduleId}/progress`,
    );
    return response.data;
  },
};

export default ModuleService;

