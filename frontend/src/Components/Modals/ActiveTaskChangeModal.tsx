// src/Components/Modals/ActiveTaskChangeModal.tsx
import React, { memo, useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Modal } from "@/Components/Elements/Modal";
import { Button } from "@/Components/Elements/Button";
import { Input } from "@/Components/Elements/Input";
import { Label } from "@/Components/Elements/Label";
import { Select } from "@/Components/Elements/Select";
import { Textarea } from "@/Components/Elements/Textarea";
import { Badge } from "@/Components/Elements/Badge";
import { useActiveTaskChange } from "@/Hooks/useActiveTaskChange";
import { COMPLEXITY_BADGES } from "@/Constants/TaskConstant";
import type { ActiveTaskChangePayload } from "@/Services/WeeklyCycleService";
import type { ComplexityWeight, Task } from "@/Types/task";
import { AlertTriangle, FileText } from "lucide-react";

const COMPLEXITY_KEYS = Object.keys(COMPLEXITY_BADGES) as ComplexityWeight[];

const ActiveChangeSchema = z.object({
  mom_reference_id: z
    .string()
    .trim()
    .min(3, "Nomor referensi MoM minimal 3 karakter")
    .max(100, "Maksimal 100 karakter"),
  reason: z.string().trim().min(5, "Alasan perubahan minimal 5 karakter"),
  cancel_task: z.boolean(),
  title: z.string().trim().min(3, "Judul minimal 3 karakter").max(255),
  description: z.string().optional(),
  complexity_weight: z.enum(["LOW", "MEDIUM", "HIGH"]),
  estimated_man_hours: z.number().min(0.5, "Estimasi minimal 0.5 jam").max(999),
  target_deadline: z.string().min(1, "Deadline wajib diisi"),
});

type ActiveChangeFormValues = z.infer<typeof ActiveChangeSchema>;

interface ActiveTaskChangeModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: Task | null;
}

