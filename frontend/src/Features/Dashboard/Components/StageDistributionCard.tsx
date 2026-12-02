// src/Features/Dashboard/Components/StageDistributionCard.tsx
import React, { memo } from "react";
import { Card } from "@/Components/Elements/Card";
import { Button } from "@/Components/Elements/Button";
import { Skeleton } from "@/Components/Elements/Skeleton";
import type { TaskStatus } from "@/Types/task";
import { Kanban } from "lucide-react";

export interface StageDistributionCardProps {
  stageCounts: Record<TaskStatus, number>;
  onGoToKanban: () => void;
}

const STAGE_ITEMS = [
  {
    status: "TODO",
    label: "Belum Dikerjakan (TODO)",
    color: "bg-muted-foreground/60",
  },
  {
    status: "IN_PROGRESS",
    label: "Dikerjakan (IN_PROGRESS)",
    color: "bg-primary",
  },
  {
    status: "IN_REVIEW",
    label: "Ditinjau (IN_REVIEW)",
    color: "bg-purple-subtle-foreground",
  },
  {
    status: "DONE",
    label: "Selesai (DONE)",
    color: "bg-success",
  },
  {
    status: "CANCELLED",
    label: "Dibatalkan (CANCELLED)",
    color: "bg-destructive",
  },
] as const;

export const StageDistributionCard = memo<StageDistributionCardProps>(
  ({ stageCounts, onGoToKanban }) => {
    return (
      <Card>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold text-foreground flex items-center gap-1.5">
            <Kanban className="size-4 text-primary" />
            <span>Distribusi 4 Tahap Sprint</span>
          </h3>
          <Button type="button" variant="link" onClick={onGoToKanban}>
            Lihat Papan &rarr;
          </Button>
        </div>

        <div className="space-y-2">
          {STAGE_ITEMS.map((item) => (
            <div
              key={item.status}
              className="flex items-center justify-between p-2 rounded-lg bg-muted/50 border border-border text-xs"
            >
              <div className="flex items-center gap-2">
                <span className={`size-2 rounded-full ${item.color}`} />
                <span className="text-foreground font-medium">{item.label}</span>
              </div>
              <strong className="font-mono text-xs font-bold text-foreground">
                {stageCounts[item.status as TaskStatus] || 0}
              </strong>
            </div>
          ))}
        </div>
      </Card>
    );
  },
);

StageDistributionCard.displayName = "StageDistributionCard";

export function StageDistributionCardSkeleton() {
  return (
    <Card>
      <div className="flex items-center justify-between mb-3">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-3.5 w-20" />
      </div>
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div
            key={idx}
            className="flex items-center justify-between p-2 rounded-lg bg-muted/50 border border-border"
          >
            <div className="flex items-center gap-2">
              <Skeleton className="size-2 rounded-full" />
              <Skeleton className="h-3.5 w-36" />
            </div>
            <Skeleton className="h-4 w-6" />
          </div>
        ))}
      </div>
    </Card>
  );
}

export default StageDistributionCard;
