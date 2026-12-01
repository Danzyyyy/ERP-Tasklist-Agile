// src/Components/Modals/TaskDetailModal.tsx
import React, { memo, useState } from "react";
import { Modal } from "@/Components/Elements/Modal";
import { Alert } from "@/Components/Elements/Alert";
import { Button } from "@/Components/Elements/Button";
import { Badge } from "@/Components/Elements/Badge";
import { Card } from "@/Components/Elements/Card";
import { Input } from "@/Components/Elements/Input";
import { Textarea } from "@/Components/Elements/Textarea";
import { Select } from "@/Components/Elements/Select";
import { Label } from "@/Components/Elements/Label";
import type { Task } from "@/Types/task";
import { useAuth } from "@/Hooks/useAuth";
import { useSubmitApproval } from "@/Hooks/useSubmitApproval";
import { useAssignTask } from "@/Features/Tasks/Hooks/useAssignTask";
import { useUpdateTaskStatus } from "@/Hooks/useUpdateTaskStatus";
import { useSubmitReview } from "@/Hooks/useSubmitReview";
import { usePmVerify } from "@/Hooks/usePmVerify";
import { useTlSignoff } from "@/Hooks/useTlSignoff";
import useGetEmployees from "@/Hooks/useGetEmployees";
import useGetTaskDetail from "@/Hooks/useGetTaskDetail";
import useGetTaskList from "@/Hooks/useGetTaskList";
import {
  useAddTaskDependency,
  useGetTaskDependencies,
  useRemoveTaskDependency,
} from "@/Hooks/useTaskDependencies";
import DependencyGuardModal, {
  type DependencyConflictItem,
} from "@/Components/Modals/DependencyGuardModal";
import type { ApiDependencyConflictError, ApiValidationError } from "@/Types/api";
import type { DependencyType } from "@/Types/task";
import { PmChecklistSection } from "@/Components/Shared/PmChecklistSection";
import { AuditTrailTimeline } from "@/Components/Shared/AuditTrailTimeline";
import ActiveTaskChangeModal from "@/Components/Modals/ActiveTaskChangeModal";
import { formatDateTime } from "@/Utils/formatters";
import {
  canRoleSubmitReview,
  getReleaseState,
  getReviewStageStatus,
  getReviewTypeLabel,
  getTaskReviewLogs,
  isExecutorRole,
  isTaskRework,
} from "@/Utils/taskUtils";
import { Check, CheckCircle2, AlertTriangle, RotateCcw, ShieldCheck, UserCheck, ArrowRight, Lock, RefreshCw, Link2, Trash2, Plus, FileEdit } from "lucide-react";
import { toast } from "sonner";

export interface TaskDetailModalProps {
  task: Task | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenApproval?: (task: Task) => void;
  onOpenReview?: (task: Task) => void;
  onOpenSignoff?: (task: Task) => void;
}