export const ActiveTaskChangeModal = memo<ActiveTaskChangeModalProps>(
  ({ isOpen, onClose, task }) => {
    const mutation = useActiveTaskChange(task?.id, onClose);

    const normalizeDateValue = (raw?: string | null) => {
      if (!raw) return "";
      return raw.slice(0, 10);
    };

    const {
      register,
      handleSubmit,
      reset,
      watch,
      setError,
      clearErrors,
      formState: { errors },
    } = useForm<ActiveChangeFormValues>({
      resolver: zodResolver(ActiveChangeSchema),
      defaultValues: {
        mom_reference_id: "",
        reason: "",
        cancel_task: false,
        title: task?.title || "",
        description: task?.description || "",
        complexity_weight: (task?.complexityWeight || "MEDIUM") as ComplexityWeight,
        estimated_man_hours: Number(task?.estimatedManHours ?? 1),
        target_deadline: normalizeDateValue(task?.targetDeadline),
      },
    });

    useEffect(() => {
      if (isOpen && task) {
        reset({
          mom_reference_id: "",
          reason: "",
          cancel_task: false,
          title: task.title,
          description: task.description || "",
          complexity_weight: task.complexityWeight,
          estimated_man_hours: Number(task.estimatedManHours),
          target_deadline: normalizeDateValue(task.targetDeadline),
        });
      }
    }, [isOpen, task, reset]);

    const cancelTask = watch("cancel_task");

    if (!task) return null;

    const onSubmit = (values: ActiveChangeFormValues) => {
      clearErrors("root");
      const payload: ActiveTaskChangePayload = {
        mom_reference_id: values.mom_reference_id.trim(),
        reason: values.reason.trim(),
      };

      if (values.cancel_task) {
        payload.status = "CANCELLED";
      } else {
        if (values.title.trim() !== task.title) {
          payload.title = values.title.trim();
        }
        if ((values.description ?? "") !== (task.description ?? "")) {
          payload.description = values.description?.trim() || null;
        }
        if (values.complexity_weight !== task.complexityWeight) {
          payload.complexity_weight = values.complexity_weight;
        }
        if (Math.abs(values.estimated_man_hours - Number(task.estimatedManHours)) > 0.001) {
          payload.estimated_man_hours = values.estimated_man_hours;
        }
        if (values.target_deadline !== normalizeDateValue(task.targetDeadline)) {
          payload.target_deadline = values.target_deadline;
        }
      }

      const hasChanges =
        payload.status !== undefined ||
        payload.title !== undefined ||
        payload.description !== undefined ||
        payload.complexity_weight !== undefined ||
        payload.estimated_man_hours !== undefined ||
        payload.target_deadline !== undefined;

      if (!hasChanges) {
        setError("root", {
          message: "Ubah minimal satu field tugas atau pilih batalkan tugas.",
        });
        return;
      }

      mutation.mutate(payload);
    };

    return (
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        maxWidth="lg"
        title={
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-primary" />
            <span>Perubahan / Pembatalan Tugas Aktif (MoM)</span>
          </div>
        }
        description={
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <Badge variant="outline" size="sm" casing="normal" className="font-mono">
              {task.taskCode}
            </Badge>
            <span className="truncate">{task.title}</span>
          </div>
        }
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="mom_reference_id" required>
                Referensi MoM
              </Label>
              <Input
                id="mom_reference_id"
                placeholder="MOM-2026-W48-01"
                error={Boolean(errors.mom_reference_id)}
                {...register("mom_reference_id")}
              />
              {errors.mom_reference_id && (
                <p className="mt-1 text-xs text-destructive">{errors.mom_reference_id.message}</p>
              )}
            </div>

            <div className="flex items-end pb-1">
              <label className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive-subtle/40 px-3 py-2 text-xs font-semibold text-destructive cursor-pointer w-full">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-border accent-destructive"
                  {...register("cancel_task")}
                />
                <span>Batalkan Tugas ini (Status: CANCELLED)</span>
              </label>
            </div>
          </div>

          <div>
            <Label htmlFor="reason" required>
              Alasan Perubahan / Pembatalan
            </Label>
            <Textarea
              id="reason"
              rows={2}
              placeholder="Jelaskan keputusan rapat MoM yang mendasari perubahan scope atau pembatalan..."
              error={Boolean(errors.reason)}
              {...register("reason")}
            />
            {errors.reason && (
              <p className="mt-1 text-xs text-destructive">{errors.reason.message}</p>
            )}
          </div>

          {cancelTask ? (
            <div className="rounded-lg border border-destructive/40 bg-destructive-subtle/60 p-3 flex items-start gap-2 text-xs text-destructive">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Tugas akan dipindahkan ke status <strong>CANCELLED</strong> dan tidak lagi dihitung
                dalam deliverable progres maupun antrean Kanban aktif.
              </span>
            </div>
          ) : (
            <div className="space-y-3 rounded-lg border border-border bg-muted/20 p-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Atribut Tugas yang Diubah
              </p>

              <div>
                <Label htmlFor="active_title">Judul Tugas</Label>
                <Input
                  id="active_title"
                  error={Boolean(errors.title)}
                  {...register("title")}
                />
                {errors.title && (
                  <p className="mt-1 text-xs text-destructive">{errors.title.message}</p>
                )}
              </div>

              <div>
                <Label htmlFor="active_description">Deskripsi</Label>
                <Textarea id="active_description" rows={2} {...register("description")} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <Label htmlFor="active_complexity">Kompleksitas</Label>
                  <Select id="active_complexity" {...register("complexity_weight")}>
                    {COMPLEXITY_KEYS.map((key) => (
                      <option key={key} value={key}>
                        {COMPLEXITY_BADGES[key].label}
                      </option>
                    ))}
                  </Select>
                </div>

                <div>
                  <Label htmlFor="active_hours">Estimasi Jam</Label>
                  <Input
                    id="active_hours"
                    type="number"
                    step="0.5"
                    min="0.5"
                    error={Boolean(errors.estimated_man_hours)}
                    {...register("estimated_man_hours", { valueAsNumber: true })}
                  />
                  {errors.estimated_man_hours && (
                    <p className="mt-1 text-xs text-destructive">
                      {errors.estimated_man_hours.message}
                    </p>
                  )}
                </div>

                <div>
                  <Label htmlFor="active_deadline">Target Deadline</Label>
                  <Input
                    id="active_deadline"
                    type="date"
                    error={Boolean(errors.target_deadline)}
                    {...register("target_deadline")}
                  />
                  {errors.target_deadline && (
                    <p className="mt-1 text-xs text-destructive">
                      {errors.target_deadline.message}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {errors.root?.message && (
            <div className="rounded-lg border border-destructive/40 bg-destructive-subtle/60 px-3 py-2 text-xs font-medium text-destructive">
              {errors.root.message}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/70">
            <Button type="button" variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button
              type="submit"
              variant={cancelTask ? "destructive" : "default"}
              loading={mutation.isPending}
            >
              {cancelTask ? "Konfirmasi Batalkan Tugas" : "Simpan Perubahan MoM"}
            </Button>
          </div>
        </form>
      </Modal>
    );
  },
);

ActiveTaskChangeModal.displayName = "ActiveTaskChangeModal";
export default ActiveTaskChangeModal;
