// src/Components/Modals/ReviewModal.tsx
import React, { memo } from "react";
import { useReviewForm } from "@/Hooks/useReviewForm";
import { Modal } from "@/Components/Elements/Modal";
import { Alert } from "@/Components/Elements/Alert";
import { Badge } from "@/Components/Elements/Badge";
import { Button } from "@/Components/Elements/Button";
import { Textarea } from "@/Components/Elements/Textarea";
import { Select } from "@/Components/Elements/Select";
import { Label } from "@/Components/Elements/Label";
import { getReviewTypeLabel } from "@/Utils/taskUtils";
import type { ReviewResult, ReviewType, Task } from "@/Types/task";
import {
  FileCode2,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Sparkles,
  Lock,
  UserCheck,
} from "lucide-react";

export interface ReviewModalProps {
  task: Task | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  initialReviewType?: ReviewType;
  initialResult?: ReviewResult;
}

export const ReviewModal = memo<ReviewModalProps>(
  ({ task, isOpen, onClose, initialReviewType, initialResult }) => {
    const {
      register,
      errors,
      expectedStages,
      stageProgress,
      reviewType,
      result,
      setResult,
      canSubmitCurrentReview,
      handleSubmit,
      isPending,
    } = useReviewForm(task, onClose, initialReviewType, initialResult);

    if (!task) return null;

    const isStageTwoBlocked =
      reviewType === expectedStages[1] && !stageProgress.stage1Passed && result === "PASSED";

    return (
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        maxWidth="2xl"
        title={
          <div className="flex items-center gap-2">
            <FileCode2 className="size-5 text-purple-subtle-foreground" />
            <span>Sub-Tahap Peninjauan (IN_REVIEW · {task.taskType})</span>
          </div>
        }
        description={
          <div className="wrap-break-word leading-relaxed">
            Catat hasil sub-tahap peninjauan untuk tugas{" "}
            <strong className="font-mono text-foreground">{task.taskCode}</strong>: "{task.title}".
          </div>
        }
        footer={
          <>
            <Button variant="outline" onClick={onClose} disabled={isPending}>
              Batal
            </Button>
            <Button
              type="submit"
              form="submit-review-form"
              variant={result === "REJECTED" ? "destructive" : "primary"}
              loading={isPending}
              disabled={!canSubmitCurrentReview || isStageTwoBlocked}
            >
              {result === "REJECTED" ? (
                <>
                  <RotateCcw className="size-3.5 mr-1" />
                  Tolak &amp; Kembalikan ke Dikerjakan (Rework)
                </>
              ) : (
                <>
                  <CheckCircle2 className="size-3.5 mr-1" />
                  Loloskan Sub-Tahap (PASSED)
                </>
              )}
            </Button>
          </>
        }
      >
        <form id="submit-review-form" onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Reviewer / Tester assignments */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-lg bg-muted/40 border border-border">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                  Pemeriksa Tahap 1 ({expectedStages[0]})
                </span>
                <span className="font-semibold text-foreground flex items-center gap-1 mt-0.5">
                  <UserCheck className="size-3 text-primary" />
                  {task.reviewerName || "TL / PM (Default)"}
                </span>
              </div>
              <Badge variant={stageProgress.stage1Passed ? "APPROVED" : "PENDING"} size="xs">
                {stageProgress.stage1Passed ? "LOLOS" : "MENUNGGU"}
              </Badge>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                  Penguji Tahap 2 ({expectedStages[1]})
                </span>
                <span className="font-semibold text-foreground flex items-center gap-1 mt-0.5">
                  <UserCheck className="size-3 text-primary" />
                  {task.testerName || "TL / PM (Default)"}
                </span>
              </div>
              <Badge variant={stageProgress.stage2Passed ? "APPROVED" : "PENDING"} size="xs">
                {stageProgress.stage2Passed ? "LOLOS" : "MENUNGGU"}
              </Badge>
            </div>
          </div>

          {!canSubmitCurrentReview && (
            <Alert variant="warning" size="sm">
              <div className="text-[11px] leading-relaxed flex items-start gap-2">
                <Lock className="size-4 shrink-0 mt-0.5" />
                <div>
                  <b>Akses Role Terbatas:</b> Hanya pemeriksa/penguji yang ditugaskan untuk tahap{" "}
                  <b>{reviewType}</b>, Technical Lead, atau Project Manager yang berwenang mengirim hasil.
                </div>
              </div>
            </Alert>
          )}

          {isStageTwoBlocked && (
            <Alert variant="warning" size="sm">
              <div className="text-[11px] leading-relaxed flex items-start gap-2">
                <Lock className="size-4 shrink-0 mt-0.5" />
                <div>
                  <b>Urutan Sub-Tahap:</b> Tahap <b>{expectedStages[0]}</b> wajib lolos (PASSED)
                  terlebih dahulu sebelum <b>{expectedStages[1]}</b> dapat diloloskan.
                </div>
              </div>
            </Alert>
          )}

          {/* Review Type Selection based on taskType */}
          <div>
            <Label required>Sub-Tahap Pemeriksaan (Tipe: {task.taskType})</Label>
            <Select {...register("review_type")} error={Boolean(errors.review_type)}>
              {expectedStages.map((stage) => (
                <option key={stage} value={stage}>
                  {getReviewTypeLabel(stage)}
                </option>
              ))}
            </Select>
          </div>

          {/* Decision Toggle */}
          <div>
            <Label required>Keputusan Pemeriksaan</Label>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={result === "PASSED" ? "choiceSuccess" : "choice"}
                size="choice"
                onClick={() => setResult("PASSED")}
              >
                <CheckCircle2 className="size-4 text-success" />
                <span>Lolos (PASSED)</span>
              </Button>

              <Button
                type="button"
                variant={result === "REJECTED" ? "choiceDestructive" : "choice"}
                size="choice"
                onClick={() => setResult("REJECTED")}
              >
                <XCircle className="size-4 text-destructive" />
                <span>Tolak / Revisi (REJECTED)</span>
              </Button>
            </div>
          </div>

          {/* Dynamic Warning for Rework */}
          {result === "REJECTED" ? (
            <Alert variant="destructive" size="sm">
              <div className="text-[11px] leading-relaxed flex items-start gap-2">
                <RotateCcw className="size-4 text-destructive shrink-0 mt-0.5" />
                <div>
                  <b>Otomasi Alur Rework:</b> Menolak sub-tahap ini otomatis mengembalikan tugas ke
                  kolom <b>Dikerjakan (IN_PROGRESS)</b> dengan tag <b>Rework</b> dan mereset
                  verifikasi PM. Catatan temuan wajib diisi.
                </div>
              </div>
            </Alert>
          ) : (
            <Alert variant="success" size="sm">
              <div className="text-[11px] leading-relaxed flex items-start gap-2">
                <Sparkles className="size-4 text-success shrink-0 mt-0.5" />
                <div>
                  Sub-tahap lolos verifikasi. Setelah semua sub-tahap lulus, PM dapat mengisi 3 item
                  ceklis DoD sebelum TL melakukan Sign-off DONE.
                </div>
              </div>
            </Alert>
          )}

          {/* Notes */}
          <div>
            <Label required={result === "REJECTED"}>
              Catatan Temuan / Deskripsi Revisi{" "}
              {result === "REJECTED" ? "(Wajib diisi untuk Rework)" : "(Opsional)"}
            </Label>
            <Textarea
              placeholder={
                result === "REJECTED"
                  ? "Jelaskan temuan, langkah reproduksi bug, atau hal yang wajib diperbaiki pelaksana..."
                  : "Catatan positif hasil pemeriksaan..."
              }
              rows={3}
              error={Boolean(errors.notes)}
              {...register("notes")}
            />
            {errors.notes && (
              <p className="text-[11px] text-destructive mt-1 font-medium">{errors.notes.message}</p>
            )}
          </div>
        </form>
      </Modal>
    );
  },
);

ReviewModal.displayName = "ReviewModal";
export default ReviewModal;
