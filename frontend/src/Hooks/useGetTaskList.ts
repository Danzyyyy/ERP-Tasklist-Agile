// src/Hooks/useGetTaskList.ts
import { useQuery } from "@tanstack/react-query";
import TaskService from "@/Services/TaskService";
import { TASK_QUERY_KEYS } from "@/Constants/TaskConstant";
import { DEFAULT_PROJECT_ID } from "@/Constants/CommonConstant";
import { useProject } from "@/Contexts/ProjectContext";
import type { TaskQueryParams, Task } from "@/Types/task";

export const useGetTaskList = (params: TaskQueryParams = {}) => {
  const { activeProjectId, isLoadingProjects } = useProject();

  return useQuery({
    queryKey: [...TASK_QUERY_KEYS.list(params), activeProjectId],
    queryFn: async (): Promise<Task[]> => {
      const response = await TaskService.getAll(params);
      const rawTasks = response.data || [];

      return rawTasks.filter((t) => {
        const taskProjId = t.projectId || t.module?.projectId;
        if (taskProjId) {
          return taskProjId === activeProjectId;
        }
        return activeProjectId === DEFAULT_PROJECT_ID;
      });
    },
    enabled: !isLoadingProjects && Boolean(activeProjectId),
    staleTime: 1000 * 30,
  });
};

export default useGetTaskList;
