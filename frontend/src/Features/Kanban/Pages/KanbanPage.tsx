// src/Features/Kanban/Pages/KanbanPage.tsx
import React, { useState } from "react";
import useKanbanBoard from "../Hooks/useKanbanBoard";
import { KANBAN_COLUMNS } from "../Constants/KanbanConstant";
import KanbanColumn from "../Components/KanbanColumn";
import KanbanFilterBar from "../Components/KanbanFilterBar";
import AssigneeModal from "../Components/AssigneeModal";
import TaskModal from "@/Components/Modals/TaskModal";
import TaskDetailModal from "@/Components/Modals/TaskDetailModal";
import ReviewModal from "@/Components/Modals/ReviewModal";
import SignOffModal from "@/Components/Modals/SignOffModal";
import DependencyGuardModal from "@/Components/Modals/DependencyGuardModal";
import WeeklyCycleClosureModal from "@/Components/Modals/WeeklyCycleClosureModal";
import { Avatar, AvatarFallback } from "@/Components/Elements/Avatar";
import { Button } from "@/Components/Elements/Button";
import { Card } from "@/Components/Elements/Card";
import { ApiErrorBanner } from "@/Components/Shared/ApiErrorBanner";
import { useProject } from "@/Contexts/ProjectContext";
import useGetTaskList from "@/Hooks/useGetTaskList";
import { useDocumentTitle } from "@/Hooks/useDocumentTitle";
import { getAvatarTone } from "@/Utils/taskUtils";
import { CalendarRange, Plus, RefreshCw } from "lucide-react";

