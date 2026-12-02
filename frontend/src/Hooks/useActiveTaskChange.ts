// src/Hooks/useActiveTaskChange.ts
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import WeeklyCycleService, { type ActiveTaskChangePayload } from "@/Services/WeeklyCycleService";
import { TASK_QUERY_KEYS } from "@/Constants/TaskConstant";
import { PROGRESS_QUERY_KEYS } from "@/Constants/ProgressConstant";
import { CYCLE_QUERY_KEYS } from "@/Hooks/useTaskChangeLogs";
import { getErrorMessage } from "@/Utils/errorHandler";

export function useActiveTaskChange(taskId?: string, onSuccess?: () => void) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: ActiveTaskChangePayload) => {
      if (!taskId) throw new Error("Task ID tidak valid");
      return WeeklyCycleService.activeChange(taskId, payload);
    },
    onSuccess: async (res) => {
      toast.success(res.message || "Perubahan tugas aktif berbasis MoM berhasil dicatat.");
      await queryClient.invalidateQueries({ queryKey: TASK_QUERY_KEYS.all });
      await queryClient.invalidateQueries({ queryKey: PROGRESS_QUERY_KEYS.all });
      if (taskId) {
        await queryClient.invalidateQueries({ queryKey: CYCLE_QUERY_KEYS.changeLogs(taskId) });
      }
      onSuccess?.();
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, "Gagal menyimpan perubahan tugas aktif"));
    },
  });
}

export default useActiveTaskChange;
