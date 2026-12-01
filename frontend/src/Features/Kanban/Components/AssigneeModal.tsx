// src/Features/Kanban/Components/AssigneeModal.tsx
import React, { memo } from "react";
import { Modal } from "@/Components/Elements/Modal";
import { Alert } from "@/Components/Elements/Alert";
import { Button } from "@/Components/Elements/Button";
import { Select } from "@/Components/Elements/Select";
import { Label } from "@/Components/Elements/Label";
import { useAssigneeSelection } from "../Hooks/useAssigneeSelection";
import type { Task } from "@/Types/task";
import { UserCheck, AlertCircle, RefreshCw } from "lucide-react";

export interface AssigneeModalProps {
  task: Task | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (assigneeId: string, assigneeName: string) => void;
  mode?: "TRANSITION" | "ASSIGN_ONLY";
}

export const AssigneeModal = memo<AssigneeModalProps>(
  ({ task, isOpen, onClose, onConfirm, mode = "TRANSITION" }) => {
    const {
      selectedId,
      setSelectedId,
      employees,
      isLoadingEmployees,
      employeesError,
      refetchEmployees,
      isDeveloperSelfAssign,
      handleConfirm,
    } = useAssigneeSelection(onConfirm, onClose, task, isOpen);

    if (!task) return null;

    return (
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        maxWidth="lg"
        title={
          <div className="flex items-center gap-2">
            <UserCheck className="size-5 text-primary" />
            <span>Tentukan Pelaksana (Assignee PIC)</span>
          </div>
        }
        description={
          <span>
            {mode === "ASSIGN_ONLY" ? (
              <>
                Pilih atau ubah pelaksana untuk tugas{" "}
                <strong className="font-mono text-foreground">{task.taskCode}</strong>.
              </>
            ) : (
              <>
                Tugas <strong className="font-mono text-foreground">{task.taskCode}</strong>{" "}
                memerlukan pelaksana sebelum masuk ke tahap Dikerjakan (IN_PROGRESS).
              </>
            )}
          </span>
        }
        footer={
          <>
            <Button variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button variant="primary" onClick={handleConfirm} disabled={!selectedId}>
              {mode === "ASSIGN_ONLY" ? "Simpan Pelaksana PIC" : "Mulai Pengerjaan"}
            </Button>
          </>
        }
      >
        <div className="space-y-3.5 text-xs text-muted-foreground">
          {isDeveloperSelfAssign ? (
            <Alert variant="info" size="sm">
              <div className="flex items-start gap-2 text-[11px] leading-relaxed">
                <UserCheck className="size-4 shrink-0 mt-0.5" />
                <span>
                  <b>Role Guard Pelaksana:</b> Sebagai pelaksana tugas, Anda hanya berwenang menugaskan
                  diri sendiri.
                </span>
              </div>
            </Alert>
          ) : (
            <Alert variant="warning" size="sm">
              <div className="flex items-start gap-2 text-[11px] leading-relaxed">
                <AlertCircle className="size-4 shrink-0 mt-0.5" />
                <span>
                  <b>Aturan Penugasan:</b> Tentukan pelaksana dari data pegawai Modul SDM F-2 sebelum
                  memulai pengerjaan tugas.
                </span>
              </div>
            </Alert>
          )}

          {employeesError ? (
            <Alert variant="destructive" size="sm">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span>Gagal memuat daftar pegawai dari Modul SDM F-2 (503).</span>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => refetchEmployees()}
                >
                  <RefreshCw className="size-3 mr-1" />
                  Coba Lagi
                </Button>
              </div>
            </Alert>
          ) : (
            <div>
              <Label required>Pilih Pegawai Pelaksana (F-2)</Label>
              <Select
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                disabled={isDeveloperSelfAssign || isLoadingEmployees}
              >
                <option value="">
                  {isLoadingEmployees ? "Memuat pegawai F-2..." : "Pilih pegawai pelaksana"}
                </option>
                {employees.map((emp) => (
                  <option key={emp.employeeId} value={emp.employeeId}>
                    {emp.name}
                    {emp.position ? ` (${emp.position})` : ""}
                  </option>
                ))}
              </Select>
            </div>
          )}
        </div>
      </Modal>
    );
  },
);

AssigneeModal.displayName = "AssigneeModal";
export default AssigneeModal;