export const TaskDetailModal = memo<TaskDetailModalProps>(({ task: initialTask, isOpen, onClose }) => {
  const { user } = useAuth();
  const userRole = user?.role || "PROJECT_MANAGER";
  const userId = user?.id;
  const { data: freshTask } = useGetTaskDetail(initialTask?.id, Boolean(initialTask?.id && isOpen));
  const task = freshTask ?? initialTask;

  const {
    data: f2Employees = [],
    isLoading: isLoadingEmployees,
    error: employeesError,
    refetch: refetchEmployees,
  } = useGetEmployees();

  const [notes, setNotes] = useState("");
  const [isActiveChangeOpen, setIsActiveChangeOpen] = useState(false);
  const [selectedAssigneeId, setSelectedAssigneeId] = useState<string>(task?.assigneeId || "");
  const [selectedReviewerId, setSelectedReviewerId] = useState<string>(task?.reviewerId || "");
  const [selectedTesterId, setSelectedTesterId] = useState<string>(task?.testerId || "");
  const [newPrereqId, setNewPrereqId] = useState<string>("");
  const [newDepType, setNewDepType] = useState<DependencyType>("HARD_BLOCK");
  const [depGuardState, setDepGuardState] = useState<{
    mode: "HARD_BLOCK" | "WARNING";
    items: DependencyConflictItem[];
    message?: string;
    chosenId?: string;
    chosenName?: string;
  } | null>(null);

  const { data: allProjectTasks = [] } = useGetTaskList();
  const { data: liveDeps = [] } = useGetTaskDependencies(task?.id, Boolean(task?.id && isOpen));
  const addDepMutation = useAddTaskDependency(task?.id);
  const removeDepMutation = useRemoveTaskDependency(task?.id);

  // Mutations
  const submitApprovalMutation = useSubmitApproval(task?.id, () => {
    onClose();
  });

  const assignTaskMutation = useAssignTask();
  const updateStatusMutation = useUpdateTaskStatus(() => {
    onClose();
  });

  const submitReviewMutation = useSubmitReview(task?.id, () => {
    onClose();
  });

  const pmVerifyMutation = usePmVerify(task?.id, () => {
    toast.success("Verifikasi kelayakan PM (Gerbang 1) berhasil dicatat!");
  });

  const tlSignoffMutation = useTlSignoff(task?.id, () => {
    onClose();
  });

  if (!task) return null;

  const status = task.status;
  const releaseState = getReleaseState(task);
  const isRework = isTaskRework(task);
  const reviewLogs = getTaskReviewLogs(task);
  const stageProgress = getReviewStageStatus(task);
  const isPmVerified = Boolean(task.isPmVerified);
  const isTlSigned = Boolean(task.isTlSigned);
  const canSubmitActiveStage = canRoleSubmitReview(user?.role, stageProgress.activeStage, task, userId);

  // Dual-approval statuses
  const tlApproval = task.approvals?.find((a) => a.role === "TECHNICAL_LEAD");
  const pmApproval = task.approvals?.find((a) => a.role === "PROJECT_MANAGER");

  // Dynamic Title & Header info
  const getHeaderInfo = () => {
    switch (status) {
      case "TODO":
        return releaseState === "RELEASED"
          ? {
              title: "Penugasan & Mulai Pengerjaan (TODO · Siap)",
              desc: "Tugas telah lolos Dual-Approval TL & PM. Tentukan pelaksana (PIC) untuk mulai Dikerjakan.",
              tone: "indigo",
            }
          : {
              title: "Persetujuan Rilis Tugas (Dual-Approval Gate)",
              desc: "Tugas pada fase Disusun memerlukan persetujuan terpisah dari TL & PM sebelum dapat dikerjakan.",
              tone: "slate",
            };
      case "IN_PROGRESS":
        return {
          title: isRework ? "Perbaikan Revisi Tugas (Rework Dikerjakan)" : "Eksekusi Pengerjaan Tugas (Dikerjakan)",
          desc: isRework ? "Tugas dikembalikan dari tahap Ditinjau. Perbaiki temuan sebelum mengajukan peninjauan ulang." : "Tugas sedang dalam proses pengerjaan oleh pelaksana terkait.",
          tone: isRework ? "amber" : "blue",
        };
      case "IN_REVIEW":
        return {
          title: "Peninjauan Kualitas & Two-Gate DoD (Ditinjau)",
          desc: "Selesaikan sub-tahap pemeriksaan sesuai taskType, ceklis PM (3 item), dan otorisasi akhir TL.",
          tone: "purple",
        };
      case "CANCELLED":
        return {
          title: "Tugas Dibatalkan (Cancelled)",
          desc: "Tugas ini telah dibatalkan berdasarkan MoM perubahan aktif dan dikeluarkan dari kalkulasi progres.",
          tone: "slate",
        };
      case "DONE":
      default:
        return {
          title: "Tugas Selesai & Disahkan (Definition of Done)",
          desc: "Tugas telah memenuhi kriteria Definition of Done dan terkunci permanen (Terminal State).",
          tone: "emerald",
        };
    }
  };

  const header = getHeaderInfo();

  // Handlers for TODO (DRAFT/REJECTED) approval
  const handleApproval = async (decision: "APPROVED" | "REJECTED") => {
    if (!["TECHNICAL_LEAD", "PROJECT_MANAGER"].includes(userRole)) {
      toast.error("Hanya Technical Lead atau Project Manager yang berwenang memberikan approval rilis.");
      return;
    }
    await submitApprovalMutation.mutateAsync({
      status: decision,
      notes: notes.trim() || (decision === "APPROVED" ? "Disetujui untuk rilis sprint." : "Draft ditolak."),
    });
  };

  // Handlers for TODO (RELEASED) -> IN_PROGRESS
  const handleStartDevelopment = async () => {
    const isExec = isExecutorRole(user?.role);
    const chosenId = isExec && userId ? userId : selectedAssigneeId || f2Employees[0]?.employeeId;
    const emp = f2Employees.find((e) => e.employeeId === chosenId);
    const chosenName =
      emp?.name || (isExec && user?.name ? user.name : undefined);

    if (!chosenId || !chosenName) {
      toast.error("Pilih pelaksana dari daftar pegawai Modul SDM F-2 terlebih dahulu.");
      return;
    }

    try {
      await assignTaskMutation.mutateAsync({
        taskId: task.id,
        assigneeId: chosenId,
        assigneeName: chosenName,
      });

      await updateStatusMutation.mutateAsync({
        taskId: task.id,
        status: "IN_PROGRESS",
        assigneeId: chosenId,
        assigneeName: chosenName,
      });
    } catch (err) {
      const maybeConflict = err as Partial<ApiDependencyConflictError>;
      if (maybeConflict?.isDependencyConflict) {
        setDepGuardState({
          mode: "WARNING",
          items: maybeConflict.warnings || [],
          message: maybeConflict.message,
          chosenId,
          chosenName,
        });
        return;
      }
      const maybeVal = err as Partial<ApiValidationError>;
      if (maybeVal?.isValidationError && maybeVal.validationErrors?.dependencies) {
        const depsList = liveDeps.length > 0 ? liveDeps : task.dependencies ?? [];
        const items: DependencyConflictItem[] = depsList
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
        setDepGuardState({
          mode: "HARD_BLOCK",
          items,
          message: maybeVal.validationErrors.dependencies,
        });
      }
    }
  };

  // Handlers for IN_PROGRESS -> IN_REVIEW
  const handleRequestCodeReview = async () => {
    await updateStatusMutation.mutateAsync({
      taskId: task.id,
      status: "IN_REVIEW",
    });
  };

  // Handlers for IN_REVIEW sub-stages (stage1 or stage2 based on taskType)
  const handleActiveReviewDecision = async (decision: "PASSED" | "REJECTED") => {
    const activeStage = stageProgress.activeStage;
    if (!canSubmitActiveStage) {
      toast.error(`Anda tidak ditugaskan sebagai pemeriksa/penguji pada tahap ${activeStage}.`);
      return;
    }
    if (decision === "REJECTED" && notes.trim().length < 3) {
      toast.error("Catatan temuan wajib diisi minimal 3 karakter saat menolak (REJECTED).");
      return;
    }
    await submitReviewMutation.mutateAsync({
      review_type: activeStage,
      result: decision,
      notes: notes.trim() || `Sub-tahap ${activeStage} disetujui (PASSED).`,
    });
  };

  const handleAssignReviewerTester = async () => {
    const revEmp = f2Employees.find((e) => e.employeeId === selectedReviewerId);
    const tstEmp = f2Employees.find((e) => e.employeeId === selectedTesterId);
    if (!revEmp && !tstEmp) {
      toast.error("Pilih minimal satu reviewer atau tester dari daftar pegawai F-2.");
      return;
    }
    await assignTaskMutation.mutateAsync({
      taskId: task.id,
      reviewerId: revEmp?.employeeId ?? null,
      reviewerName: revEmp?.name ?? null,
      testerId: tstEmp?.employeeId ?? null,
      testerName: tstEmp?.name ?? null,
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="3xl"
      title={header.title}
      description={header.desc}
      footer={
        <div className="flex items-center justify-between gap-3 w-full pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Tutup
          </Button>

          {/* Dynamic Footer Actions Based on Phase */}
          <div className="flex flex-wrap items-center gap-2">
            {userRole === "PROJECT_MANAGER" && status !== "DONE" && status !== "CANCELLED" && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsActiveChangeOpen(true)}
              >
                <FileEdit className="size-3.5" />
                <span>Ubah / Batalkan (MoM)</span>
              </Button>
            )}
            {/* 1. TODO (DRAFT/REJECTED) Actions */}
            {status === "TODO" && releaseState !== "RELEASED" && ["TECHNICAL_LEAD", "PROJECT_MANAGER"].includes(userRole) && (
              <>
                <Button
                  type="button"
                  variant="destructiveSubtle"
                  onClick={() => handleApproval("REJECTED")}
                  disabled={submitApprovalMutation.isPending}
                >
                  Tolak Draft
                </Button>
                <Button
                  type="button"
                  onClick={() => handleApproval("APPROVED")}
                  disabled={submitApprovalMutation.isPending}
                  loading={submitApprovalMutation.isPending}
                >
                  <Check className="size-3.5" />
                  <span>Setujui Rilis ({userRole === "TECHNICAL_LEAD" ? "TL" : "PM"})</span>
                </Button>
              </>
            )}

            {/* 2. TODO (RELEASED) Actions */}
            {status === "TODO" && releaseState === "RELEASED" && (
              <Button
                type="button"
                onClick={handleStartDevelopment}
                disabled={assignTaskMutation.isPending || updateStatusMutation.isPending}
                loading={assignTaskMutation.isPending || updateStatusMutation.isPending}
              >
                <span>Mulai Pengerjaan</span>
                <ArrowRight className="size-3.5" />
              </Button>
            )}

            {/* 3. IN_PROGRESS Actions */}
            {status === "IN_PROGRESS" && (
              <Button
                type="button"
                onClick={handleRequestCodeReview}
                disabled={updateStatusMutation.isPending}
                loading={updateStatusMutation.isPending}
              >
                <span>Ajukan Peninjauan</span>
                <ArrowRight className="size-3.5" />
              </Button>
            )}

            {/* 4. IN_REVIEW Actions */}
            {status === "IN_REVIEW" && (
              <div className="flex flex-wrap items-center gap-2">
                {canSubmitActiveStage && !stageProgress.bothPassed && (
                  <>
                    <Button
                      type="button"
                      variant="destructiveSubtle"
                      onClick={() => handleActiveReviewDecision("REJECTED")}
                      disabled={submitReviewMutation.isPending}
                    >
                      <RotateCcw className="size-3.5" />
                      <span>Tolak {stageProgress.activeStage} (Rework)</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => handleActiveReviewDecision("PASSED")}
                      disabled={submitReviewMutation.isPending}
                      loading={submitReviewMutation.isPending}
                    >
                      <Check className="size-3.5" />
                      <span>Lolos {stageProgress.activeStage}</span>
                    </Button>
                  </>
                )}

                {userRole === "TECHNICAL_LEAD" && (
                  <Button
                    type="button"
                    variant={isPmVerified ? "success" : "muted"}
                    onClick={() => tlSignoffMutation.mutate()}
                    disabled={tlSignoffMutation.isPending || !isPmVerified}
                    loading={tlSignoffMutation.isPending}
                    title={!isPmVerified ? "Terkunci: 3 sub-item ceklis PM wajib dicentang terlebih dahulu" : undefined}
                  >
                    {isPmVerified ? <Check className="size-3.5" /> : <Lock className="size-3.5" />}
                    <span>{isPmVerified ? "Otorisasi Sign-Off DONE (TL)" : "Sign-Off DONE (Terkunci · Menunggu Ceklis PM)"}</span>
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Core Task Identity Card */}
        <Card size="md" className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Badge variant="default" size="sm" shape="rounded" mono>
                  {task.taskCode}
                </Badge>
                <span className="font-semibold text-xs text-muted-foreground">
                  {task.module?.name || task.moduleName || "Modul Utama"} {task.feature?.name || task.featureName ? `· ${task.feature?.name || task.featureName}` : ""}
                </span>
              </div>
              <h3 className="text-base font-bold text-foreground">{task.title}</h3>
            </div>

            <div className="text-right shrink-0">
              <span className="font-mono text-xs font-bold text-primary">{Number(task.estimatedManHours) || 8} Jam Estimasi</span>
              <p className="text-[10px] text-muted-foreground mt-0.5">Tenggat: {task.targetDeadline ? task.targetDeadline.split("T")[0] : "-"}</p>
            </div>
          </div>

          {task.description && <p className="text-xs text-muted-foreground leading-relaxed pt-2 border-t border-border/60">{task.description}</p>}

          {/* Quick Metrics Badges */}
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <Badge variant={task.complexityWeight || "LOW"} size="sm">
              Bobot: {task.complexityWeight}
            </Badge>
            <Badge variant="outline" size="sm" shape="rounded" casing="normal">
              PIC: <b>{task.assigneeName || "Belum Ditugaskan"}</b>
            </Badge>
            <Badge variant={task.status} size="sm">
              Status: {task.status}
            </Badge>
          </div>
        </Card>

        {/* 1. FASE TODO DISUSUN: DUAL-APPROVAL STATUS */}
        {status === "TODO" && releaseState !== "RELEASED" && (
          <Card size="md" className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <ShieldCheck className="size-4 text-primary" />
                Status Persetujuan Rilis (Dual-Approval)
              </h4>
              <span className="text-[11px] text-muted-foreground">Keduanya wajib APPROVED</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-lg border border-border bg-muted/30 flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold text-muted-foreground">Technical Lead (TL)</span>
                  <p className="text-xs font-bold text-foreground">{tlApproval?.approverName || "Menunggu TL"}</p>
                </div>
                <Badge variant={tlApproval?.status === "APPROVED" ? "APPROVED" : tlApproval?.status || "PENDING"}>
                  {tlApproval?.status || "PENDING"}
                </Badge>
              </div>

              <div className="p-3 rounded-lg border border-border bg-muted/30 flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold text-muted-foreground">Project Manager (PM)</span>
                  <p className="text-xs font-bold text-foreground">{pmApproval?.approverName || "Menunggu PM"}</p>
                </div>
                <Badge variant={pmApproval?.status === "APPROVED" ? "APPROVED" : pmApproval?.status || "PENDING"}>
                  {pmApproval?.status || "PENDING"}
                </Badge>
              </div>
            </div>

            {["TECHNICAL_LEAD", "PROJECT_MANAGER"].includes(userRole) && (
              <div className="space-y-1 pt-2">
                <Label>Catatan Keputusan Approval (Opsional)</Label>
                <Input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Berikan alasan atau catatan persetujuan..." />
              </div>
            )}
          </Card>
        )}

        {/* 2. FASE TODO SIAP (RELEASED): ASSIGNEE SELECTION */}
        {status === "TODO" && releaseState === "RELEASED" && (
          <Card size="md" surface="subtle" className="space-y-3">
            <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
              <UserCheck className="size-4 text-primary" />
              Tentukan Pelaksana (PIC)
            </h4>
            <p className="text-xs text-muted-foreground">Tugas telah lolos Dual-Approval (fase Siap). Sebelum dikerjakan, tentukan pelaksana yang bertanggung jawab.</p>

            <div className="space-y-1.5 pt-1">
              <Label>Pilih Pelaksana (PIC dari Modul SDM F-2)</Label>
              {employeesError ? (
                <Alert variant="destructive" size="sm">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span>Gagal memuat daftar pegawai F-2 (503 UPSTREAM_UNAVAILABLE).</span>
                    <Button type="button" size="xs" variant="outline" onClick={() => refetchEmployees()}>
                      <RefreshCw className="size-3 mr-1" />
                      Coba Lagi
                    </Button>
                  </div>
                </Alert>
              ) : (
                <Select
                  value={selectedAssigneeId}
                  onChange={(e) => setSelectedAssigneeId(e.target.value)}
                  disabled={isExecutorRole(user?.role) || isLoadingEmployees}
                >
                  <option value="">
                    {isLoadingEmployees ? "Memuat daftar pegawai F-2..." : "Pilih pegawai pelaksana"}
                  </option>
                  {f2Employees.map((emp) => (
                    <option key={emp.employeeId} value={emp.employeeId}>
                      {emp.name}{emp.position ? ` (${emp.position})` : ""}
                    </option>
                  ))}
                </Select>
              )}
              {isExecutorRole(user?.role) && <p className="text-[10px] text-muted-foreground">Sebagai Pelaksana, tugas otomatis ditetapkan ke akun Anda sendiri.</p>}
            </div>
          </Card>
        )}

        {/* 3. FASE IN_PROGRESS: REWORK ALERT & PROGRESS */}
        {status === "IN_PROGRESS" && (
          <div className="space-y-3">
            {isRework && (
              <Alert variant="warning" className="space-y-2">
                <div className="flex items-center gap-2 font-bold text-xs">
                  <AlertTriangle className="size-4 text-warning" />
                  <span>Perhatian: Tugas dalam Status Rework (Revisi Peninjauan)</span>
                </div>
                {reviewLogs.find((l) => l.result === "REJECTED")?.notes && (
                  <Card size="md" padding="xs" surface="warningOutline">
                    <p className="text-xs">
                      Catatan Review: "<b>{reviewLogs.find((l) => l.result === "REJECTED")?.notes}</b>"
                    </p>
                  </Card>
                )}
              </Alert>
            )}

            <Card size="md" className="flex items-center justify-between">
              <div className="text-xs">
                <p className="font-semibold text-foreground">Pelaksana Aktif (PIC)</p>
                <p className="text-muted-foreground mt-0.5">{task.assigneeName || "Belum Ditugaskan"}</p>
              </div>
              <Badge variant="IN_PROGRESS">DIKERJAKAN</Badge>
            </Card>
          </div>
        )}

        {/* 4. FASE IN_REVIEW: SUB-STAGES PER TASKTYPE, REVIEWER/TESTER & TWO-GATE DOD */}
        {status === "IN_REVIEW" && (
          <div className="space-y-3">
            {/* Sub-tahap IN_REVIEW sesuai taskType */}
            <Card size="md" className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <ShieldCheck className="size-4 text-primary" />
                  Sub-Tahap Peninjauan ({task.taskType})
                </h4>
                <Badge variant="outline" size="xs" mono>
                  Aktif: {stageProgress.bothPassed ? "SIAP SIGN-OFF" : stageProgress.activeStage}
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="p-2.5 rounded-lg border border-border bg-muted/30 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-foreground">
                      1. {getReviewTypeLabel(stageProgress.stages[0])}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Pemeriksa: {task.reviewerName || "TL / PM"}
                    </p>
                  </div>
                  <Badge variant={stageProgress.stage1Passed ? "APPROVED" : "PENDING"} size="xs">
                    {stageProgress.stage1Passed ? "LOLOS" : "MENUNGGU"}
                  </Badge>
                </div>

                <div className="p-2.5 rounded-lg border border-border bg-muted/30 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-foreground">
                      2. {getReviewTypeLabel(stageProgress.stages[1])}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Penguji: {task.testerName || "TL / PM"}
                    </p>
                  </div>
                  <Badge variant={stageProgress.stage2Passed ? "APPROVED" : "PENDING"} size="xs">
                    {stageProgress.stage2Passed ? "LOLOS" : "MENUNGGU"}
                  </Badge>
                </div>
              </div>

              {["TECHNICAL_LEAD", "PROJECT_MANAGER"].includes(userRole) && !employeesError && f2Employees.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-border/60 items-end">
                  <div>
                    <Label size="sm">Reviewer ({stageProgress.stages[0]})</Label>
                    <Select sizeVariant="sm" value={selectedReviewerId} onChange={(e) => setSelectedReviewerId(e.target.value)}>
                      <option value="">Default TL / PM</option>
                      {f2Employees.map((emp) => (
                        <option key={emp.employeeId} value={emp.employeeId}>
                          {emp.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <Label size="sm">Tester ({stageProgress.stages[1]})</Label>
                    <Select sizeVariant="sm" value={selectedTesterId} onChange={(e) => setSelectedTesterId(e.target.value)}>
                      <option value="">Default TL / PM</option>
                      {f2Employees.map((emp) => (
                        <option key={emp.employeeId} value={emp.employeeId}>
                          {emp.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleAssignReviewerTester}
                    disabled={assignTaskMutation.isPending}
                  >
                    Simpan Pemeriksa
                  </Button>
                </div>
              )}

              {!stageProgress.bothPassed && (
                <div>
                  <Label size="sm">
                    Catatan Temuan / Review (Wajib jika Tolak / Rework)
                  </Label>
                  <Textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Tuliskan hasil pemeriksaan atau temuan bug yang wajib diperbaiki..."
                    rows={2}
                  />
                </div>
              )}
            </Card>

            {/* Two-Gate DoD Status with 3-Item PM Checklist */}
            <Card size="md" className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Gerbang DoD: Ceklis PM (3 Sub-Item) &amp; Sign-Off TL
                </h4>
                <Badge variant={isPmVerified ? "APPROVED" : "PENDING"} size="xs">
                  {isPmVerified ? "PM VERIFIED" : "CEKLIS PM BELUM"}
                </Badge>
              </div>

              <PmChecklistSection
                task={task}
                isPm={userRole === "PROJECT_MANAGER"}
                isPending={pmVerifyMutation.isPending}
                onVerify={(checklist) => pmVerifyMutation.mutate(checklist)}
              />

              {/* Gate 2: TL Sign-off status & lock explanation */}
              <div className="p-3 rounded-lg border border-border bg-muted/30 space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-foreground">Gerbang 2: Sign-Off TL</span>
                  {isTlSigned ? (
                    <Badge variant="APPROVED" size="xs">DISAHKAN</Badge>
                  ) : isPmVerified ? (
                    <Badge variant="WARNING" size="xs">SIAP SIGN-OFF TL</Badge>
                  ) : (
                    <Badge variant="PENDING" size="xs">TERKUNCI</Badge>
                  )}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {isTlSigned
                    ? `Disahkan oleh ${task.tlSignedBy || "TL"}${task.tlSignedAt ? ` (${formatDateTime(task.tlSignedAt)})` : ""}.`
                    : isPmVerified
                      ? "Ceklis PM lengkap. Technical Lead kini dapat menekan tombol Otorisasi Sign-Off DONE."
                      : "Tombol Sign-off DONE terkunci sebelum seluruh 3 sub-item ceklis PM diverifikasi."}
                </p>
              </div>
            </Card>
          </div>
        )}

        {/* 6. FASE DONE: LOCKED TERMINAL VIEW */}
        {status === "DONE" && (
          <Alert variant="successSoft" className="space-y-3">
            <div className="flex items-center gap-2 text-success font-bold text-xs">
              <Lock className="size-4" />
              <span>Status Final (Terkunci Permanen)</span>
            </div>
            <p className="text-xs text-muted-foreground">Tugas ini telah melewati seluruh siklus agile: verifikasi ceklis PM dan otorisasi pengesahan akhir TL.</p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs pt-2 border-t border-success-subtle-border">
              <Card size="sm" padding="xs">
                <span className="text-[10px] text-muted-foreground">Verifikasi PM</span>
                <p className="font-semibold text-foreground truncate">{task.pmVerifiedBy || "PM"}</p>
              </Card>
              <Card size="sm" padding="xs">
                <span className="text-[10px] text-muted-foreground">Sign-Off Akhir TL</span>
                <p className="font-semibold text-foreground truncate">{task.tlSignedBy || "TL"}</p>
              </Card>
              <Card size="sm" padding="xs">
                <span className="text-[10px] text-muted-foreground">Estimasi Man-Hour</span>
                <p className="font-semibold text-foreground truncate">{task.actualManHours || task.estimatedManHours} Jam Selesai</p>
              </Card>
            </div>
          </Alert>
        )}
        {/* 7. DEPENDENSI PRASYARAT */}
        {(() => {
          const deps = liveDeps.length > 0 ? liveDeps : task.dependencies ?? [];
          const canManageDeps =
            ["TECHNICAL_LEAD", "PROJECT_MANAGER"].includes(userRole) &&
            status !== "DONE" &&
            status !== "CANCELLED";
          const candidatePrereqs = allProjectTasks.filter(
            (t) =>
              t.id !== task.id &&
              t.status !== "CANCELLED" &&
              !deps.some((d) => d.prerequisiteTaskId === t.id),
          );

          return (
            <Card size="md" className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Link2 className="size-3.5 text-primary" />
                  Dependensi Tugas Prasyarat ({deps.length})
                </h4>
                <span className="text-[10px] text-muted-foreground">
                  HARD_BLOCK memblokir mulai kerja · WARNING meminta konfirmasi
                </span>
              </div>

              {deps.length === 0 ? (
                <p className="text-[11px] text-muted-foreground italic">
                  Tidak ada tugas prasyarat yang terdaftar.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {deps.map((dep) => (
                    <div
                      key={dep.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg border border-border bg-muted/30 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Badge
                          variant={dep.dependencyType === "HARD_BLOCK" ? "destructive" : "warning"}
                          size="xs"
                        >
                          {dep.dependencyType}
                        </Badge>
                        <span className="font-mono text-[11px] font-semibold text-primary shrink-0">
                          {dep.prerequisiteTask?.taskCode || dep.prerequisiteTaskId.slice(0, 8)}
                        </span>
                        <span className="truncate text-foreground font-medium">
                          {dep.prerequisiteTask?.title || "Tugas Prasyarat"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {dep.prerequisiteTask?.status && (
                          <Badge variant={dep.prerequisiteTask.status} size="xs">
                            {dep.prerequisiteTask.status}
                          </Badge>
                        )}
                        {canManageDeps && (
                          <Button
                            type="button"
                            variant="ghostMuted"
                            size="iconXs"
                            disabled={removeDepMutation.isPending}
                            onClick={() => removeDepMutation.mutate(dep.id)}
                            aria-label="Hapus dependensi"
                          >
                            <Trash2 className="size-3 text-destructive" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {canManageDeps && (
                <div className="grid grid-cols-1 sm:grid-cols-6 gap-2 pt-2 border-t border-border/60 items-end">
                  <div className="sm:col-span-3">
                    <Label size="sm">Tambah Prasyarat</Label>
                    <Select
                      sizeVariant="sm"
                      value={newPrereqId}
                      onChange={(e) => setNewPrereqId(e.target.value)}
                    >
                      <option value="">Pilih tugas prasyarat...</option>
                      {candidatePrereqs.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.taskCode} — {t.title} ({t.status})
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="sm:col-span-2">
                    <Label size="sm">Tipe Dependensi</Label>
                    <Select
                      sizeVariant="sm"
                      value={newDepType}
                      onChange={(e) => setNewDepType(e.target.value as DependencyType)}
                    >
                      <option value="HARD_BLOCK">HARD_BLOCK</option>
                      <option value="WARNING">WARNING</option>
                    </Select>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!newPrereqId || addDepMutation.isPending}
                    loading={addDepMutation.isPending}
                    onClick={async () => {
                      if (!newPrereqId) return;
                      await addDepMutation.mutateAsync({
                        prerequisiteTaskId: newPrereqId,
                        dependencyType: newDepType,
                      });
                      setNewPrereqId("");
                    }}
                  >
                    <Plus className="size-3 mr-1" />
                    Tambah
                  </Button>
                </div>
              )}
            </Card>
          );
        })()}

        {/* 8. AUDIT TRAIL & RIWAYAT PERUBAHAN (F-09) */}
        <AuditTrailTimeline taskId={task.id} />
      </div>

      <ActiveTaskChangeModal
        isOpen={isActiveChangeOpen}
        onClose={() => setIsActiveChangeOpen(false)}
        task={task}
      />

      <DependencyGuardModal
        isOpen={Boolean(depGuardState)}
        mode={depGuardState?.mode ?? "HARD_BLOCK"}
        task={task}
        items={depGuardState?.items ?? []}
        message={depGuardState?.message}
        isConfirming={updateStatusMutation.isPending}
        onClose={() => setDepGuardState(null)}
        onConfirmWarning={async () => {
          if (!depGuardState) return;
          const { chosenId, chosenName } = depGuardState;
          setDepGuardState(null);
          await updateStatusMutation.mutateAsync({
            taskId: task.id,
            status: "IN_PROGRESS",
            assigneeId: chosenId ?? task.assigneeId,
            assigneeName: chosenName ?? task.assigneeName,
            confirmWarnings: true,
          });
        }}
      />
    </Modal>
  );
});

TaskDetailModal.displayName = "TaskDetailModal";
export default TaskDetailModal;
