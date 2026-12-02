// src/Features/Reports/Components/ModuleProgressReportRow.tsx
import React from "react";
import useGetModuleProgress, { DEFAULT_MODULE_METRICS } from "@/Hooks/useGetModuleProgress";
import { Progress } from "@/Components/Elements/Progress";
import type { ModuleDeliverableBreakdown } from "@/Types/task";

export interface ModuleProgressReportRowProps {
  moduleId: string;
  moduleCode: string;
  moduleName: string;
  breakdown?: ModuleDeliverableBreakdown;
}

export const ModuleProgressReportRow: React.FC<ModuleProgressReportRowProps> = ({
  moduleId,
  moduleCode,
  moduleName,
  breakdown,
}) => {
  const shouldFetch = !breakdown && Boolean(moduleId);
  const { data: progress = DEFAULT_MODULE_METRICS, isLoading } = useGetModuleProgress(
    shouldFetch ? moduleId : "",
  );

  const doneHours = breakdown ? breakdown.completedManHours : progress.completedManHours;
  const totalHours = breakdown ? breakdown.totalEstimatedManHours : progress.totalEstimatedManHours;
  const percentage = breakdown ? breakdown.progressPercentage : progress.progressPercentage;
  const completedTasks = breakdown ? breakdown.completedTasks : progress.completedTasks;
  const totalTasks = breakdown ? breakdown.totalTasks : progress.totalTasks;
  const cancelledTasks = breakdown ? breakdown.cancelledTasks : progress.cancelledTasks;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-foreground truncate">
          {moduleCode} — {moduleName}
        </span>
        <span
          className={
            percentage === 100
              ? "font-mono text-success font-bold shrink-0"
              : "font-mono text-muted-foreground shrink-0"
          }
        >
          {shouldFetch && isLoading
            ? "Menghitung..."
            : `${doneHours} / ${totalHours} Jam · ${percentage}% (${completedTasks}/${totalTasks} tugas${cancelledTasks > 0 ? `, ${cancelledTasks} batal` : ""})`}
        </span>
      </div>
      <Progress value={percentage} height="h-2" tone="primary" animatedShine={false} />
    </div>
  );
};

export default ModuleProgressReportRow;
