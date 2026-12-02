// src/Components/Modals/SignOffModal.tsx
import React, { memo } from "react";
import { useSignOffForm } from "@/Hooks/useSignOffForm";
import { Modal } from "@/Components/Elements/Modal";
import { Button } from "@/Components/Elements/Button";
import { Badge } from "@/Components/Elements/Badge";
import { PmChecklistSection } from "@/Components/Shared/PmChecklistSection";
import { formatDateTime } from "@/Utils/formatters";
import type { Task } from "@/Types/task";
import { FileCheck2, CheckCircle2, AlertCircle, ShieldCheck, Lock } from "lucide-react";

export interface SignOffModalProps {
  task: Task | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const SignOffModal = memo<SignOffModalProps>(({ task, isOpen, onClose }) => {
  const {
    activeTask,
    isPm,
    isTl,
    isPmVerified,
    isTlSigned,
    handlePmVerify,
    handleTlSignoff,
    isPmPending,
    isTlPending,
    isPending,
  } = useSignOffForm(task, onClose, isOpen);

  if (!task) return null;
  const displayTask = activeTask ?? task;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="3xl"
      title={
        <div className="flex items-center gap-2">
          <FileCheck2 className="size-5 text-success" />
          <span>Gerbang DoD: Ceklis PM &amp; Sign-Off Akhir TL</span>
        </div>
      }
      description={
        <div className="wrap-break-word leading-relaxed">
          Otorisasi penyelesaian tugas{" "}
          <strong className="font-mono text-foreground">{displayTask.taskCode}</strong>: "
          {displayTask.title}".
        </div>
      }
      footer={
        <div className="flex items-center justify-between w-full">
          <span className="text-[10px] text-muted-foreground font-mono">
            Status: <b className="text-foreground">{displayTask.status}</b>
          </span>
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Tutup
          </Button>
        </div>
      }
    >
      <div className="space-y-4 text-xs text-foreground">
        {/* Gate 1: PM 3-Item Checklist */}
        <div
          className={`p-4 rounded-xl border transition-all ${
            isPmVerified
              ? "border-success-subtle-border bg-success-subtle/30"
              : "border-border bg-card shadow-2xs"
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-primary-subtle text-primary font-bold text-[10px] grid place-items-center">
                1
              </span>
              <h4 className="font-bold text-foreground text-xs">
                Gerbang 1: Ceklis Verifikasi PM (3 Sub-Item Wajib)
              </h4>
            </div>
            <Badge variant={isPmVerified ? "APPROVED" : "PENDING"} dot>
              {isPmVerified ? "TERVERIFIKASI" : "BELUM LENGKAP"}
            </Badge>
          </div>

          <p className="text-[11px] text-muted-foreground mb-3">
            Ketiga sub-item ceklis harus dicentang oleh Project Manager sebelum tombol Sign-off DONE
            untuk Technical Lead terbuka.
          </p>

          <PmChecklistSection
            task={displayTask}
            isPm={isPm}
            isPending={isPmPending}
            onVerify={handlePmVerify}
          />
        </div>

        {/* Gate 2: TL Final Sign-off */}
        <div
          className={`p-4 rounded-xl border transition-all ${
            isTlSigned
              ? "border-success-subtle-border bg-success-subtle/40"
              : isPmVerified
                ? "border-primary-subtle-border bg-primary-subtle/20 shadow-2xs"
                : "border-border bg-muted/30 opacity-90"
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-warning-subtle text-warning-subtle-foreground font-bold text-[10px] grid place-items-center">
                2
              </span>
              <h4 className="font-bold text-foreground text-xs">
                Gerbang 2: Otorisasi Pengesahan Akhir DONE (Technical Lead)
              </h4>
            </div>
            <Badge variant={isTlSigned ? "APPROVED" : isPmVerified ? "WARNING" : "PENDING"} dot>
              {isTlSigned ? "DISAHKAN (DONE)" : isPmVerified ? "SIAP SIGN-OFF" : "TERKUNCI"}
            </Badge>
          </div>

          <p className="text-[11px] text-muted-foreground mb-3">
            Otoritas akhir pengesahan penyelesaian tugas berada pada Technical Lead dan secara otomatis
            memperbarui progres deliverable.
          </p>

          {!isPmVerified ? (
            <div className="space-y-2.5">
              <div className="p-2.5 rounded-lg bg-warning-subtle border border-warning-subtle-border text-warning-subtle-foreground text-[11px] flex items-center gap-2">
                <AlertCircle className="size-4 text-warning-subtle-foreground shrink-0" />
                <span>
                  <b>Tombol Sign-Off Terkunci:</b> Ketiga sub-item ceklis PM pada Gerbang 1 wajib
                  divalidasi terlebih dahulu sebelum Technical Lead dapat mengesahkan tugas menjadi
                  DONE.
                </span>
              </div>
              <div className="flex justify-end">
                <Button variant="muted" disabled>
                  <Lock className="size-3.5 mr-1.5" />
                  Otorisasi Selesai / Sign-off DONE (Terkunci)
                </Button>
              </div>
            </div>
          ) : !isTlSigned ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-muted-foreground">
                {isTl
                  ? "Gerbang 1 telah lengkap. Klik tombol di samping untuk mengesahkan tugas menjadi DONE."
                  : "Hanya peran Technical Lead yang berwenang melakukan final sign-off penutupan tugas."}
              </span>
              {isTl ? (
                <Button variant="success" loading={isTlPending} onClick={handleTlSignoff}>
                  <ShieldCheck className="size-4 mr-1.5" />
                  Otorisasi Selesai / Sign-off DONE
                </Button>
              ) : (
                <span className="text-[10px] font-semibold text-warning-subtle-foreground flex items-center gap-1">
                  <Lock className="size-3" />
                  Menunggu Otorisasi TL
                </span>
              )}
            </div>
          ) : (
            <div className="text-[11px] text-success-subtle-foreground flex items-center gap-1.5 font-bold">
              <CheckCircle2 className="size-4 text-success" />
              <span>
                Tugas resmi disahkan berstatus DONE oleh{" "}
                {displayTask.tlSignedBy || "Technical Lead"}
                {displayTask.tlSignedAt ? ` (${formatDateTime(displayTask.tlSignedAt)})` : ""}!
                Progres deliverable telah diperbarui otomatis.
              </span>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
});

SignOffModal.displayName = "SignOffModal";
export default SignOffModal;
