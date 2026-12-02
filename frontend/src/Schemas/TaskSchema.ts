// src/Schemas/TaskSchema.ts
import { z } from "zod";

export const CreateTaskSchema = z.object({
  module_id: z.string().min(1, "Modul wajib dipilih"),
  feature_id: z.string().optional().nullable(),
  task_code: z
    .string()
    .min(2, "Kode tugas minimal 2 karakter")
    .max(50, "Kode tugas maksimal 50 karakter")
    .toUpperCase(),
  title: z.string().min(3, "Judul tugas minimal 3 karakter").max(255),
  description: z.string().optional().nullable(),
  task_type: z.enum(["DEVELOPMENT", "OPERATIONAL", "ADMINISTRATIVE", "OTHER"], {
    message: "Tipe tugas (taskType) wajib dipilih",
  }),
  complexity_weight: z.enum(["LOW", "MEDIUM", "HIGH"]),
  estimated_man_hours: z
    .union([z.string(), z.number()])
    .refine(
      (v) => v !== "" && !Number.isNaN(Number(v)),
      "Estimasi man-hours harus berupa angka yang valid",
    )
    .transform((v) => Number(v))
    .refine((v) => v >= 0.5, "Estimasi man-hours minimal 0,5 jam."),
  target_deadline: z
    .string()
    .min(1, "Batas waktu tugas (H-1) wajib ditentukan")
    .refine((val) => {
      const parsed = new Date(val);
      if (Number.isNaN(parsed.getTime())) return false;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const due = new Date(parsed);
      due.setHours(0, 0, 0, 0);
      return due >= today;
    }, "Batas waktu tugas tidak boleh berada di masa lalu."),
});

export type CreateTaskInput = z.input<typeof CreateTaskSchema>;
export type CreateTaskOutput = z.output<typeof CreateTaskSchema>;

export const AssignTaskSchema = z.object({
  assignee_id: z.string().min(1, "Pelaksana (assignee) wajib dipilih"),
  assignee_name: z.string().min(1, "Nama pelaksana wajib diisi"),
});

export type AssignTaskInput = z.input<typeof AssignTaskSchema>;
export type AssignTaskOutput = z.output<typeof AssignTaskSchema>;
