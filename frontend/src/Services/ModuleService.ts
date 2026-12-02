// src/Services/ModuleService.ts
import { apiUtils } from "@/Services/Common/Base";
import {
  normalizeDeliverableProgress,
  normalizeFeature,
  normalizeModule,
} from "@/Services/Common/normalizers";
import { DEFAULT_PROJECT_ID } from "@/Constants/CommonConstant";
import type { ApiResponse } from "@/Types/api";
import type { DeliverableProgress, Feature, Module, ModuleQueryParams } from "@/Types/task";
import type { CreateFeatureOutput, CreateModuleOutput } from "@/Schemas/ModuleSchema";

const ModuleService = {
  getAll: async (
    params: ModuleQueryParams = { project_id: DEFAULT_PROJECT_ID },
  ): Promise<ApiResponse<Module[]>> => {
    const response = await apiUtils.get<ApiResponse<Record<string, unknown>[]>>("/modules", { params });
    return {
      ...response.data,
      data: Array.isArray(response.data.data) ? response.data.data.map(normalizeModule) : [],
    };
  },

  create: async (payload: CreateModuleOutput): Promise<ApiResponse<Module>> => {
    const response = await apiUtils.post<ApiResponse<Record<string, unknown>>>("/modules", payload);
    return {
      ...response.data,
      data: normalizeModule(response.data.data || {}),
    };
  },

  createFeature: async (
    moduleId: string,
    payload: Omit<CreateFeatureOutput, "module_id">,
  ): Promise<ApiResponse<Feature>> => {
    const response = await apiUtils.post<ApiResponse<Record<string, unknown>>>(
      `/modules/${moduleId}/features`,
      payload,
    );
    return {
      ...response.data,
      data: normalizeFeature(response.data.data || {}),
    };
  },

  seedFromBaseline: async (projectId = DEFAULT_PROJECT_ID): Promise<ApiResponse<Module[]>> => {
    const response = await apiUtils.post<ApiResponse<Record<string, unknown>[]>>(
      `/projects/${projectId}/modules/seed-from-baseline`,
    );
    return {
      ...response.data,
      data: Array.isArray(response.data.data) ? response.data.data.map(normalizeModule) : [],
    };
  },

  getProgress: async (moduleId: string): Promise<ApiResponse<DeliverableProgress>> => {
    const response = await apiUtils.get<ApiResponse<Record<string, unknown>>>(
      `/modules/${moduleId}/progress`,
    );
    return {
      ...response.data,
      data: normalizeDeliverableProgress(response.data.data || {}),
    };
  },
};

export default ModuleService;
