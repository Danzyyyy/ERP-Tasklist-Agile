// src/Components/Modals/DependencyGuardModal.tsx
import React, { memo } from "react";
import { Modal } from "@/Components/Elements/Modal";
import { Alert } from "@/Components/Elements/Alert";
import { Badge } from "@/Components/Elements/Badge";
import { Button } from "@/Components/Elements/Button";
import type { Task } from "@/Types/task";
import { AlertTriangle, Lock, ShieldAlert } from "lucide-react";

export interface DependencyConflictItem {
  dependencyId?: string;
  prerequisiteTaskId?: string;
  taskCode: string;
  title: string;
  status: string;
  dependencyType: "HARD_BLOCK" | "WARNING" | string;
}

export interface DependencyGuardModalProps {
  isOpen: boolean;
  mode: "HARD_BLOCK" | "WARNING";
  task: Task | null;
  items: DependencyConflictItem[];
  message?: string;
  isConfirming?: boolean;
  onClose: () => void;
  onConfirmWarning?: () => void;
}

export const DependencyGuardModal = memo<DependencyGuardModalProps>(
  ({
    isOpen,
    mode,
    task,
    items,
    message,
    isConfirming = false,
    onClose,
    onConfirmWarning,
  }) => {
    if (!task) return null;
    const isHardBlock = mode === "HARD_BLOCK";

    return (
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        maxWidth="lg"
        title={
          <div className="flex items-center gap-2">
            {isHardBlock ? (
              <Lock className="size-5 text-destructive" />
            ) : (
              <AlertTriangle className="size-5 text-warning-subtle-foreground" />
            )}
            <span>
              {isHardBlock
                ? "Diblokir Dependensi Prasyarat (HARD_BLOCK)"
                : "Peringatan Dependensi Prasyarat (WARNING)"}
            </span>
          </div>
        }
        description={
          <span>
            Perpindahan tugas{" "}
            <strong className="font-mono text-foreground">{task.taskCode}</strong> ke{" "}
            <b>Dikerjakan (IN_PROGRESS)</b> memerlukan pengecekan tugas prasyarat.
          </span>
        }
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button type="button" variant="outline" onClick={onClose} disabled={isConfirming}>
              {isHardBlock ? "Tutup" : "Batal"}
            </Button>
            {!isHardBlock && onConfirmWarning && (
              <Button
                type="button"
                variant="warningSubtle"
                onClick={onConfirmWarning}
                loading={isConfirming}
              >
                Tetap Lanjutkan (Konfirmasi WARNING)
              </Button>
            )}
          </div>
        }
      >
        <div className="space-y-3 text-xs">
          <Alert variant={isHardBlock ? "destructive" : "warning"} size="sm">
            <div className="flex items-start gap-2 text-[11px] leading-relaxed">
              <ShieldAlert className="size-4 shrink-0 mt-0.5" />
              <span>
                {message ||
                  (isHardBlock
                    ? "Tugas tidak dapat dimulai sampai semua prasyarat HARD_BLOCK berikut berstatus DONE."
                    : "Beberapa tugas prasyarat bertipe WARNING belum berstatus DONE. Anda dapat mengonfirmasi untuk tetap melanjutkan.")}
              </span>
            </div>
          </Alert>

          {items.length > 0 && (
            <div className="space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
                Daftar Prasyarat Belum DONE ({items.length})
              </span>
              <div className="space-y-1.5 max-h-56 overflow-y-auto">
                {items.map((item, idx) => (
                  <div
                    key={item.dependencyId || item.prerequisiteTaskId || idx}
                    className="p-2.5 rounded-lg border border-border bg-muted/40 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Badge variant="outline" size="xs" mono>
                          {item.taskCode}
                        </Badge>
                        <Badge
                          variant={item.dependencyType === "HARD_BLOCK" ? "destructive" : "warning"}
                          size="xs"
                        >
                          {item.dependencyType}
                        </Badge>
                      </div>
                      <p className="font-semibold text-foreground truncate mt-1">{item.title}</p>
                    </div>
                    <Badge variant={item.status} size="xs" className="shrink-0">
                      {item.status}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </Modal>
    );
  },
);

DependencyGuardModal.displayName = "DependencyGuardModal";
export default DependencyGuardModal;
