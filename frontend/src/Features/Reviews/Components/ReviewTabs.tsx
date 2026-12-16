// src/Features/Reviews/Components/ReviewTabs.tsx
import React, { memo } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/Components/Elements/Tabs";
import { cn } from "@/Utils/cn";
import type { ReviewTabType } from "../Hooks/useReviewsOverview";

export interface ReviewTabsProps {
  activeTab: ReviewTabType;
  tabCounts: {
    all: number;
    stage1: number;
    stage2: number;
    signoff: number;
  };
  onTabChange: (tab: ReviewTabType) => void;
}

export const ReviewTabs = memo<ReviewTabsProps>(({ activeTab, tabCounts, onTabChange }) => {
  return (
    <Tabs
      variant="pills"
      value={activeTab}
      onValueChange={(value) => onTabChange(value as ReviewTabType)}
    >
      <TabsList>
        <TabsTrigger value="ALL" tone="default">
          <span>Semua</span>
          <span
            className={cn(
              "px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold",
              activeTab === "ALL"
                ? "bg-background/20 text-background"
                : "bg-muted text-muted-foreground",
            )}
          >
            {tabCounts.all}
          </span>
        </TabsTrigger>

        <TabsTrigger value="STAGE_1" tone="primary">
          <span>Stage 1 (CODE_REVIEW / RESULT_REVIEW)</span>
          <span
            className={cn(
              "px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold",
              activeTab === "STAGE_1"
                ? "bg-primary-foreground/20 text-primary-foreground"
                : "bg-primary-subtle text-primary-subtle-foreground",
            )}
          >
            {tabCounts.stage1}
          </span>
        </TabsTrigger>

        <TabsTrigger value="STAGE_2" tone="accent">
          <span>Stage 2 (QA_TESTING / ACCEPTANCE_REVIEW)</span>
          <span
            className={cn(
              "px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold",
              activeTab === "STAGE_2"
                ? "bg-accent-foreground/20 text-accent-foreground"
                : "bg-accent-subtle text-accent-subtle-foreground",
            )}
          >
            {tabCounts.stage2}
          </span>
        </TabsTrigger>

        <TabsTrigger value="SIGNOFF" tone="success">
          <span>Siap Sign-Off (DoD)</span>
          <span
            className={cn(
              "px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold",
              activeTab === "SIGNOFF"
                ? "bg-success-foreground/20 text-success-foreground"
                : "bg-success-subtle text-success-subtle-foreground",
            )}
          >
            {tabCounts.signoff}
          </span>
        </TabsTrigger>
      </TabsList>
    </Tabs>
  );
});

ReviewTabs.displayName = "ReviewTabs";
export default ReviewTabs;
