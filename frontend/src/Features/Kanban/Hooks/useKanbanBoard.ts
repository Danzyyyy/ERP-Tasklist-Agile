// src/Features/Kanban/Hooks/useKanbanBoard.ts
import { useState, useMemo } from "react";
import { toast } from "sonner";
import { useGetTaskList } from "@/Hooks/useGetTaskList";
import { useUpdateTaskStatus } from "@/Hooks/useUpdateTaskStatus";
import useAssignTask from "@/Features/Tasks/Hooks/useAssignTask";
import useGetModuleList from "@/Hooks/useGetModuleList";
import { useFilterParams } from "@/Hooks/useFilterParams";
import { useAuth } from "@/Hooks/useAuth";
import {
  canCreateTaskRole,
  canRoleDragKanbanCard,
  canRolePerformKanbanTransition,
  canTransitionKanbanStatus,
  getExpectedReviewStages,
  getReleaseState,
  getTransitionRejectionReason,
} from "@/Utils/taskUtils";
import type { ReviewResult, ReviewType, Task, TaskStatus } from "@/Types/task";

export interface KanbanAssigneeModalState {
  task: Task;
  mode: "TRANSITION" | "ASSIGN_ONLY";
}

export interface KanbanReviewModalState {
  task: Task;
  initialReviewType?: ReviewType;
  initialResult?: ReviewResult;
}

export function useKanbanBoard() {
  const { role } = useAuth();
  const { data: tasks = [], isLoading, refetch } = useGetTaskList();
  const { data: modules = [] } = useGetModuleList();
  const { mutate: updateStatus, isPending: isUpdatingStatus } = useUpdateTaskStatus();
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

    // Moving TODO (Released) -> IN_PROGRESS requires an assignee
    if (targetStatus === "IN_PROGRESS" && !task.assigneeId) {
      setAssigneeModalState({ task, mode: "TRANSITION" });
      return;
    }

    // Two-Gate DoD: Moving IN_REVIEW -> DONE requires PM verify (3 checklist) + TL signoff modal
    if (targetStatus === "DONE") {
      setSignOffTask(task);
      return;
    }

    updateStatus({
      taskId: task.id,
      status: targetStatus,
      assigneeId: task.assigneeId,
      assigneeName: task.assigneeName,
    });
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
      updateStatus({
        taskId: task.id,
        status: "IN_PROGRESS",
        assigneeId,
        assigneeName,
      });
    }
    setAssigneeModalState(null);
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
    columnTasksMap,
    sprintMetrics,
    filters,
    setFilter,
    isLoading,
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
  };
}

export default useKanbanBoard;
