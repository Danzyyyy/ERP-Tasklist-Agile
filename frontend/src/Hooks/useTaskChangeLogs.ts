// src/Hooks/useTaskChangeLogs.ts
import { useQuery } from "@tanstack/react-query";
import WeeklyCycleService from "@/Services/WeeklyCycleService";
import type { TaskChangeLog } from "@/Types/task";

export const CYCLE_QUERY_KEYS = {
  changeLogs: (taskId: string) => ["task-change-logs", taskId] as const,
};

export function useTaskChangeLogs(taskId?: string, enabled = true) {
  return useQuery<TaskChangeLog[]>({
    queryKey: CYCLE_QUERY_KEYS.changeLogs(taskId || ""),
    queryFn: async () => {
      if (!taskId) return [];
      const res = await WeeklyCycleService.getChangeLogs(taskId);
      return res.data || [];
    },
    enabled: Boolean(taskId && enabled),
    staleTime: 1000 * 30,
  });
}

export default useTaskChangeLogs;
