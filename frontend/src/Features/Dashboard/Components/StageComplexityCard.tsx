// src/Features/Dashboard/Components/StageComplexityCard.tsx
import React, { memo } from "react";
import { Button } from "@/Components/Elements/Button";
import { Card } from "@/Components/Elements/Card";
import { Skeleton } from "@/Components/Elements/Skeleton";
import { ArrowUpRight, Layers } from "lucide-react";
import type { TaskStatus } from "@/Types/task";

export interface StageComplexityCardProps {
  stageStats: Record<TaskStatus, number>;
  complexityBreakdown: { low: number; medium: number; high: number };
  totalHours: number;
  onOpenBoard: () => void;
}

export const StageComplexityCard = memo<StageComplexityCardProps>(
  ({ stageStats, complexityBreakdown, totalHours, onOpenBoard }) => {
    return (
      <Card size="md" padding="relaxed" className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-foreground">Distribusi Status & Kompleksitas</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Rekapitulasi 4 status Kanban ditambah tugas dibatalkan dan alokasi man-hour berdasarkan kompleksitas
            </p>
          </div>
          <Button type="button" variant="link" onClick={onOpenBoard} className="gap-1">
            <span>Buka Board</span>
            <ArrowUpRight className="size-3.5" />
          </Button>
        </div>

        {/* 4 Kanban Stages + Cancelled */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
          <div className="p-2.5 rounded-xl border border-border bg-muted/50 text-center">
            <span className="text-[11px] font-mono font-bold text-muted-foreground">TODO</span>
            <p className="text-lg font-black text-foreground mt-0.5">{stageStats.TODO}</p>
            <span className="text-[10px] text-muted-foreground">DRAFT / RELEASED</span>
          </div>

          <div className="p-2.5 rounded-xl border border-primary-subtle-border bg-status-dev-bg text-center">
            <span className="text-[11px] font-mono font-bold text-status-dev-text">
              IN_PROGRESS
            </span>
            <p className="text-lg font-black text-foreground mt-0.5">{stageStats.IN_PROGRESS}</p>
            <span className="text-[10px] text-muted-foreground">Active Work</span>
          </div>

          <div className="p-2.5 rounded-xl border border-purple-subtle-border bg-status-review-bg text-center">
            <span className="text-[11px] font-mono font-bold text-status-review-text">
              IN_REVIEW
            </span>
            <p className="text-lg font-black text-foreground mt-0.5">{stageStats.IN_REVIEW}</p>
            <span className="text-[10px] text-muted-foreground">Review &amp; DoD</span>
          </div>

          <div className="p-2.5 rounded-xl border border-success-subtle-border bg-status-done-bg text-center">
            <span className="text-[11px] font-mono font-bold text-status-done-text">DONE</span>
            <p className="text-lg font-black text-foreground mt-0.5">{stageStats.DONE}</p>
            <span className="text-[10px] text-muted-foreground">Completed</span>
          </div>

          <div className="p-2.5 rounded-xl border border-destructive-subtle-border bg-destructive-subtle/40 text-center">
            <span className="text-[11px] font-mono font-bold text-destructive-subtle-foreground">
              CANCELLED
            </span>
            <p className="text-lg font-black text-foreground mt-0.5">{stageStats.CANCELLED}</p>
            <span className="text-[10px] text-muted-foreground">De-scoped</span>
          </div>
        </div>

        {/* Complexity Allocation Bar with Semantic Tokens */}
        <div className="pt-2 border-t border-border/60 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-foreground flex items-center gap-1.5">
              <Layers className="size-3.5 text-primary" />
              Alokasi Beban Jam Man-Hour (Bobot Kompleksitas)
            </span>
            <span className="font-mono text-muted-foreground">Total: {totalHours} Jam</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <div className="p-2 rounded-lg bg-destructive-subtle border border-destructive-subtle-border flex items-center justify-between">
              <div>
                <span className="font-bold text-destructive-subtle-foreground text-[11px]">
                  HIGH (Bobot 3×)
                </span>
                <p className="text-xs text-muted-foreground mt-0.5">Kompleksitas Tinggi</p>
              </div>
              <span className="font-mono font-black text-destructive-subtle-foreground text-sm">
                {complexityBreakdown.high} Jam
              </span>
            </div>

            <div className="p-2 rounded-lg bg-warning-subtle border border-warning-subtle-border flex items-center justify-between">
              <div>
                <span className="font-bold text-warning-subtle-foreground text-[11px]">
                  MEDIUM (Bobot 2×)
                </span>
                <p className="text-xs text-muted-foreground mt-0.5">Kompleksitas Menengah</p>
              </div>
              <span className="font-mono font-black text-warning-subtle-foreground text-sm">
                {complexityBreakdown.medium} Jam
              </span>
            </div>

            <div className="p-2 rounded-lg bg-muted border border-border flex items-center justify-between">
              <div>
                <span className="font-bold text-foreground text-[11px]">LOW (Bobot 1×)</span>
                <p className="text-xs text-muted-foreground mt-0.5">Kompleksitas Standar</p>
              </div>
              <span className="font-mono font-black text-foreground text-sm">
                {complexityBreakdown.low} Jam
              </span>
            </div>
          </div>
        </div>
      </Card>
    );
  },
);

StageComplexityCard.displayName = "StageComplexityCard";

// Companion Skeleton
export const StageComplexityCardSkeleton: React.FC = () => {
  return (
    <Card size="md" padding="relaxed" className="space-y-4">
      <div className="flex justify-between items-center">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-4 w-20" />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-16 rounded-xl" />
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-12 rounded-lg" />
        ))}
      </div>
    </Card>
  );
};
