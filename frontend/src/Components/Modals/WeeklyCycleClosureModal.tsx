// src/Components/Modals/WeeklyCycleClosureModal.tsx
import React, { memo, useEffect, useMemo, useState } from "react";
import { Modal } from "@/Components/Elements/Modal";
import { Button } from "@/Components/Elements/Button";
import { Input } from "@/Components/Elements/Input";
import { Label } from "@/Components/Elements/Label";
import { Badge } from "@/Components/Elements/Badge";
import { Select } from "@/Components/Elements/Select";
import { useWeeklyRollover } from "@/Hooks/useWeeklyRollover";
import type { RolloverAction, RolloverDecisionInput } from "@/Services/WeeklyCycleService";
import type { Task } from "@/Types/task";
import { getTaskStatusLabel } from "@/Utils/taskUtils";
import { CalendarRange, RotateCcw } from "lucide-react";

interface WeeklyCycleClosureModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  tasks: Task[];
}

interface DecisionDraft {
  selected: boolean;
  action: RolloverAction;
  reason: string;
  new_target_deadline: string;
}

export const WeeklyCycleClosureModal = memo<WeeklyCycleClosureModalProps>(
  ({ isOpen, onClose, projectId, tasks }) => {
    const mutation = useWeeklyRollover(projectId, onClose);

    const eligibleTasks = useMemo(
      () => tasks.filter((t) => t.status !== "DONE" && t.status !== "CANCELLED"),
      [tasks],
    );

    const [sourceLabel, setSourceLabel] = useState("");
    const [targetLabel, setTargetLabel] = useState("Sprint Minggu Berikutnya");
    const [targetStartDate, setTargetStartDate] = useState("");
    const [targetEndDate, setTargetEndDate] = useState("");
    const [drafts, setDrafts] = useState<Record<string, DecisionDraft>>({});
    const [formError, setFormError] = useState<string | null>(null);

    useEffect(() => {
      if (!isOpen) return;
      const initial: Record<string, DecisionDraft> = {};
      for (const task of eligibleTasks) {
        initial[task.id] = {
          selected: true,
          action: "ROLLOVER",
          reason: "",
          new_target_deadline: task.targetDeadline ? task.targetDeadline.slice(0, 10) : "",
        };
      }
      setDrafts(initial);
      setFormError(null);
    }, [isOpen, eligibleTasks]);

    const selectedDecisions = useMemo<RolloverDecisionInput[]>(() => {
      return eligibleTasks
        .filter((t) => drafts[t.id]?.selected)
        .map((t) => {
          const draft = drafts[t.id];
          const item: RolloverDecisionInput = {
            task_id: t.id,
            action: draft.action,
          };
          if (draft.reason.trim()) item.reason = draft.reason.trim();
          if (draft.action === "ROLLOVER" && draft.new_target_deadline) {
            item.new_target_deadline = draft.new_target_deadline;
          }
          return item;
        });
    }, [eligibleTasks, drafts]);

    const applyBatchAction = (action: RolloverAction) => {
      setDrafts((prev) => {
        const next: Record<string, DecisionDraft> = {};
        for (const t of eligibleTasks) {
          const current = prev[t.id] || {
            selected: true,
            action,
            reason: "",
            new_target_deadline: t.targetDeadline ? t.targetDeadline.slice(0, 10) : "",
          };
          next[t.id] = { ...current, selected: true, action };
        }
        return next;
      });
    };

    const toggleTask = (taskId: string) => {
      setDrafts((prev) => ({
        ...prev,
        [taskId]: {
          ...prev[taskId],
          selected: !prev[taskId]?.selected,
        },
      }));
    };

    const updateDraft = (taskId: string, patch: Partial<DecisionDraft>) => {
      setDrafts((prev) => ({
        ...prev,
        [taskId]: {
          ...prev[taskId],
          ...patch,
        },
      }));
    };

    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      setFormError(null);

      if (!targetLabel.trim()) {
        setFormError("Label siklus target wajib diisi.");
        return;
      }
      if (selectedDecisions.length === 0) {
        setFormError("Pilih minimal satu tugas aktif untuk diproses.");
        return;
      }

      mutation.mutate({
        source_cycle_label: sourceLabel.trim() || undefined,
        target_cycle_label: targetLabel.trim(),
        target_start_date: targetStartDate || undefined,
        target_end_date: targetEndDate || undefined,
        decisions: selectedDecisions,
      });
    };

    return (
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        maxWidth="3xl"
        title={
          <div className="flex items-center gap-2">
            <CalendarRange className="h-4 w-4 text-primary" />
            <span>Penutupan Siklus Mingguan & Rollover</span>
          </div>
        }
        description="Khusus Project Manager. Tentukan apakah tugas yang belum selesai dibawa ke siklus minggu berikutnya (Rollover) atau dikembalikan ke backlog."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <Label htmlFor="source_cycle_label">Siklus Asal (Opsional)</Label>
              <Input
                id="source_cycle_label"
                placeholder="Week-47"
                value={sourceLabel}
                onChange={(e) => setSourceLabel(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="target_cycle_label" required>
                Siklus Target
              </Label>
              <Input
                id="target_cycle_label"
                placeholder="Week-48"
                value={targetLabel}
                onChange={(e) => setTargetLabel(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="target_start_date">Mulai Siklus</Label>
              <Input
                id="target_start_date"
                type="date"
                value={targetStartDate}
                onChange={(e) => setTargetStartDate(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="target_end_date">Selesai Siklus</Label>
              <Input
                id="target_end_date"
                type="date"
                value={targetEndDate}
                onChange={(e) => setTargetEndDate(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2">
            <span className="text-xs font-medium text-muted-foreground">
              {eligibleTasks.length} tugas belum selesai ({selectedDecisions.length} dipilih)
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="xs"
                variant="outline"
                disabled={eligibleTasks.length === 0}
                onClick={() => applyBatchAction("ROLLOVER")}
              >
                <RotateCcw className="h-3 w-3 mr-1" />
                Rollover Semua
              </Button>
              <Button
                type="button"
                size="xs"
                variant="outline"
                disabled={eligibleTasks.length === 0}
                onClick={() => applyBatchAction("RETURN_TO_BACKLOG")}
              >
                Kembalikan Semua ke Backlog
              </Button>
            </div>
          </div>

          {eligibleTasks.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
              Semua tugas sudah berstatus <strong>DONE</strong> atau <strong>CANCELLED</strong>. Tidak
              ada tugas yang perlu di-rollover.
            </div>
          ) : (
            <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
              {eligibleTasks.map((task) => {
                const draft = drafts[task.id] || {
                  selected: true,
                  action: "ROLLOVER" as RolloverAction,
                  reason: "",
                  new_target_deadline: "",
                };

                return (
                  <div
                    key={task.id}
                    className="rounded-lg border border-border bg-card p-3 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="flex items-center gap-2 cursor-pointer min-w-0 flex-1">
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded border-border accent-primary shrink-0"
                          checked={draft.selected}
                          onChange={() => toggleTask(task.id)}
                        />
                        <Badge variant="outline" size="sm" casing="normal" className="font-mono">
                          {task.taskCode}
                        </Badge>
                        <span className="text-xs font-semibold text-foreground truncate">
                          {task.title}
                        </span>
                      </label>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <Badge variant={task.status} size="sm" casing="normal">
                          {getTaskStatusLabel(task.status)}
                        </Badge>
                        {task.rolloverCount > 0 && (
                          <Badge variant="warning" size="sm" casing="normal">
                            Rollover ×{task.rolloverCount}
                          </Badge>
                        )}
                      </div>
                    </div>

                    {draft.selected && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                        <div>
                          <Select
                            aria-label={`Aksi untuk ${task.taskCode}`}
                            value={draft.action}
                            onChange={(e) =>
                              updateDraft(task.id, { action: e.target.value as RolloverAction })
                            }
                          >
                            <option value="ROLLOVER">Rollover ke Siklus Target</option>
                            <option value="RETURN_TO_BACKLOG">Kembalikan ke Backlog (TODO/DRAFT)</option>
                          </Select>
                        </div>

                        <div>
                          <Input
                            placeholder="Alasan / catatan keputusan..."
                            value={draft.reason}
                            onChange={(e) => updateDraft(task.id, { reason: e.target.value })}
                          />
                        </div>

                        <div>
                          <Input
                            type="date"
                            disabled={draft.action !== "ROLLOVER"}
                            title="Deadline baru (opsional, khusus Rollover)"
                            value={draft.new_target_deadline}
                            onChange={(e) =>
                              updateDraft(task.id, { new_target_deadline: e.target.value })
                            }
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {formError && (
            <div className="rounded-lg border border-destructive/40 bg-destructive-subtle/60 px-3 py-2 text-xs font-medium text-destructive">
              {formError}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/70">
            <Button type="button" variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button
              type="submit"
              disabled={eligibleTasks.length === 0 || selectedDecisions.length === 0}
              loading={mutation.isPending}
            >
              Proses Penutupan Siklus ({selectedDecisions.length})
            </Button>
          </div>
        </form>
      </Modal>
    );
  },
);

WeeklyCycleClosureModal.displayName = "WeeklyCycleClosureModal";
export default WeeklyCycleClosureModal;
