// src/Hooks/useExecutionReadiness.ts
import { useQuery } from "@tanstack/react-query";
import ProjectService from "@/Services/ProjectService";
import { PROJECT_QUERY_KEYS } from "@/Constants/ProjectConstant";
import { DEFAULT_PROJECT_ID } from "@/Constants/CommonConstant";
import { useProject } from "@/Contexts/ProjectContext";
import type { ExecutionReadiness } from "@/Types/task";

export const useExecutionReadiness = (projectId?: string) => {
  const { activeProjectId } = useProject();
  const effectiveProjectId = projectId || activeProjectId || DEFAULT_PROJECT_ID;

  return useQuery({
    queryKey: PROJECT_QUERY_KEYS.readiness(effectiveProjectId),
    queryFn: async (): Promise<ExecutionReadiness | null> => {
      const res = await ProjectService.getExecutionReadiness(effectiveProjectId);
      return res.data ?? null;
    },
    enabled: Boolean(effectiveProjectId),
  });
};

export default useExecutionReadiness;
