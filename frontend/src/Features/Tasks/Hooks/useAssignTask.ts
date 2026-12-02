// src/Features/Tasks/Hooks/useAssignTask.ts
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import TaskService from "@/Services/TaskService";
import { TASK_QUERY_KEYS } from "@/Constants/TaskConstant";
import { PROGRESS_QUERY_KEYS } from "@/Constants/ProgressConstant";
import { getErrorMessage } from "@/Utils/errorHandler";

export interface AssignTaskInputPayload {
  taskId: string;
  assigneeId?: string | null;
  assigneeName?: string | null;
  reviewerId?: string | null;
  reviewerName?: string | null;
  testerId?: string | null;
  testerName?: string | null;
}

export const useAssignTask = (onSuccess?: () => void) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      taskId,
      assigneeId,
      assigneeName,
      reviewerId,
      reviewerName,
      testerId,
      testerName,
    }: AssignTaskInputPayload) => {
      const response = await TaskService.assign(taskId, {
        assigneeId,
        assigneeName,
        reviewerId,
        reviewerName,
        testerId,
        testerName,
      });
      if (!response.success && response.status !== "success") {
        throw new Error(response.message || "Gagal menugaskan pelaksana");
      }
      return response;
    },
    onSuccess: async (response) => {
      toast.success(response.message || "Penugasan tugas berhasil diperbarui!");
      await queryClient.invalidateQueries({ queryKey: TASK_QUERY_KEYS.all });
      await queryClient.invalidateQueries({ queryKey: PROGRESS_QUERY_KEYS.all });
      if (onSuccess) onSuccess();
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "Gagal menugaskan pelaksana"));
    },
  });
};

export default useAssignTask;
