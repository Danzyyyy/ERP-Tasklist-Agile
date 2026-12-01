// src/Features/Tasks/Pages/TasklistPage.tsx
import React, { useState } from "react";
import useTasklist from "../Hooks/useTasklist";
import TaskRatioBanner from "../Components/TaskRatioBanner";
import TasklistFilterBar from "../Components/TasklistFilterBar";
import TaskTreeTable from "../Components/TaskTreeTable";
import TaskModal from "@/Components/Modals/TaskModal";
import TaskDetailModal from "@/Components/Modals/TaskDetailModal";
import CreateModuleModal from "@/Components/Modals/CreateModuleModal";
import CreateFeatureModal from "@/Components/Modals/CreateFeatureModal";
import ApprovalModal from "@/Components/Modals/ApprovalModal";
import WeeklyCycleClosureModal from "@/Components/Modals/WeeklyCycleClosureModal";
import { Button } from "@/Components/Elements/Button";
import { Card } from "@/Components/Elements/Card";
import { ApiErrorBanner } from "@/Components/Shared/ApiErrorBanner";
import { useAuth } from "@/Hooks/useAuth";
import { useProject } from "@/Contexts/ProjectContext";
import useGetTaskList from "@/Hooks/useGetTaskList";
import { useDocumentTitle } from "@/Hooks/useDocumentTitle";
import { CalendarRange, Plus } from "lucide-react";

export const TasklistPage: React.FC = () => {
  useDocumentTitle(
    "Tasklist",
    "Implementasi Core Banking · PT. Anaheim Nimbus Universal",
  );

  const { user } = useAuth();
  const { activeProjectId } = useProject();
  const { data: projectTasks = [] } = useGetTaskList();
  const [isRolloverModalOpen, setIsRolloverModalOpen] = useState(false);

  const {
    hierarchy,
    treeItems,
    deliverableStats,
    isLoading,
    error,
    refetch,
    seed,
    seeding,
    filters,
    setFilter,
    collapsedNodes,
    toggleNode,
    isTaskModalOpen,
    setIsTaskModalOpen,
    isModuleModalOpen,
    setIsModuleModalOpen,
    isFeatureModalOpen,
    setIsFeatureModalOpen,
    selectedModuleForFeature,
    activeTaskDetail,
    setActiveTaskDetail,
    approvalTask,
    setApprovalTask,
    handleOpenAddFeature,
    handleOpenTaskModal,
  } = useTasklist();

  return (
    <div className="space-y-4">
      {/* Page Title Card (FigCraft 1:1) */}
      <Card
        size="md"
        padding="lg"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Tasklist &amp; Persetujuan Rilis
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            Kelola struktur modul, fitur opsional, dan persetujuan rilis tugas sebelum masuk ke papan eksekusi.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {user?.role === "PROJECT_MANAGER" && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsRolloverModalOpen(true)}
            >
              <CalendarRange className="size-3.5" />
              <span>Penutupan Siklus</span>
            </Button>
          )}
          <Button
            type="button"
            onClick={() => handleOpenTaskModal()}
          >
            <Plus className="size-3.5" />
            <span>Buat Tugas Baru</span>
          </Button>
        </div>
      </Card>

      {/* Sprint Deliverable Ratio Banner (FigCraft 1:1) */}
      {error && <ApiErrorBanner error={error} onRetry={() => void refetch()} />}

      <TaskRatioBanner
        doneHours={deliverableStats.doneHours}
        totalEstimatedHours={deliverableStats.totalEstimatedHours}
        progressPercentage={deliverableStats.progressPercentage}
        completedTasks={deliverableStats.doneTasksCount}
        totalTasks={deliverableStats.totalTasksCount}
        cancelledTasks={deliverableStats.cancelledTasksCount}
        onRefresh={() => refetch()}
      />

      {/* Filter Bar (FigCraft 1:1) */}
      <TasklistFilterBar
        modules={hierarchy}
        filters={filters as any}
        onFilterChange={setFilter}
        onOpenTaskModal={() => handleOpenTaskModal()}
      />

      {/* Tree Hierarchy Table (FigCraft 1:1) */}
      <TaskTreeTable
        treeItems={treeItems}
        collapsedNodes={collapsedNodes}
        isLoading={isLoading}
        seeding={seeding}
        onSeed={seed}
        onToggleNode={toggleNode}
        onSelectTask={(t) => setActiveTaskDetail(t)}
        onOpenApproval={(t) => setApprovalTask(t)}
        onAddFeature={handleOpenAddFeature}
        onAddTask={(modId) => handleOpenTaskModal(modId)}
        onCreateModuleManual={() => setIsModuleModalOpen(true)}
      />

      {/* Modals */}
      <TaskModal isOpen={isTaskModalOpen} onClose={() => setIsTaskModalOpen(false)} />
      <TaskDetailModal
        task={activeTaskDetail}
        isOpen={Boolean(activeTaskDetail)}
        onClose={() => setActiveTaskDetail(null)}
        onOpenReview={() => {}}
        onOpenSignoff={() => {}}
      />
      <CreateModuleModal
        isOpen={isModuleModalOpen}
        onClose={() => setIsModuleModalOpen(false)}
      />
      <CreateFeatureModal
        isOpen={isFeatureModalOpen}
        onClose={() => setIsFeatureModalOpen(false)}
        moduleId={selectedModuleForFeature}
      />
      <ApprovalModal
        task={approvalTask}
        isOpen={Boolean(approvalTask)}
        onClose={() => setApprovalTask(null)}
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

export default TasklistPage;
