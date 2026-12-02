// src/Services/WeeklyCycleService.ts
import { apiUtils } from "@/Services/Common/Base";
import { normalizeChangeLog, normalizeTask } from "@/Services/Common/normalizers";
import type { ApiResponse } from "@/Types/api";
import type { ComplexityWeight, Task, TaskChangeLog } from "@/Types/task";

export type RolloverAction = "ROLLOVER" | "RETURN_TO_BACKLOG";

export interface RolloverDecisionInput {
  task_id: string;
  action: RolloverAction;
  reason?: string;
  new_target_deadline?: string;
}

export interface WeeklyRolloverPayload {
  source_cycle_label?: string;
  target_cycle_label: string;
  target_start_date?: string;
  target_end_date?: string;
  decisions: RolloverDecisionInput[];
}

export interface WeeklyRolloverResult {
  targetCycle: {
    id: string;
    project_id?: string;
    projectId?: string;
    cycle_label?: string;
    cycleLabel?: string;
    status: string;
  };
  processedCount: number;
  tasks: Task[];
}

export interface ActiveTaskChangePayload {
  mom_reference_id: string;
  reason: string;
  title?: string;
  description?: string | null;
  complexity_weight?: ComplexityWeight;
  estimated_man_hours?: number;
  target_deadline?: string;
  status?: "CANCELLED";
}

const WeeklyCycleService = {
  rollover: async (
    projectId: string,
    payload: WeeklyRolloverPayload,
  ): Promise<ApiResponse<WeeklyRolloverResult>> => {
    const response = await apiUtils.post<ApiResponse<Record<string, unknown>>>(
      `/projects/${projectId}/weekly-rollover`,
      payload,
    );
    const raw = response.data.data || {};
    return {
      ...response.data,
      data: {
        targetCycle: (raw.targetCycle as WeeklyRolloverResult["targetCycle"]) || {
          id: "",
          status: "OPEN",
        },
        processedCount: Number(raw.processedCount ?? 0),
        tasks: Array.isArray(raw.tasks)
          ? raw.tasks.map((t) => normalizeTask(t as Record<string, unknown>))
          : [],
      },
    };
  },

  activeChange: async (
    taskId: string,
    payload: ActiveTaskChangePayload,
  ): Promise<ApiResponse<{ task: Task; changeLog: TaskChangeLog }>> => {
    const response = await apiUtils.patch<ApiResponse<Record<string, unknown>>>(
      `/tasks/${taskId}/active-change`,
      payload,
    );
    const raw = response.data.data || {};
    return {
      ...response.data,
      data: {
        task: normalizeTask((raw.task as Record<string, unknown>) || raw),
        changeLog: normalizeChangeLog((raw.changeLog as Record<string, unknown>) || {}),
      },
    };
  },

  getChangeLogs: async (taskId: string): Promise<ApiResponse<TaskChangeLog[]>> => {
    const response = await apiUtils.get<ApiResponse<Record<string, unknown>[]>>(
      `/tasks/${taskId}/change-logs`,
    );
    return {
      ...response.data,
      data: Array.isArray(response.data.data)
        ? response.data.data.map(normalizeChangeLog)
        : [],
    };
  },
};

export default WeeklyCycleService;
