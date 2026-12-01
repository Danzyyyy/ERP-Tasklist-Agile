// src/Features/Reports/Hooks/useReportsData.ts
import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import useGetDeliverableProgress, { DEFAULT_DELIVERABLE_METRICS } from "@/Hooks/useGetDeliverableProgress";
import { useGetTaskList } from "@/Hooks/useGetTaskList";
import useGetModuleList from "@/Hooks/useGetModuleList";
import ProgressService from "@/Services/ProgressService";
import { PROGRESS_QUERY_KEYS } from "@/Constants/ProgressConstant";
import { toast } from "sonner";
import type { DeliverableProgress } from "@/Types/task";

export function useReportsData() {
  const { data: metrics, isLoading: isMetricsLoading } = useGetDeliverableProgress();
  const { data: tasks = [], isLoading: isTasksLoading } = useGetTaskList();
  const { data: modules = [], isLoading: isModulesLoading } = useGetModuleList();

  const moduleProgressQueries = useQueries({
    queries: modules.map((mod) => ({
      queryKey: PROGRESS_QUERY_KEYS.module(mod.id),
      queryFn: async () => {
        const res = await ProgressService.getModuleProgress(mod.id);
        return {
          name: mod.code,
          fullName: mod.name,
          Total: res.data.totalEstimatedManHours,
          Done: res.data.completedManHours,
        };
      },
      enabled: Boolean(mod.id),
    })),
  });

  const isModuleProgressLoading = moduleProgressQueries.some((q) => q.isLoading);
  const isLoading = isMetricsLoading || isTasksLoading || isModulesLoading || isModuleProgressLoading;

  const effectiveMetrics: DeliverableProgress = useMemo(() => {
    return metrics || DEFAULT_DELIVERABLE_METRICS;
  }, [metrics]);

  const moduleChartData = useMemo(() => {
    return moduleProgressQueries
      .map((q) => q.data)
      .filter((d): d is NonNullable<typeof d> => Boolean(d));
  }, [moduleProgressQueries]);

  const complexityChartData = useMemo(() => {
    const counts = { LOW: 0, MEDIUM: 0, HIGH: 0 };
    tasks.forEach((t) => {
      if (counts[t.complexityWeight as keyof typeof counts] !== undefined) {
        counts[t.complexityWeight as keyof typeof counts] += Number(t.estimatedManHours) || 0;
      }
    });

    return [
      { name: "Bobot Rendah (Low)", value: counts.LOW, color: "#10b981" },
      { name: "Bobot Sedang (Medium)", value: counts.MEDIUM, color: "#f59e0b" },
      { name: "Bobot Tinggi (High)", value: counts.HIGH, color: "#ef4444" },
    ].filter((item) => item.value > 0);
  }, [tasks]);

  const handleExport = () => {
    toast.success("Laporan deliverable sprint berhasil disiapkan.");
  };

  return {
    effectiveMetrics,
    moduleChartData,
    complexityChartData,
    tasks,
    isLoading,
    handleExport,
  };
}

export default useReportsData;
