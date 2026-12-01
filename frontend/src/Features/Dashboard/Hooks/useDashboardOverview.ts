// src/Features/Dashboard/Hooks/useDashboardOverview.ts
import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import useGetDeliverableProgress, { DEFAULT_DELIVERABLE_METRICS } from "@/Hooks/useGetDeliverableProgress";
import { useGetTaskList } from "@/Hooks/useGetTaskList";
import useSeedDemoData from "@/Hooks/useSeedDemoData";
import { ROUTE_PATHS } from "@/Constants/RouteConstant";
import type { Task } from "@/Types/task";

export function useDashboardOverview() {
  const navigate = useNavigate();
  // Konsumsi data kalkulasi progres deliverable langsung dari backend API
  const {
    data: effectiveMetrics = DEFAULT_DELIVERABLE_METRICS,
    isLoading: isMetricsLoading,
    error: metricsError,
    refetch: refetchMetrics,
  } = useGetDeliverableProgress();
  const {
    data: tasks = [],
    isLoading: isTasksLoading,
    error: tasksError,
    refetch: refetchTasks,
  } = useGetTaskList();
  const { seed, seeding } = useSeedDemoData();

  const isLoading = isMetricsLoading || isTasksLoading;
  const error = metricsError || tasksError;

  const refetch = async () => {
    await Promise.all([refetchMetrics(), refetchTasks()]);
  };

  const stageCounts = useMemo(
    () => ({
      TODO: tasks.filter((t) => t.status === "TODO").length,
      IN_PROGRESS: tasks.filter((t) => t.status === "IN_PROGRESS").length,
      IN_REVIEW: tasks.filter((t) => t.status === "IN_REVIEW").length,
      DONE: tasks.filter((t) => t.status === "DONE").length,
      CANCELLED: tasks.filter((t) => t.status === "CANCELLED").length,
    }),
    [tasks],
  );

  const recentTasks: Task[] = useMemo(() => tasks.slice(0, 5), [tasks]);

  const goToTasks = () => navigate(ROUTE_PATHS.TASKS);
  const goToKanban = () => navigate(ROUTE_PATHS.KANBAN);

  return {
    effectiveMetrics,
    stageCounts,
    recentTasks,
    tasks,
    hasTasks: tasks.length > 0,
    isLoading,
    error,
    refetch,
    seeding,
    seed,
    goToTasks,
    goToKanban,
  };
}

export default useDashboardOverview;

