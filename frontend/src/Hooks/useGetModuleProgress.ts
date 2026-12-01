// src/Hooks/useGetModuleProgress.ts
import { useQuery } from "@tanstack/react-query";
import ProgressService from "@/Services/ProgressService";
import { PROGRESS_QUERY_KEYS } from "@/Constants/ProgressConstant";
import { DEFAULT_PROJECT_ID } from "@/Constants/CommonConstant";
import type { DeliverableProgress } from "@/Types/task";

export const DEFAULT_MODULE_METRICS: DeliverableProgress = {
  projectId: DEFAULT_PROJECT_ID,
  totalTasks: 0,
  completedTasks: 0,
  cancelledTasks: 0,
  totalEstimatedManHours: 0,
  completedManHours: 0,
  progressPercentage: 0,
  moduleBreakdown: [],
};

export const useGetModuleProgress = (moduleId: string) => {
  return useQuery({
    queryKey: PROGRESS_QUERY_KEYS.module(moduleId),
    queryFn: async (): Promise<DeliverableProgress> => {
      if (!moduleId) return DEFAULT_MODULE_METRICS;
      const res = await ProgressService.getModuleProgress(moduleId);
      return res.data || DEFAULT_MODULE_METRICS;
    },
    placeholderData: DEFAULT_MODULE_METRICS,
    enabled: Boolean(moduleId),
    staleTime: 1000 * 30,
  });
};

export default useGetModuleProgress;
