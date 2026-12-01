// src/Hooks/useTaskDependencies.ts
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import DependencyService, { type DependencyType } from "@/Services/DependencyService";
import { TASK_QUERY_KEYS } from "@/Constants/TaskConstant";
import { getErrorMessage } from "@/Utils/errorHandler";
import type { TaskDependencyItem } from "@/Types/task";

export const DEPENDENCY_QUERY_KEYS = {
  all: ["task-dependencies"] as const,
  byTask: (taskId: string) => [...DEPENDENCY_QUERY_KEYS.all, taskId] as const,
};

export function useGetTaskDependencies(taskId?: string, enabled = true) {
  return useQuery<TaskDependencyItem[]>({
    queryKey: DEPENDENCY_QUERY_KEYS.byTask(taskId || ""),
    queryFn: async () => {
      if (!taskId) return [];
      const res = await DependencyService.getAll(taskId);
      return res.data || [];
    },
    enabled: Boolean(taskId && enabled),
    staleTime: 1000 * 30,
  });
}

export function useAddTaskDependency(taskId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: { prerequisiteTaskId: string; dependencyType: DependencyType }) => {
      if (!taskId) throw new Error("Task ID tidak valid");
      const res = await DependencyService.create(taskId, payload);
      return res;
    },
    onSuccess: async (res) => {
      toast.success(res.message || "Dependensi prasyarat berhasil ditambahkan.");
      await queryClient.invalidateQueries({ queryKey: DEPENDENCY_QUERY_KEYS.all });
      await queryClient.invalidateQueries({ queryKey: TASK_QUERY_KEYS.all });
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "Gagal menambahkan dependensi prasyarat"));
    },
  });
}

export function useRemoveTaskDependency(taskId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (dependencyId: string) => {
      if (!taskId) throw new Error("Task ID tidak valid");
      return DependencyService.remove(taskId, dependencyId);
    },
    onSuccess: async (res) => {
      toast.success(res.message || "Dependensi tugas berhasil dihapus.");
      await queryClient.invalidateQueries({ queryKey: DEPENDENCY_QUERY_KEYS.all });
      await queryClient.invalidateQueries({ queryKey: TASK_QUERY_KEYS.all });
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "Gagal menghapus dependensi"));
    },
  });
}
