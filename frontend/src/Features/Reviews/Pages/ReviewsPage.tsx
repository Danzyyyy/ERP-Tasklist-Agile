// src/Features/Reviews/Pages/ReviewsPage.tsx
import React, { useState, useMemo, useEffect } from "react";
import { useReviewsOverview, type ReviewTabType } from "../Hooks/useReviewsOverview";
import { useAuth } from "@/Hooks/useAuth";
import { useSubmitReview } from "@/Hooks/useSubmitReview";
import { usePmVerify } from "@/Hooks/usePmVerify";
import { useTlSignoff } from "@/Hooks/useTlSignoff";
import { useDocumentTitle } from "@/Hooks/useDocumentTitle";
import {
  Check,
  Clock,
  RefreshCw,
  AlertCircle,
  ShieldAlert,
  CheckCircle2,
  Lock,
  Unlock,
  ShieldCheck,
  ArrowRight,
  UserCheck,
  RotateCcw,
} from "lucide-react";
import { Alert } from "@/Components/Elements/Alert";
import { Button } from "@/Components/Elements/Button";
import { Badge } from "@/Components/Elements/Badge";
import { Card } from "@/Components/Elements/Card";
import { Label } from "@/Components/Elements/Label";
import { Textarea } from "@/Components/Elements/Textarea";
import { Tabs, TabsList, TabsTrigger } from "@/Components/Elements/Tabs";
import { cn } from "@/Utils/cn";
import {
  canRoleSubmitReview,
  getReviewStageStatus,
  getReviewTypeLabel,
  getTaskAssigneeName,
  isTaskRework,
} from "@/Utils/taskUtils";
import { toast } from "sonner";
import type { Task } from "@/Types/task";

