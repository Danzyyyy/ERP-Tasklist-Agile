// src/Features/Kanban/Components/KanbanCard.tsx
import React, { memo } from "react";
import { cn } from "@/Utils/cn";
import { Avatar, AvatarFallback } from "@/Components/Elements/Avatar";
import { Button } from "@/Components/Elements/Button";
import { Badge } from "@/Components/Elements/Badge";
import { Card } from "@/Components/Elements/Card";
import {
  canRoleDragKanbanCard,
  getAvatarTone,
  getInitials,
  getKanbanLockHint,
  getReleaseState,
  getReleaseStateLabel,
  isTaskRework,
} from "@/Utils/taskUtils";
import type { Task, TaskDependencyItem, TaskStatus } from "@/Types/task";
import type { UserRole } from "@/Types/auth";
import { AlertTriangle, Link2, Lock, MoreHorizontal, RotateCcw } from "lucide-react";

export interface KanbanCardProps {
  task: Task;
  dependencies?: TaskDependencyItem[];
  userRole?: UserRole | null;
  onSelect: (task: Task) => void;
  onAdvance: (task: Task, nextStatus: TaskStatus) => void;
  onAssign?: (task: Task) => void;
  onDragStart?: (e: React.DragEvent, task: Task) => void;
  onDragEnd?: () => void;
}

export const KanbanCard = memo<KanbanCardProps>(
  ({ task, dependencies, userRole, onSelect, onDragStart, onDragEnd }) => {
    const isDraggable = canRoleDragKanbanCard(userRole, task.status, task);
    const lockHint = getKanbanLockHint(userRole, task.status, task);
    const releaseState = getReleaseState(task);
    const rework = isTaskRework(task);
    const resolvedDeps = dependencies ?? task.dependencies ?? [];
    const depCount = resolvedDeps.length;
    const unmetHardBlocks = resolvedDeps.filter(
      (d) =>
        d.dependencyType === "HARD_BLOCK" &&
        d.prerequisiteTask &&
        d.prerequisiteTask.status !== "DONE",
    ).length;
    const unmetWarnings = resolvedDeps.filter(
      (d) =>
        d.dependencyType === "WARNING" &&
        d.prerequisiteTask &&
        d.prerequisiteTask.status !== "DONE",
    ).length;

    const picName = task.assigneeName || "Belum Ditugaskan";
    const picInitials = getInitials(picName);
    const picTone = getAvatarTone(picInitials);

    const hours = Number(task.estimatedManHours) || 0;
    const moduleLabel = task.module?.name || task.moduleName || "Modul Proyek";
    const featureLabel = task.feature?.name || task.featureName;
    const dateFormatted = task.targetDeadline
      ? new Date(task.targetDeadline).toLocaleDateString("id-ID", { day: "numeric", month: "short" })
      : "—";

    return (
      <Card
        size="sm"
        surface={rework ? "destructiveSubtle" : "default"}
        interactive="elevated"
        draggable={isDraggable}
        onDragStart={(e) => {
          if (!isDraggable) {
            e.preventDefault();
            return;
          }
          e.dataTransfer.setData("text/plain", task.id);
          onDragStart?.(e, task);
        }}
        onDragEnd={() => onDragEnd?.()}
        onClick={() => onSelect(task)}
        className={cn(
          "group space-y-2 select-none",
          isDraggable ? "cursor-grab active:cursor-grabbing" : "cursor-pointer",
        )}
      >
        {/* Header Row: Task Code, Badges & Menu dots */}
        <div className="flex items-center justify-between gap-1.5 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
            <span className="font-mono text-xs font-semibold">{task.taskCode || "#TSK"}</span>

            {task.status === "TODO" && (
              <Badge variant={releaseState} size="xs" casing="normal">
                {getReleaseStateLabel(releaseState)}
              </Badge>
            )}

            {rework && (
              <Badge variant="REWORK" size="xs" casing="normal">
                <RotateCcw className="size-2.5" />
                Rework
              </Badge>
            )}
          </div>

          <Button
            type="button"
            variant="ghostMuted"
            size="iconXs"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(task);
            }}
            aria-label="Detail Tugas"
          >
            <MoreHorizontal className="size-4" />
          </Button>
        </div>

        {/* Title & Module/Feature */}
        <div>
          <h4 className="text-sm font-bold text-foreground line-clamp-2 leading-snug">
            {task.title}
          </h4>
          <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
            {moduleLabel}
            {featureLabel ? ` · ${featureLabel}` : ""}
          </p>
        </div>

        {/* Complexity, Man-hour, Dependency Badge & PIC Avatar */}
        <div className="flex items-center justify-between pt-0.5 gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Badge variant={task.complexityWeight || "MEDIUM"} size="sm">
              {task.complexityWeight || "MEDIUM"}
            </Badge>
            <span className="text-xs font-mono text-muted-foreground">{hours}h</span>
            {depCount > 0 && (
              <Badge
                variant={unmetHardBlocks > 0 ? "destructive" : unmetWarnings > 0 ? "warning" : "outline"}
                size="xs"
                casing="normal"
                title={
                  unmetHardBlocks > 0
                    ? `${unmetHardBlocks} prasyarat HARD_BLOCK belum DONE`
                    : unmetWarnings > 0
                      ? `${unmetWarnings} prasyarat WARNING belum DONE`
                      : `${depCount} dependensi prasyarat`
                }
              >
                {unmetHardBlocks > 0 ? (
                  <Lock className="size-2.5" />
                ) : unmetWarnings > 0 ? (
                  <AlertTriangle className="size-2.5" />
                ) : (
                  <Link2 className="size-2.5" />
                )}
                {unmetHardBlocks > 0
                  ? `Block (${unmetHardBlocks})`
                  : unmetWarnings > 0
                    ? `Warn (${unmetWarnings})`
                    : `${depCount}`}
              </Badge>
            )}
          </div>

          <Avatar size="xs" borderless title={picName}>
            <AvatarFallback appearance="solid" tone={picTone}>
              {picInitials}
            </AvatarFallback>
          </Avatar>
        </div>

        {/* Footer Row: Date & Status Tag / Action */}
        <div className="pt-2 border-t border-border/60 flex items-center justify-between text-xs gap-2">
          <span className="text-muted-foreground font-medium truncate">
            {dateFormatted} · {task.assigneeName ? task.assigneeName.split(" ")[0] : "Belum ada PIC"}
          </span>

          {task.status === "DONE" ? (
            <span className="font-bold text-success shrink-0">✓ SELESAI</span>
          ) : task.status === "IN_REVIEW" ? (
            <span className="font-bold text-purple-subtle-foreground shrink-0">
              {task.isPmVerified ? "Siap Sign-off TL" : "Menunggu Tinjauan"}
            </span>
          ) : lockHint && !isDraggable ? (
            <span className="text-[10px] font-medium text-muted-foreground flex items-center gap-1 shrink-0">
              <Lock className="size-2.5" />
              {lockHint}
            </span>
          ) : (
            <span className="font-semibold text-primary hover:underline flex items-center gap-0.5 shrink-0">
              → Detail
            </span>
          )}
        </div>
      </Card>
    );
  },
);

KanbanCard.displayName = "KanbanCard";
export default KanbanCard;