export const KanbanPage: React.FC = () => {
  useDocumentTitle(
    "Agile Board",
    "Papan tugas interaktif 4 tahap eksekusi sprint (Belum Dikerjakan, Dikerjakan, Ditinjau, Selesai) dengan otomasi alur rework.",
  );

  const { activeProjectId } = useProject();
  const { data: projectTasks = [] } = useGetTaskList();
  const [isRolloverModalOpen, setIsRolloverModalOpen] = useState(false);

  const {
    userRole,
    modules,
    filteredTasks,
    dependenciesMap,
    columnTasksMap,
    sprintMetrics,
    filters,
    setFilter,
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
  } = useKanbanBoard();

  return (
    <div className="space-y-4">
      {/* Page Title Card (Real Business Context) */}
      <Card
        size="md"
        padding="lg"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Papan Tugas Sprint (Agile Kanban Board)
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            Alur kerja 4 tahap (Belum Dikerjakan &rarr; Dikerjakan &rarr; Ditinjau &rarr; Selesai) dengan kontrol fase Dual-Approval dan rework.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outlineMuted"
            onClick={() => refetch()}
          >
            <RefreshCw className="size-3.5" />
            <span>Segarkan</span>
          </Button>

          {userRole === "PROJECT_MANAGER" && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsRolloverModalOpen(true)}
            >
              <CalendarRange className="size-3.5" />
              <span>Penutupan Siklus</span>
            </Button>
          )}

          {canCreateTask && (
            <Button
              type="button"
              onClick={() => setIsTaskModalOpen(true)}
              className="shrink-0"
            >
              <Plus className="size-3.5" />
              <span>Buat Tugas Baru</span>
            </Button>
          )}
        </div>
      </Card>

      {/* Filter Bar */}
      <KanbanFilterBar
        modules={modules}
        filters={filters as any}
        setFilter={setFilter}
        totalActiveCount={filteredTasks.length}
      />

      {isError && <ApiErrorBanner error={error} onRetry={() => void refetch()} />}

      {/* 4 Kanban Columns (Stretches evenly on wide screens, horizontally scrollable with snap on narrow viewports) */}
      <div className="flex gap-4 items-start overflow-x-auto snap-x snap-mandatory pb-3 w-full scroll-smooth">
        {KANBAN_COLUMNS.map((col) => (
          <div key={col.id} className="snap-start flex-1 min-w-[272px] lg:min-w-[250px]">
            <KanbanColumn
              column={col}
              tasks={columnTasksMap[col.id] || []}
              dependenciesMap={dependenciesMap}
              userRole={userRole}
              draggedFromStatus={draggedTask?.status ?? null}
              onSelectTask={setSelectedTask}
              onAdvanceTask={handleTransition}
              onAssignTask={openAssignModal}
              onDropTask={handleDropTask}
              onDragStartTask={handleDragStartTask}
              onDragEndTask={handleDragEndTask}
              onOpenCreateTask={() => setIsTaskModalOpen(true)}
            />
          </div>
        ))}
      </div>

      {/* Bottom Dashboard Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-1">
        {/* Left: Member Status */}
        <Card size="md" className="lg:col-span-8 space-y-3">
          <h4 className="text-xs font-bold text-foreground">Status Pelaksana & Beban Kerja (PIC)</h4>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            {(() => {
              const picHours = new Map<string, { name: string; hours: number; tasks: number }>();
              filteredTasks.forEach((t) => {
                if (!t.assigneeName) return;
                const existing = picHours.get(t.assigneeName) ?? { name: t.assigneeName, hours: 0, tasks: 0 };
                existing.hours += Number(t.estimatedManHours) || 0;
                existing.tasks += 1;
                picHours.set(t.assigneeName, existing);
              });
              const entries = Array.from(picHours.values());
              if (entries.length === 0) {
                return <span className="text-muted-foreground">Belum ada PIC yang ditugaskan pada tugas aktif.</span>;
              }
              return entries.map((member) => {
                const initials = member.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
                return (
                  <div key={member.name} className="flex items-center gap-2">
                    <Avatar size="xs" borderless>
                      <AvatarFallback appearance="solid" tone={getAvatarTone(initials)}>
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    <span className="font-semibold text-foreground">
                      {member.name} · {member.tasks} tugas ({member.hours}h)
                    </span>
                  </div>
                );
              });
            })()}
          </div>
        </Card>

        {/* Right: Accountable execution */}
        <Card size="md" className="lg:col-span-4 space-y-2">
          <h4 className="text-xs font-bold text-foreground">Metrik Eksekusi Sprint Aktif</h4>
          <div className="grid grid-cols-4 gap-2 pt-1 text-center">
            <div>
              <div className="text-lg font-black text-foreground font-mono">
                {String(sprintMetrics.totalTasksCount).padStart(2, "0")}
              </div>
              <div className="text-[10px] text-muted-foreground mt-0.5">Total tugas</div>
            </div>
            <div>
              <div className="text-lg font-black text-primary font-mono">
                {String(sprintMetrics.inProgressCount).padStart(2, "0")}
              </div>
              <div className="text-[10px] text-muted-foreground mt-0.5">In progress</div>
            </div>
            <div>
              <div className="text-lg font-black text-success font-mono">
                {String(sprintMetrics.doneCount).padStart(2, "0")}
              </div>
              <div className="text-[10px] text-muted-foreground mt-0.5">Selesai</div>
            </div>
            <div>
              <div className="text-lg font-black text-destructive font-mono">
                {String(sprintMetrics.overdueCount).padStart(2, "0")}
              </div>
              <div className="text-[10px] text-muted-foreground mt-0.5">Overdue</div>
            </div>
          </div>
        </Card>
      </div>

      {/* Modals */}
      <AssigneeModal
        task={assigneeModalState?.task ?? null}
        mode={assigneeModalState?.mode ?? "TRANSITION"}
        isOpen={Boolean(assigneeModalState)}
        onClose={() => setAssigneeModalState(null)}
        onConfirm={handleAssigneeConfirm}
      />
      <TaskModal isOpen={isTaskModalOpen} onClose={() => setIsTaskModalOpen(false)} />
      <TaskDetailModal
        task={selectedTask}
        isOpen={Boolean(selectedTask)}
        onClose={() => setSelectedTask(null)}
        onOpenReview={(t) => openReviewModal(t)}
        onOpenSignoff={setSignOffTask}
      />
      <ReviewModal
        task={reviewModalState?.task ?? null}
        isOpen={Boolean(reviewModalState)}
        onClose={() => setReviewModalState(null)}
        onSuccess={() => setReviewModalState(null)}
        initialReviewType={reviewModalState?.initialReviewType}
        initialResult={reviewModalState?.initialResult}
      />
      <SignOffModal
        task={signOffTask}
        isOpen={Boolean(signOffTask)}
        onClose={() => setSignOffTask(null)}
        onSuccess={() => setSignOffTask(null)}
      />
      <DependencyGuardModal
        isOpen={Boolean(dependencyGuardState)}
        mode={dependencyGuardState?.mode ?? "HARD_BLOCK"}
        task={dependencyGuardState?.task ?? null}
        items={dependencyGuardState?.items ?? []}
        message={dependencyGuardState?.message}
        isConfirming={isUpdatingStatus}
        onClose={() => setDependencyGuardState(null)}
        onConfirmWarning={handleConfirmDependencyWarning}
      />
      <WeeklyCycleClosureModal
        isOpen={isRolloverModalOpen}
        onClose={() => setIsRolloverModalOpen(false)}
        projectId={activeProjectId}
        tasks={projectTasks}
      />
    </div>
  );
};

export default KanbanPage;