export const ReviewsPage: React.FC = () => {
  useDocumentTitle(
    "Pemeriksaan & Pengujian",
    "Peninjauan IN_REVIEW sesuai taskType, verifikasi ceklis PM, dan otorisasi pengesahan akhir TL (Definition of Done).",
  );

  const { user } = useAuth();
  const userRole = user?.role || "ASSIGNEE";
  const userId = user?.id;

  const { tab, setTab, tabCounts, relevantTasks, refetch, isLoading, getEmptyMessage } =
    useReviewsOverview();

  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [reviewDecision, setReviewDecision] = useState<"PASS" | "REVISE">("PASS");
  const [reviewNotes, setReviewNotes] = useState("");

  useEffect(() => {
    if (selectedTaskId && !relevantTasks.some((t) => t.id === selectedTaskId)) {
      setSelectedTaskId(relevantTasks[0]?.id || null);
      setReviewNotes("");
      setReviewDecision("PASS");
    }
  }, [relevantTasks, selectedTaskId]);

  const handleSelectTask = (taskId: string) => {
    setSelectedTaskId(taskId);
    setReviewDecision("PASS");
    setReviewNotes("");
  };

  const currentTask: Task | undefined = useMemo(() => {
    if (selectedTaskId) {
      const found = relevantTasks.find((t) => t.id === selectedTaskId);
      if (found) return found;
    }
    return relevantTasks[0];
  }, [selectedTaskId, relevantTasks]);

  const stageProgress = useMemo(() => getReviewStageStatus(currentTask), [currentTask]);

  const submitReviewMutation = useSubmitReview(currentTask?.id, () => {
    refetch();
    setReviewNotes("");
    setReviewDecision("PASS");
  });

  const pmVerifyMutation = usePmVerify(currentTask?.id, () => {
    refetch();
  });

  const tlSignoffMutation = useTlSignoff(currentTask?.id, () => {
    refetch();
  });

  const isPmVerified = Boolean(currentTask?.isPmVerified);
  const isTlSigned = Boolean(currentTask?.isTlSigned);

  const canPmVerify = userRole === "PROJECT_MANAGER";
  const canTlSignoff = userRole === "TECHNICAL_LEAD";
  const canSubmitActiveStage = Boolean(
    currentTask &&
      currentTask.status === "IN_REVIEW" &&
      !stageProgress.bothPassed &&
      canRoleSubmitReview(user?.role, stageProgress.activeStage, currentTask, userId),
  );

  const handleRefresh = async () => {
    await refetch();
    toast.success("Antrean pemeriksaan berhasil diperbarui.");
  };

  const handleRejectActiveStage = async () => {
    if (!currentTask) return;
    if (!canRoleSubmitReview(user?.role, stageProgress.activeStage, currentTask, userId)) {
      toast.error(`Akses ditolak untuk tahap ${stageProgress.activeStage}.`);
      return;
    }
    if (reviewNotes.trim().length < 3) {
      setReviewDecision("REVISE");
      toast.error("Catatan temuan wajib diisi minimal 3 karakter sebelum menolak (Rework).");
      return;
    }
    await submitReviewMutation.mutateAsync({
      review_type: stageProgress.activeStage,
      result: "REJECTED",
      notes: reviewNotes.trim(),
    });
  };

  const handlePassActiveStage = async () => {
    if (!currentTask) return;
    if (!canRoleSubmitReview(user?.role, stageProgress.activeStage, currentTask, userId)) {
      toast.error(`Akses ditolak untuk tahap ${stageProgress.activeStage}.`);
      return;
    }
    const notes =
      reviewNotes.trim() ||
      `Pemeriksaan ${stageProgress.activeStage} lolos (PASSED) oleh ${user?.name || userRole}.`;
    await submitReviewMutation.mutateAsync({
      review_type: stageProgress.activeStage,
      result: "PASSED",
      notes,
    });
  };

  const handleSavePmVerification = async () => {
    if (!currentTask) return;
    if (!canPmVerify) {
      toast.error(
        "Akses ditolak. Hanya peran Project Manager yang berwenang melakukan verifikasi kelayakan.",
      );
      return;
    }
    await pmVerifyMutation.mutateAsync({
      DELIVERABLE_MATCHES_SCOPE: true,
      REVIEW_AND_TEST_PASSED: true,
      DOCUMENTATION_AND_HANDOVER_READY: true,
    });
  };

  const handleTlFinalSignoff = async () => {
    if (!currentTask) return;
    if (!canTlSignoff) {
      toast.error(
        "Hanya Technical Lead yang berwenang melakukan final sign-off penutupan tugas.",
      );
      return;
    }
    if (!isPmVerified) {
      toast.error(
        "Verifikasi kelayakan PM (Gerbang 1) wajib dipenuhi sebelum TL dapat mengesahkan tugas menjadi Done.",
      );
      return;
    }
    await tlSignoffMutation.mutateAsync();
  };

  return (
    <div className="space-y-4">
      <Card
        size="md"
        padding="lg"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Peninjauan Kualitas &amp; Pengesahan Tugas
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            Sub-tahap IN_REVIEW per taskType, penugasan reviewer/tester, verifikasi ceklis PM, dan pengesahan akhir TL.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            onClick={handleRefresh}
            disabled={isLoading}
            loading={isLoading}
            className="shrink-0"
          >
            <RefreshCw className={cn("size-3.5", isLoading && "animate-spin")} />
            <span>Segarkan Antrean</span>
          </Button>
        </div>
      </Card>

      {/* Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border">
        <Tabs
          value={tab}
          onValueChange={(val) => setTab(val as ReviewTabType)}
          variant="underline"
          className="w-auto min-w-0"
        >
          <TabsList bordered={false}>
            <TabsTrigger value="ALL">Semua ({tabCounts.all})</TabsTrigger>
            <TabsTrigger value="STAGE_1">Sub-Tahap 1 ({tabCounts.stage1})</TabsTrigger>
            <TabsTrigger value="STAGE_2">Sub-Tahap 2 ({tabCounts.stage2})</TabsTrigger>
            <TabsTrigger value="SIGNOFF">Siap Sign-Off ({tabCounts.signoff})</TabsTrigger>
          </TabsList>
        </Tabs>

        <span className="text-xs text-muted-foreground font-mono self-end sm:self-auto pb-2 shrink-0">
          {relevantTasks.length} tugas dalam antrean saat ini
        </span>
      </div>

      {/* 2-Column Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-foreground">Antrean Peninjauan</h3>
            <Badge variant="primary" size="sm" mono>
              {String(relevantTasks.length).padStart(2, "0")}
            </Badge>
          </div>

          <div className="space-y-3">
            {relevantTasks.map((t) => {
              const isSelected = currentTask?.id === t.id;
              const picName = getTaskAssigneeName(t);
              const modCode = t.module?.code || t.moduleCode || "MOD";
              const taskCode = t.taskCode || "#TSK";
              const rework = isTaskRework(t);

              return (
                <Card
                  key={t.id}
                  size="md"
                  surface={isSelected ? "primaryTint" : "default"}
                  interactive={isSelected ? "none" : "primary"}
                  onClick={() => handleSelectTask(t.id)}
                  className="cursor-pointer space-y-2"
                >
                  <div className="text-[11px] font-mono text-muted-foreground flex items-center justify-between">
                    <span>
                      {taskCode} · {modCode} · {t.taskType}
                    </span>
                    <span className="font-sans font-bold">{t.estimatedManHours} Jam</span>
                  </div>
                  <h4 className="text-sm font-bold text-foreground line-clamp-1">{t.title}</h4>
                  <p className="text-xs text-muted-foreground">PIC: {picName}</p>
                  <div className="flex items-center justify-between pt-1 gap-1.5 flex-wrap">
                    <div className="flex items-center gap-1">
                      <Badge variant={t.status} size="sm" mono>
                        {t.status}
                      </Badge>
                      {rework && (
                        <Badge variant="REWORK" size="xs">
                          REWORK
                        </Badge>
                      )}
                    </div>
                    {t.isPmVerified && (
                      <span className="text-[10px] text-success font-bold flex items-center gap-1">
                        <Check className="size-3" /> PM Verified
                      </span>
                    )}
                  </div>
                </Card>
              );
            })}

            {relevantTasks.length === 0 && (
              <Card size="md" padding="lg" dashed className="flex flex-col items-center space-y-2">
                <AlertCircle className="size-6 text-muted-foreground" />
                <p className="text-xs text-muted-foreground text-center">{getEmptyMessage()}</p>
              </Card>
            )}
          </div>
        </div>

        {/* Right Column: Selected Task Inspection */}
        {currentTask ? (
          <Card size="md" padding="lg" className="lg:col-span-8 space-y-5">
            {/* Header */}
            <div className="space-y-1 pb-4 border-b border-border">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-xs text-muted-foreground">
                  {currentTask.taskCode || "#TSK"} /{" "}
                  {currentTask.module?.code || currentTask.moduleCode || "MOD"}
                </span>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" size="xs" mono>
                    {currentTask.taskType}
                  </Badge>
                  <Badge variant={currentTask.status} size="sm" shape="rounded" mono>
                    {currentTask.status}
                  </Badge>
                </div>
              </div>

              <h3 className="text-xl font-bold text-foreground">{currentTask.title}</h3>
              <p className="text-xs text-muted-foreground">
                PIC: {getTaskAssigneeName(currentTask)} · Reviewer:{" "}
                {currentTask.reviewerName || "TL / PM"} · Tester:{" "}
                {currentTask.testerName || "TL / PM"} · {currentTask.estimatedManHours} Jam · Tenggat:{" "}
                {currentTask.targetDeadline ? currentTask.targetDeadline.split("T")[0] : "-"}
              </p>
            </div>

            {/* 3 Stage Progress Cards matching taskType */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Sub-tahap 1 */}
              <div
                className={cn(
                  "p-3 rounded-xl border flex items-center gap-2.5",
                  currentTask.status === "DONE" || stageProgress.stage1Passed
                    ? "border-success-subtle-border bg-success-subtle/40 text-success-subtle-foreground"
                    : "border-primary bg-primary/5 ring-1 ring-primary",
                )}
              >
                {currentTask.status === "DONE" || stageProgress.stage1Passed ? (
                  <Check className="size-4 text-success shrink-0" />
                ) : (
                  <Clock className="size-4 text-primary shrink-0" />
                )}
                <div>
                  <h5 className="text-xs font-bold text-foreground">
                    1. {stageProgress.stages[0]}
                  </h5>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    {currentTask.status === "DONE" || stageProgress.stage1Passed
                      ? "Lolos (PASSED)"
                      : `Pemeriksa: ${currentTask.reviewerName || "TL / PM"}`}
                  </p>
                </div>
              </div>

              {/* Sub-tahap 2 */}
              <div
                className={cn(
                  "p-3 rounded-xl border flex items-center gap-2.5",
                  currentTask.status === "DONE" || stageProgress.stage2Passed
                    ? "border-success-subtle-border bg-success-subtle/40 text-success-subtle-foreground"
                    : stageProgress.stage1Passed
                      ? "border-primary bg-primary/5 ring-1 ring-primary"
                      : "border-border bg-card opacity-60",
                )}
              >
                {currentTask.status === "DONE" || stageProgress.stage2Passed ? (
                  <Check className="size-4 text-success shrink-0" />
                ) : (
                  <Clock className="size-4 text-muted-foreground shrink-0" />
                )}
                <div>
                  <h5 className="text-xs font-bold text-foreground">
                    2. {stageProgress.stages[1]}
                  </h5>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    {currentTask.status === "DONE" || stageProgress.stage2Passed
                      ? "Lolos (PASSED)"
                      : stageProgress.stage1Passed
                        ? `Penguji: ${currentTask.testerName || "TL / PM"}`
                        : "Menunggu sub-tahap 1"}
                  </p>
                </div>
              </div>

              {/* Stage 3: Pengesahan Selesai */}
              <div
                className={cn(
                  "p-3 rounded-xl border flex items-center gap-2.5",
                  currentTask.status === "DONE"
                    ? "border-success bg-success-subtle text-success-subtle-foreground ring-1 ring-success"
                    : stageProgress.bothPassed
                      ? "border-primary bg-primary/5 ring-1 ring-primary"
                      : "border-border bg-card opacity-60",
                )}
              >
                {currentTask.status === "DONE" ? (
                  <Check className="size-4 text-success shrink-0" />
                ) : (
                  <Clock className="size-4 text-muted-foreground shrink-0" />
                )}
                <div>
                  <h5 className="text-xs font-bold text-foreground">3. Ceklis PM &amp; Sign-off</h5>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    {currentTask.status === "DONE"
                      ? "Tugas resmi DONE"
                      : isPmVerified
                        ? "Menunggu sign-off TL"
                        : "Menunggu verifikasi PM"}
                  </p>
                </div>
              </div>
            </div>

            {currentTask.status === "DONE" ? (
              <Alert variant="successSoft" size="lg" className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-full bg-success text-success-foreground grid place-items-center shrink-0 shadow-md">
                    <ShieldCheck className="size-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-foreground">
                      Definition of Done Telah Terpenuhi (Terminal State)
                    </h4>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Tugas ini telah disahkan dan terkunci permanen.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
                  <Card size="md" padding="sm" surface="successOutline" className="space-y-1">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                      <UserCheck className="size-3 text-success" />
                      Gerbang 1: Verifikasi Kelayakan PM
                    </span>
                    <p className="font-bold text-foreground">
                      {currentTask.pmVerifiedBy || "Project Manager"}
                    </p>
                    <p className="text-[10px] font-mono text-muted-foreground">
                      {currentTask.pmVerifiedAt
                        ? currentTask.pmVerifiedAt.split("T")[0]
                        : "Terverifikasi"}
                    </p>
                  </Card>

                  <Card size="md" padding="sm" surface="successOutline" className="space-y-1">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                      <CheckCircle2 className="size-3 text-success" />
                      Gerbang 2: Otorisasi Akhir TL
                    </span>
                    <p className="font-bold text-foreground">
                      {currentTask.tlSignedBy || "Technical Lead"}
                    </p>
                    <p className="text-[10px] font-mono text-muted-foreground">
                      {currentTask.tlSignedAt
                        ? currentTask.tlSignedAt.split("T")[0]
                        : "Disahkan"}
                    </p>
                  </Card>
                </div>
              </Alert>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
                {/* Left Sub: Active IN_REVIEW Sub-stage Decision */}
                <div className="space-y-4">
                  <div className="space-y-3">
                    <h4 className="text-xs font-bold text-foreground">
                      {stageProgress.bothPassed
                        ? "Semua Sub-Tahap Peninjauan Lolos"
                        : getReviewTypeLabel(stageProgress.activeStage)}
                    </h4>

                    {!stageProgress.bothPassed ? (
                      <>
                        <div className="grid grid-cols-2 gap-2">
                          <Button
                            type="button"
                            variant={reviewDecision === "PASS" ? "choiceSuccess" : "choice"}
                            size="choice"
                            onClick={() => setReviewDecision("PASS")}
                          >
                            <CheckCircle2 className="size-3.5 text-success" />
                            <span>Lolos (PASSED)</span>
                          </Button>

                          <Button
                            type="button"
                            variant={reviewDecision === "REVISE" ? "choiceDestructive" : "choice"}
                            size="choice"
                            onClick={() => setReviewDecision("REVISE")}
                          >
                            <RotateCcw className="size-3.5 text-destructive" />
                            <span>Tolak (Rework)</span>
                          </Button>
                        </div>

                        <div className="space-y-1">
                          <Label
                            required={reviewDecision === "REVISE"}
                            size="bold"
                            tone={reviewDecision === "REVISE" ? "destructive" : "default"}
                          >
                            {reviewDecision === "REVISE"
                              ? "Catatan Temuan Wajib Diisi"
                              : "Catatan Pemeriksaan (Opsional)"}
                          </Label>
                          <Textarea
                            rows={3}
                            placeholder={
                              reviewDecision === "REVISE"
                                ? "Jelaskan temuan / bug yang wajib diperbaiki pelaksana..."
                                : "Tambahkan catatan pemeriksaan..."
                            }
                            value={reviewNotes}
                            onChange={(e) => setReviewNotes(e.target.value)}
                            error={reviewDecision === "REVISE" && reviewNotes.trim().length < 3}
                          />
                        </div>

                        <Button
                          type="button"
                          variant={reviewDecision === "PASS" ? "default" : "destructive"}
                          onClick={
                            reviewDecision === "PASS"
                              ? handlePassActiveStage
                              : handleRejectActiveStage
                          }
                          loading={submitReviewMutation.isPending}
                          disabled={!canSubmitActiveStage}
                          className="w-full"
                        >
                          {reviewDecision === "PASS" ? (
                            <>
                              <span>Loloskan {stageProgress.activeStage}</span>
                              <ArrowRight className="size-3.5" />
                            </>
                          ) : (
                            <span>Tolak &amp; Kembalikan ke Dikerjakan (Rework)</span>
                          )}
                        </Button>
                      </>
                    ) : (
                      <Alert variant="success" size="sm">
                        <div className="text-[11px] leading-relaxed">
                          Sub-tahap <b>{stageProgress.stages[0]}</b> dan{" "}
                          <b>{stageProgress.stages[1]}</b> telah lulus. Lanjutkan verifikasi PM dan
                          otorisasi Sign-Off TL di panel kanan.
                        </div>
                      </Alert>
                    )}
                  </div>
                </div>

                {/* Right Sub: Two-Gate DoD */}
                <div className="space-y-3.5">
                  <h4 className="text-xs font-bold text-foreground">
                    Verifikasi &amp; Pengesahan Akhir
                  </h4>

                  <Card size="md" padding="compact" className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                        <UserCheck className="size-3" />
                        Gerbang 1: Ceklis PM
                      </span>
                      {isPmVerified ? (
                        <Badge variant="success" size="xs" mono>
                          <Check className="size-2.5" />
                          TERVERIFIKASI
                        </Badge>
                      ) : (
                        <Badge variant="warning" size="xs" mono>
                          <Clock className="size-2.5" />
                          MENUNGGU PM
                        </Badge>
                      )}
                    </div>

                    <p className="text-xs text-muted-foreground">
                      {isPmVerified
                        ? `Diverifikasi oleh: ${currentTask.pmVerifiedBy || "Project Manager"} (${currentTask.pmVerifiedAt ? currentTask.pmVerifiedAt.split("T")[0] : "Lengkap"}).`
                        : "Project Manager memvalidasi 3 item ceklis DoD sebelum pintu pengesahan TL terbuka."}
                    </p>

                    <Button
                      type="button"
                      variant={isPmVerified ? "successSubtle" : canPmVerify ? "default" : "muted"}
                      size="sm"
                      onClick={handleSavePmVerification}
                      loading={pmVerifyMutation.isPending}
                      disabled={isPmVerified || !canPmVerify}
                      className="w-full"
                    >
                      <Check className="size-3.5" />
                      <span>
                        {isPmVerified
                          ? "Kelayakan PM Telah Disahkan ✓"
                          : canPmVerify
                            ? "Validasi 3 Item Ceklis PM"
                            : "Hanya PM yang Berwenang Memvalidasi"}
                      </span>
                    </Button>
                  </Card>

                  <Card size="md" padding="compact" className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                        {isTlSigned ? (
                          <CheckCircle2 className="size-3 text-success" />
                        ) : isPmVerified ? (
                          <Unlock className="size-3 text-primary" />
                        ) : (
                          <Lock className="size-3 text-muted-foreground" />
                        )}
                        Gerbang 2: Sign-Off TL
                      </span>
                      {isTlSigned ? (
                        <Badge variant="success" size="xs" mono>
                          DONE
                        </Badge>
                      ) : isPmVerified ? (
                        <Badge variant="purple" size="xs" mono>
                          SIAP DISAHKAN
                        </Badge>
                      ) : (
                        <Badge variant="default" size="xs" mono>
                          TERKUNCI
                        </Badge>
                      )}
                    </div>

                    <p className="text-xs text-muted-foreground">
                      {isTlSigned
                        ? `Disahkan oleh: ${currentTask.tlSignedBy || "Technical Lead"}. Tugas resmi DONE.`
                        : isPmVerified
                          ? "Gerbang 1 telah terverifikasi PM. Technical Lead dapat mengesahkan tugas ke DONE."
                          : "Terkunci. Memerlukan verifikasi 3 item ceklis PM terlebih dahulu."}
                    </p>

                    <Button
                      type="button"
                      variant={
                        isTlSigned ? "success" : isPmVerified && canTlSignoff ? "default" : "muted"
                      }
                      size="sm"
                      onClick={handleTlFinalSignoff}
                      loading={tlSignoffMutation.isPending}
                      disabled={!isPmVerified || isTlSigned || !canTlSignoff}
                      className="w-full"
                    >
                      <CheckCircle2 className="size-3.5" />
                      <span>
                        {isTlSigned
                          ? "Tugas Telah Di-Sign-off (DONE)"
                          : !isPmVerified
                            ? "Terkunci (Menunggu Ceklis PM)"
                            : canTlSignoff
                              ? "Otorisasi Sign-Off & Sahkan ke DONE"
                              : "Hanya TL yang Berwenang Melakukan Sign-off"}
                      </span>
                    </Button>
                  </Card>
                </div>
              </div>
            )}
          </Card>
        ) : (
          <Card
            size="md"
            padding="empty"
            dashed
            className="lg:col-span-8 flex flex-col items-center space-y-3"
          >
            <ShieldAlert className="size-8 text-muted-foreground" />
            <h4 className="text-sm font-bold text-foreground text-center">
              Tidak Ada Tugas yang Dipilih
            </h4>
            <p className="text-xs text-muted-foreground text-center">
              Pilih salah satu tugas dari antrean sebelah kiri untuk meninjau sub-tahap dan
              otorisasi.
            </p>
          </Card>
        )}
      </div>
    </div>
  );
};

export default ReviewsPage;
