// src/Hooks/useWeeklyRollover.ts
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import WeeklyCycleService, { type WeeklyRolloverPayload } from "@/Services/WeeklyCycleService";
import { TASK_QUERY_KEYS } from "@/Constants/TaskConstant";
import { PROGRESS_QUERY_KEYS } from "@/Constants/ProgressConstant";
import { getErrorMessage } from "@/Utils/errorHandler";

export function useWeeklyRollover(projectId: string, onSuccess?: () => void) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: WeeklyRolloverPayload) => {
      return WeeklyCycleService.rollover(projectId, payload);
    },
    onSuccess: async (res) => {
      toast.success(
        res.message ||
          `Penutupan siklus mingguan berhasil (${res.data.processedCount} tugas diproses).`,
      );
      await queryClient.invalidateQueries({ queryKey: TASK_QUERY_KEYS.all });
      await queryClient.invalidateQueries({ queryKey: PROGRESS_QUERY_KEYS.all });
      await queryClient.invalidateQueries({ queryKey: ["task-change-logs"] });
      onSuccess?.();
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, "Gagal memproses rollover siklus mingguan"));
    },
  });
}

export default useWeeklyRollover;
