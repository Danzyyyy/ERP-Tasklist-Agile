// src/Features/Kanban/Hooks/useKanbanBoard.ts
import { useState, useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import { toast } from "sonner";
import { useGetTaskList } from "@/Hooks/useGetTaskList";
import { useUpdateTaskStatus } from "@/Hooks/useUpdateTaskStatus";
import useAssignTask from "@/Features/Tasks/Hooks/useAssignTask";
import useGetModuleList from "@/Hooks/useGetModuleList";
import { useFilterParams } from "@/Hooks/useFilterParams";
import { useAuth } from "@/Hooks/useAuth";
import DependencyService from "@/Services/DependencyService";
import { DEPENDENCY_QUERY_KEYS } from "@/Hooks/useTaskDependencies";
import {
  canCreateTaskRole,
  canRoleDragKanbanCard,
  canRolePerformKanbanTransition,
  canTransitionKanbanStatus,
  getExpectedReviewStages,
  getReleaseState,
  getTransitionRejectionReason,
} from "@/Utils/taskUtils";
import type { DependencyConflictItem } from "@/Components/Modals/DependencyGuardModal";
import type { ApiDependencyConflictError, ApiValidationError } from "@/Types/api";
import type { ReviewResult, ReviewType, Task, TaskDependencyItem, TaskStatus } from "@/Types/task";

export interface KanbanAssigneeModalState {
  task: Task;
  mode: "TRANSITION" | "ASSIGN_ONLY";
}

export interface KanbanReviewModalState {
  task: Task;
  initialReviewType?: ReviewType;
  initialResult?: ReviewResult;
}

export interface DependencyGuardState {
  mode: "HARD_BLOCK" | "WARNING";
  task: Task;
  items: DependencyConflictItem[];
  message?: string;
  pendingAssigneeId?: string | null;
  pendingAssigneeName?: string | null;
}

export function useKanbanBoard() {
  const { role } = useAuth();
  const { data: tasks = [], isLoading, isError, error, refetch } = useGetTaskList();
  const { data: modules = [] } = useGetModuleList();
  const { mutateAsync: updateStatusAsync, isPending: isUpdatingStatus } = useUpdateTaskStatus();
  const { mutate: assignTask } = useAssignTask();

  const { filters, setFilter } = useFilterParams<{
    module_id: string;
    assignee_id: string;
    complexity: string;
    search: string;
  }>();

  // Drag & Modals state
  const [draggedTask, setDraggedTask] = useState<Task | null>(null);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [assigneeModalState, setAssigneeModalState] = useState<KanbanAssigneeModalState | null>(
    null,
  );
  const [reviewModalState, setReviewModalState] = useState<KanbanReviewModalState | null>(null);
  const [signOffTask, setSignOffTask] = useState<Task | null>(null);
  const [dependencyGuardState, setDependencyGuardState] = useState<DependencyGuardState | null>(
    null,
  );

  const canCreateTask = canCreateTaskRole(role);

  // Filter tasks for 4-column board (exclude CANCELLED tasks)
  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (t.status === "CANCELLED") return false;

      if (filters.module_id && filters.module_id !== "ALL" && t.moduleId !== filters.module_id) {
        return false;
      }
      if (
        filters.assignee_id &&
        filters.assignee_id !== "ALL" &&
        t.assigneeId !== filters.assignee_id
      ) {
        return false;
      }
      if (
        filters.complexity &&
        filters.complexity !== "ALL" &&
        t.complexityWeight !== filters.complexity
      ) {
        return false;
      }
      if (filters.search) {
        const query = filters.search.toLowerCase();
        return (
          t.title.toLowerCase().includes(query) ||
          t.taskCode.toLowerCase().includes(query) ||
          (t.assigneeName && t.assigneeName.toLowerCase().includes(query))
        );
      }
      return true;
    });
  }, [tasks, filters]);

  // Query dependencies per task so KanbanCard badges and transition guards have live info
  const dependencyQueries = useQueries({
    queries: filteredTasks.map((t) => ({
      queryKey: DEPENDENCY_QUERY_KEYS.byTask(t.id),
      queryFn: async () => {
        const res = await DependencyService.getAll(t.id);
        return res.data || [];
      },
      staleTime: 1000 * 30,
      enabled: Boolean(t.id),
    })),
  });

  const dependenciesMap = useMemo(() => {
    const map: Record<string, TaskDependencyItem[]> = {};
    filteredTasks.forEach((t, idx) => {
      const data = dependencyQueries[idx]?.data;
      if (data) {
        map[t.id] = data;
      } else if (t.dependencies) {
        map[t.id] = t.dependencies;
      }
    });
    return map;
  }, [filteredTasks, dependencyQueries]);

  const handleDragStartTask = (task: Task) => {
    if (!canRoleDragKanbanCard(role, task.status, task)) return;
    setDraggedTask(task);
  };

  const handleDragEndTask = () => {
    setDraggedTask(null);
  };

  const openReviewModal = (
    task: Task,
    initialReviewType?: ReviewType,
    initialResult?: ReviewResult,
  ) => {
    setReviewModalState({ task, initialReviewType, initialResult });
  };

  const openAssignModal = (task: Task) => {
    if (task.status === "DONE" || task.status === "CANCELLED") {
      toast.error("Tugas yang telah berstatus DONE/CANCELLED tidak dapat diubah pelaksananya (PIC).");
      return;
    }
    if (task.status === "TODO" && getReleaseState(task) !== "RELEASED") {
      toast.error("Tugas masih pada fase Disusun (belum lolos Dual-Approval rilis TL & PM).");
      return;
    }
    if (role === "TESTER") {
      toast.error("Akses ditolak. Peran Tester tidak berwenang menugaskan pelaksana pada tugas.");
      return;
    }
    setAssigneeModalState({ task, mode: "ASSIGN_ONLY" });
  };

  const executeStatusUpdate = async (
    task: Task,
    targetStatus: TaskStatus,
    assigneeId?: string | null,
    assigneeName?: string | null,
    confirmWarnings = false,
  ) => {
    try {
      await updateStatusAsync({
        taskId: task.id,
        status: targetStatus,
        assigneeId: assigneeId ?? task.assigneeId,
        assigneeName: assigneeName ?? task.assigneeName,
        confirmWarnings,
      });
    } catch (err) {
      const maybeConflict = err as Partial<ApiDependencyConflictError>;
      if (maybeConflict?.isDependencyConflict) {
        setDependencyGuardState({
          mode: "WARNING",
          task,
          items: maybeConflict.warnings || [],
          message: maybeConflict.message,
          pendingAssigneeId: assigneeId ?? task.assigneeId,
          pendingAssigneeName: assigneeName ?? task.assigneeName,
        });
        return;
      }

      const maybeVal = err as Partial<ApiValidationError>;
      if (maybeVal?.isValidationError && maybeVal.validationErrors?.dependencies) {
        const taskDeps = dependenciesMap[task.id] || [];
        const unmetHardBlocks: DependencyConflictItem[] = taskDeps
          .filter(
            (d) =>
              d.dependencyType === "HARD_BLOCK" &&
              d.prerequisiteTask &&
              d.prerequisiteTask.status !== "DONE",
          )
          .map((d) => ({
            dependencyId: d.id,
            prerequisiteTaskId: d.prerequisiteTaskId,
            taskCode: d.prerequisiteTask?.taskCode || "PRASYARAT",
            title: d.prerequisiteTask?.title || "Tugas Prasyarat",
            status: d.prerequisiteTask?.status || "TODO",
            dependencyType: "HARD_BLOCK",
          }));

        setDependencyGuardState({
          mode: "HARD_BLOCK",
          task,
          items: unmetHardBlocks,
          message: maybeVal.validationErrors.dependencies,
        });
      }
    }
  };

  // Handle stage transitions with strict 4-status Finite State Machine + RBAC guard
  const handleTransition = (task: Task, targetStatus: TaskStatus) => {
    if (task.status === targetStatus) return;

    if (
      !canTransitionKanbanStatus(task.status, targetStatus) ||
      !canRolePerformKanbanTransition(role, task.status, targetStatus, task)
    ) {
      toast.error(getTransitionRejectionReason(task.status, targetStatus, role, task));
      return;
    }

    // Backward move from IN_REVIEW -> IN_PROGRESS MUST trigger Rework ReviewModal (REJECTED)
    if (task.status === "IN_REVIEW" && targetStatus === "IN_PROGRESS") {
      const stages = getExpectedReviewStages(task.taskType);
      openReviewModal(task, stages[0], "REJECTED");
      return;
    }

    // Moving TODO (Released) -> IN_PROGRESS: check unmet HARD_BLOCK dependencies first, then assignee
    if (targetStatus === "IN_PROGRESS") {
      const taskDeps = dependenciesMap[task.id] || [];
      const unmetHardBlocks: DependencyConflictItem[] = taskDeps
        .filter(
          (d) =>
            d.dependencyType === "HARD_BLOCK" &&
            d.prerequisiteTask &&
            d.prerequisiteTask.status !== "DONE",
        )
        .map((d) => ({
          dependencyId: d.id,
          prerequisiteTaskId: d.prerequisiteTaskId,
          taskCode: d.prerequisiteTask?.taskCode || "PRASYARAT",
          title: d.prerequisiteTask?.title || "Tugas Prasyarat",
          status: d.prerequisiteTask?.status || "TODO",
          dependencyType: "HARD_BLOCK",
        }));

      if (unmetHardBlocks.length > 0) {
        const codes = unmetHardBlocks.map((b) => b.taskCode).join(", ");
        setDependencyGuardState({
          mode: "HARD_BLOCK",
          task,
          items: unmetHardBlocks,
          message: `Tugas belum dapat dimulai karena prasyarat HARD_BLOCK belum DONE: ${codes}.`,
        });
        return;
      }

      if (!task.assigneeId) {
        setAssigneeModalState({ task, mode: "TRANSITION" });
        return;
      }
    }

    // Two-Gate DoD: Moving IN_REVIEW -> DONE requires PM verify + TL signoff modal
    if (targetStatus === "DONE") {
      setSignOffTask(task);
      return;
    }

    void executeStatusUpdate(task, targetStatus);
  };

  const handleAssigneeConfirm = (assigneeId: string, assigneeName: string) => {
    if (!assigneeModalState) return;
    const { task, mode } = assigneeModalState;

    if (mode === "ASSIGN_ONLY") {
      assignTask({
        taskId: task.id,
        assigneeId,
        assigneeName,
      });
    } else {
      void executeStatusUpdate(task, "IN_PROGRESS", assigneeId, assigneeName, false);
    }
    setAssigneeModalState(null);
  };

  const handleConfirmDependencyWarning = async () => {
    if (!dependencyGuardState || dependencyGuardState.mode !== "WARNING") return;
    const { task, pendingAssigneeId, pendingAssigneeName } = dependencyGuardState;
    setDependencyGuardState(null);
    await executeStatusUpdate(task, "IN_PROGRESS", pendingAssigneeId, pendingAssigneeName, true);
  };

  const handleDropTask = (taskId: string, targetStatus: TaskStatus) => {
    setDraggedTask(null);
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;
    if (task.status === targetStatus) return;
    handleTransition(task, targetStatus);
  };

  // Group tasks by 4 column statuses
  const columnTasksMap = useMemo(() => {
    const map: Record<string, Task[]> = {
      TODO: [],
      IN_PROGRESS: [],
      IN_REVIEW: [],
      DONE: [],
    };
    filteredTasks.forEach((t) => {
      if (map[t.status]) {
        map[t.status].push(t);
      }
    });
    return map;
  }, [filteredTasks]);

  // Sprint execution metrics
  const sprintMetrics = useMemo(() => {
    const now = Date.now();
    let inProgressCount = 0;
    let doneCount = 0;
    let overdueCount = 0;

    filteredTasks.forEach((t) => {
      if (t.status === "IN_PROGRESS" || t.status === "IN_REVIEW") {
        inProgressCount++;
      } else if (t.status === "DONE") {
        doneCount++;
      }
      if (t.targetDeadline && t.status !== "DONE" && new Date(t.targetDeadline).getTime() < now) {
        overdueCount++;
      }
    });

    return {
      totalTasksCount: filteredTasks.length,
      inProgressCount,
      doneCount,
      overdueCount,
    };
  }, [filteredTasks]);

  return {
    userRole: role,
    tasks,
    modules,
    filteredTasks,
    dependenciesMap,
    columnTasksMap,
    sprintMetrics,
    filters,
    setFilter,
    isLoading,
    isError,
    error,
    isUpdatingStatus,
    canCreateTask,
    refetch,
    draggedTask,
    handleDragStartTask,
    handleDragEndTask,
    handleTransition,
    handleDropTask,
    handleAssigneeConfirm,
    openAssignModal,
    openReviewModal,
    selectedTask,
    setSelectedTask,
    isTaskModalOpen,
    setIsTaskModalOpen,
    assigneeModalState,
    setAssigneeModalState,
    reviewModalState,
    setReviewModalState,
    signOffTask,
    setSignOffTask,
    dependencyGuardState,
    setDependencyGuardState,
    handleConfirmDependencyWarning,
  };
}

export default useKanbanBoard;
