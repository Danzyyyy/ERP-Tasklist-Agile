// src/Features/Dashboard/Hooks/useDashboardMetrics.ts
import { useMemo } from "react";
import type { Task, ComplexityWeight, TaskStatus } from "@/Types/task";
import { isTaskRework } from "@/Utils/taskUtils";

export interface TeamMemberWorkload {
  id: string;
  name: string;
  role: string;
  tone: "indigo" | "emerald" | "purple" | "blue" | "amber";
  activeTasks: number;
}

export interface ActivityEvent {
  id: string;
  title: string;
  subtitle: string;
  tone: "success" | "warning" | "purple" | "primary";
}

export interface PriorityTaskItem extends Task {
  isOverdue: boolean;
}

export function useDashboardMetrics(tasks: Task[], progressPercentage = 0) {
  // 1. Active Tasks
  const activeTasks = useMemo(() => tasks.filter((t) => t.status !== "DONE"), [tasks]);
  const activeTasksCount = activeTasks.length;

  // 2. Priority Tasks (Overdue > Complexity > Status priority > Earliest deadline)
  const priorityTasks = useMemo<PriorityTaskItem[]>(() => {
    const pool = activeTasks.length > 0 ? activeTasks : tasks;
    const now = Date.now();
    return [...pool]
      .sort((a, b) => {
        const aDeadline = a.targetDeadline ? new Date(a.targetDeadline).getTime() : Infinity;
        const bDeadline = b.targetDeadline ? new Date(b.targetDeadline).getTime() : Infinity;

        // 1. Overdue tasks first
        const aOverdue = aDeadline < now && a.status !== "DONE";
        const bOverdue = bDeadline < now && b.status !== "DONE";
        if (aOverdue && !bOverdue) return -1;
        if (!aOverdue && bOverdue) return 1;

        // 2. Complexity weight: HIGH (3) > MEDIUM (2) > LOW (1)
        const weightScore: Record<ComplexityWeight, number> = { HIGH: 3, MEDIUM: 2, LOW: 1 };
        const aWeight = weightScore[a.complexityWeight] || 1;
        const bWeight = weightScore[b.complexityWeight] || 1;
        if (bWeight !== aWeight) return bWeight - aWeight;

        // 3. Status priority
        const statusScore: Record<string, number> = {
          IN_PROGRESS: 5,
          DEVELOPMENT: 5,
          IN_REVIEW: 4,
          CODE_REVIEW: 4,
          TESTING: 3,
          TODO: 2,
          RELEASED: 2,
          DRAFT: 1,
          DONE: 0,
          CANCELLED: 0,
        };
        const aStatus = statusScore[a.status] ?? 0;
        const bStatus = statusScore[b.status] ?? 0;
        if (bStatus !== aStatus) return bStatus - aStatus;

        // 4. Earliest deadline
        return aDeadline - bDeadline;
      })
      .slice(0, 3)
      .map((t) => {
        const deadline = t.targetDeadline ? new Date(t.targetDeadline).getTime() : Infinity;
        return {
          ...t,
          isOverdue: deadline < now && t.status !== "DONE",
        };
      });
  }, [activeTasks, tasks]);

  // 3. Stage counts
  const stageStats = useMemo(() => {
    const counts: Record<TaskStatus, number> = {
      DRAFT: 0,
      RELEASED: 0,
      DEVELOPMENT: 0,
      CODE_REVIEW: 0,
      TESTING: 0,
      TODO: 0,
      IN_PROGRESS: 0,
      IN_REVIEW: 0,
      DONE: 0,
      CANCELLED: 0,
    };
    tasks.forEach((t) => {
      if (counts[t.status] !== undefined) {
        counts[t.status]++;
      }
    });
    return counts;
  }, [tasks]);

  // 4. Complexity man-hours breakdown
  const complexityBreakdown = useMemo(() => {
    return tasks.reduce(
      (acc, t) => {
        const h = Number(t.estimatedManHours) || 0;
        if (t.complexityWeight === "HIGH") acc.high += h;
        else if (t.complexityWeight === "MEDIUM") acc.medium += h;
        else acc.low += h;
        return acc;
      },
      { low: 0, medium: 0, high: 0 },
    );
  }, [tasks]);

  // 5. At-Risk and Critical Countdown Tasks
  const atRiskTasks = useMemo(() => {
    const now = Date.now();
    return tasks
      .filter((t) => t.status !== "DONE" && t.status !== "CANCELLED")
      .map((t) => {
        const deadline = t.targetDeadline ? new Date(t.targetDeadline).getTime() : Infinity;
        const isOverdue = deadline < now;
        const daysRemaining = Math.ceil((deadline - now) / (1000 * 60 * 60 * 24));
        return {
          ...t,
          isOverdue,
          daysRemaining,
        };
      })
      .sort((a, b) => {
        if (a.isOverdue && !b.isOverdue) return -1;
        if (!a.isOverdue && b.isOverdue) return 1;
        return a.daysRemaining - b.daysRemaining;
      })
      .slice(0, 4);
  }, [tasks]);

  // 6. Dynamic Team Workload
  const teamWorkload = useMemo<TeamMemberWorkload[]>(() => {
    const map = new Map<string, TeamMemberWorkload>();
    const tones: TeamMemberWorkload["tone"][] = ["indigo", "emerald", "purple", "blue", "amber"];

    tasks.forEach((t) => {
      if (t.status === "DONE" || t.status === "CANCELLED") return;
      const picName = (t.assigneeName || "").trim();
      if (!picName) return;
      const existing = map.get(picName);
      if (existing) {
        existing.activeTasks++;
      } else {
        const idx = map.size;
        map.set(picName, {
          id: t.assigneeId || picName,
          name: picName,
          role: "PIC",
          tone: tones[idx % tones.length],
          activeTasks: 1,
        });
      }
    });

    return Array.from(map.values()).slice(0, 5);
  }, [tasks]);

  // 7. Dynamic Activities
  const dynamicActivities = useMemo<ActivityEvent[]>(() => {
    const list: ActivityEvent[] = [];

    const doneTasks = tasks.filter((t) => t.status === "DONE");
    doneTasks.slice(0, 2).forEach((t) => {
      list.push({
        id: `done-${t.id}`,
        title: `${t.title} disahkan`,
        subtitle: `${t.tlSignedBy || "Technical Lead"} · Selesai`,
        tone: "success",
      });
    });

    const testingTasks = tasks.filter((t) => t.status === "TESTING" || t.status === "IN_REVIEW");
    testingTasks.slice(0, 2).forEach((t) => {
      list.push({
        id: `test-${t.id}`,
        title: `${t.title} dalam peninjauan`,
        subtitle: `${t.assigneeName || "Tim"} · Ditinjau`,
        tone: "warning",
      });
    });

    const crTasks = tasks.filter((t) => t.status === "CODE_REVIEW");
    crTasks.slice(0, 1).forEach((t) => {
      list.push({
        id: `cr-${t.id}`,
        title: `${t.title} diajukan code review`,
        subtitle: `${t.assigneeName || "Tim"} · Code Review`,
        tone: "purple",
      });
    });

    const devTasks = tasks.filter((t) => t.status === "DEVELOPMENT" || t.status === "IN_PROGRESS");
    devTasks.slice(0, 1).forEach((t) => {
      list.push({
        id: `dev-${t.id}`,
        title: `${t.title} sedang dikerjakan`,
        subtitle: `${t.assigneeName || "Pelaksana"} · In Progress`,
        tone: "primary",
      });
    });

    return list.slice(0, 3);
  }, [tasks]);

  // 8. Donut SVG metrics
  const donutMetrics = useMemo(() => {
    const radius = 38;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (progressPercentage / 100) * circumference;
    return { radius, circumference, strokeDashoffset };
  }, [progressPercentage]);

  // 9. KPI Stats
  const kpiStats = useMemo(() => {
    const sprintActiveCount = tasks.filter((t) => t.status !== "DONE" && t.status !== "DRAFT").length;
    const draftCount = tasks.filter((t) => t.status === "DRAFT").length;
    const reworkCount = tasks.filter((t) => isTaskRework(t)).length;
    return {
      sprintActiveCount,
      draftCount,
      reworkCount,
    };
  }, [tasks]);

  return {
    activeTasksCount,
    priorityTasks,
    stageStats,
    complexityBreakdown,
    atRiskTasks,
    teamWorkload,
    dynamicActivities,
    donutMetrics,
    kpiStats,
  };
}

export default useDashboardMetrics;
