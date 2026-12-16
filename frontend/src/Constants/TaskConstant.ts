// src/Constants/TaskConstant.ts
import type { TaskQueryParams } from "@/Types/task";

export const TASK_QUERY_KEYS = {
  all: ["tasks"] as const,
  lists: () => [...TASK_QUERY_KEYS.all, "list"] as const,
  list: (params: TaskQueryParams) => [...TASK_QUERY_KEYS.lists(), params] as const,
  hierarchies: () => [...TASK_QUERY_KEYS.all, "hierarchy"] as const,
  hierarchy: (projectId: string) => [...TASK_QUERY_KEYS.hierarchies(), projectId] as const,
  details: () => [...TASK_QUERY_KEYS.all, "detail"] as const,
  detail: (id: string) => [...TASK_QUERY_KEYS.details(), id] as const,
};

export const COMPLEXITY_BADGES = {
  LOW: { label: "Low (Rendah)", tone: "LOW" },
  MEDIUM: { label: "Medium (Sedang)", tone: "MEDIUM" },
  HIGH: { label: "High (Tinggi)", tone: "HIGH" },
} as const;

export const TASK_STAGES = [
  { id: "TODO", label: "TODO", tone: "TODO", step: 1 },
  { id: "IN_PROGRESS", label: "IN_PROGRESS", tone: "IN_PROGRESS", step: 2 },
  { id: "IN_REVIEW", label: "IN_REVIEW", tone: "IN_REVIEW", step: 3 },
  { id: "DONE", label: "DONE", tone: "DONE", step: 4 },
] as const;

