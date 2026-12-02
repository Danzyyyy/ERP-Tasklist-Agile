// src/Schemas/ReviewSchema.ts
import { z } from "zod";

export const SubmitReviewSchema = z
  .object({
    review_type: z.enum([
      "CODE_REVIEW",
      "QA_TESTING",
      "RESULT_REVIEW",
      "ACCEPTANCE_REVIEW",
    ]),
    result: z.enum(["PASSED", "REJECTED"]),
    notes: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.result === "REJECTED" && (!data.notes || data.notes.trim().length < 3)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["notes"],
        message: "Catatan temuan wajib diisi minimal 3 karakter saat menolak (REJECTED).",
      });
    }
  });

export type SubmitReviewInput = z.input<typeof SubmitReviewSchema>;
export type SubmitReviewOutput = z.output<typeof SubmitReviewSchema>;
