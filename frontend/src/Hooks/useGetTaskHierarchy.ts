// src/Hooks/useGetTaskHierarchy.ts
import { useQuery } from "@tanstack/react-query";
import TaskService from "@/Services/TaskService";
import { TASK_QUERY_KEYS } from "@/Constants/TaskConstant";
import { DEFAULT_PROJECT_ID } from "@/Constants/CommonConstant";
import { useProject } from "@/Contexts/ProjectContext";

export const useGetTaskHierarchy = (projectId?: string) => {
  const { activeProjectId, isLoadingProjects } = useProject();
  const effectiveProjectId = projectId || activeProjectId || DEFAULT_PROJECT_ID;

  return useQuery({
    queryKey: TASK_QUERY_KEYS.hierarchy(effectiveProjectId),
    queryFn: async () => {
      const response = await TaskService.getHierarchy(effectiveProjectId);
      return response.data || [];
    },
    enabled: !isLoadingProjects && Boolean(effectiveProjectId),
    staleTime: 1000 * 30,
  });
};

export default useGetTaskHierarchy;
