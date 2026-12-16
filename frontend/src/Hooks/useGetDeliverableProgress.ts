// src/Hooks/useGetDeliverableProgress.ts
import { useQuery } from "@tanstack/react-query";
import ProgressService from "@/Services/ProgressService";
import { PROGRESS_QUERY_KEYS } from "@/Constants/ProgressConstant";
import { DEFAULT_PROJECT_ID } from "@/Constants/CommonConstant";
import { useProject } from "@/Contexts/ProjectContext";
import type { DeliverableProgress } from "@/Types/task";

export const DEFAULT_DELIVERABLE_METRICS: DeliverableProgress = {
  projectId: DEFAULT_PROJECT_ID,
  totalTasks: 0,
  completedTasks: 0,
  cancelledTasks: 0,
  totalEstimatedManHours: 0,
  completedManHours: 0,
  progressPercentage: 0,
  moduleBreakdown: [],
};

export const useGetDeliverableProgress = (projectId?: string) => {
  const { activeProjectId, isLoadingProjects } = useProject();
  const effectiveProjectId = projectId || activeProjectId || DEFAULT_PROJECT_ID;

  return useQuery({
    queryKey: PROGRESS_QUERY_KEYS.project(effectiveProjectId),
    queryFn: async (): Promise<DeliverableProgress> => {
      const res = await ProgressService.getDeliverableProgress(effectiveProjectId);
      return res.data || { ...DEFAULT_DELIVERABLE_METRICS, projectId: effectiveProjectId };
    },
    enabled: !isLoadingProjects && Boolean(effectiveProjectId),
    placeholderData: { ...DEFAULT_DELIVERABLE_METRICS, projectId: effectiveProjectId },
  });
};

export default useGetDeliverableProgress;
