// src/Components/Shared/AuditTrailTimeline.tsx
import React, { memo } from "react";
import { Badge } from "@/Components/Elements/Badge";
import { useTaskChangeLogs } from "@/Hooks/useTaskChangeLogs";
import { formatDateTime } from "@/Utils/formatters";
import { getErrorMessage } from "@/Utils/errorHandler";
import type { TaskChangeLog } from "@/Types/task";
import { FileText, History, Loader2, RefreshCw } from "lucide-react";

interface AuditTrailTimelineProps {
  taskId: string;
}

const ACTION_META: Record<
  string,
  { label: string; variant: "primary" | "warning" | "purple" | "destructive" | "default" }
> = {
  ROLLOVER: { label: "Rollover Siklus", variant: "warning" },
  RETURN_TO_BACKLOG: { label: "Return to Backlog", variant: "default" },
  ACTIVE_CHANGE: { label: "Perubahan MoM", variant: "purple" },
  CANCELLED: { label: "Dibatalkan (MoM)", variant: "destructive" },
};

function formatChangeValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function renderValueDiff(log: TaskChangeLog) {
  const oldVals = log.oldValues || {};
  const newVals = log.newValues || {};
  const keys = Array.from(new Set([...Object.keys(oldVals), ...Object.keys(newVals)]));

  if (keys.length === 0) return null;

  return (
    <div className="mt-2 space-y-1 rounded border border-border/70 bg-background/70 px-2.5 py-2 text-[11px]">
      {keys.map((key) => (
        <div key={key} className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
          <span className="font-semibold text-muted-foreground">{key}:</span>
          <span className="line-through text-muted-foreground/80">
            {formatChangeValue(oldVals[key])}
          </span>
          <span className="text-muted-foreground">→</span>
          <span className="font-semibold text-foreground">{formatChangeValue(newVals[key])}</span>
        </div>
      ))}
    </div>
  );
}

export const AuditTrailTimeline = memo<AuditTrailTimelineProps>(({ taskId }) => {
  const { data: logs = [], isLoading, isError, error, refetch } = useTaskChangeLogs(taskId);

  return (
    <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-foreground uppercase tracking-wider">
          <History className="h-4 w-4 text-primary" />
          Riwayat Perubahan & Audit Trail ({logs.length})
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          <RefreshCw className="h-3 w-3" />
          Muat ulang
        </button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center gap-2 py-5 text-xs text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Memuat riwayat audit...
        </div>
      ) : isError ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive-subtle/40 px-3 py-2 text-xs text-destructive">
          {getErrorMessage(error, "Gagal memuat riwayat perubahan tugas.")}
        </div>
      ) : logs.length === 0 ? (
        <p className="text-xs text-muted-foreground italic">
          Belum ada catatan perubahan siklus mingguan atau MoM pada tugas ini.
        </p>
      ) : (
        <ol className="relative space-y-3 border-l-2 border-border/80 pl-4 ml-1.5">
          {logs.map((log) => {
            const meta = ACTION_META[log.actionType] || {
              label: log.actionType,
              variant: "default" as const,
            };

            return (
              <li key={log.id} className="relative rounded-lg border border-border bg-card p-3">
                <span className="absolute -left-[22px] top-3.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-primary" />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={meta.variant} size="sm" casing="normal">
                      {meta.label}
                    </Badge>
                    {log.momReferenceId && (
                      <Badge variant="outline" size="sm" casing="normal" className="font-mono">
                        <FileText className="h-3 w-3" />
                        {log.momReferenceId}
                      </Badge>
                    )}
                  </div>
                  <span className="text-[11px] font-mono text-muted-foreground">
                    {formatDateTime(log.createdAt)}
                  </span>
                </div>

                {log.reason && (
                  <p className="mt-1.5 text-xs text-foreground leading-relaxed">{log.reason}</p>
                )}

                {renderValueDiff(log)}

                <div className="mt-2 text-[11px] text-muted-foreground">
                  Oleh:{" "}
                  <span className="font-medium text-foreground">
                    {log.changedByName || log.changedById || "System / PM"}
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
});

AuditTrailTimeline.displayName = "AuditTrailTimeline";
export default AuditTrailTimeline;
