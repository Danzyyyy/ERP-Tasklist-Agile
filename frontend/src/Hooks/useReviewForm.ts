// src/Hooks/useReviewForm.ts
import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useAuth } from "@/Hooks/useAuth";
import useSubmitReview from "@/Hooks/useSubmitReview";
import {
  canRoleSubmitReview,
  getExpectedReviewStages,
  getReviewStageStatus,
} from "@/Utils/taskUtils";
import {
  SubmitReviewSchema,
  type SubmitReviewInput,
  type SubmitReviewOutput,
} from "@/Schemas/ReviewSchema";
import type { Task, ReviewType, ReviewResult } from "@/Types/task";

export function useReviewForm(
  task: Task | null,
  onSuccess: () => void,
  initialReviewType?: ReviewType,
  initialResult?: ReviewResult,
) {
  const { role, user } = useAuth();

  const expectedStages = useMemo(
    () => getExpectedReviewStages(task?.taskType ?? "DEVELOPMENT"),
    [task?.taskType],
  );
  const stageProgress = useMemo(() => getReviewStageStatus(task), [task]);

  const defaultReviewType: ReviewType =
    initialReviewType && expectedStages.includes(initialReviewType)
      ? initialReviewType
      : stageProgress.activeStage;
  const defaultResult: ReviewResult = initialResult ?? "PASSED";

  const form = useForm<SubmitReviewInput, unknown, SubmitReviewOutput>({
    resolver: zodResolver(SubmitReviewSchema),
    defaultValues: {
      review_type: defaultReviewType,
      result: defaultResult,
      notes: "",
    },
  });

  useEffect(() => {
    if (task) {
      const nextStage = getReviewStageStatus(task).activeStage;
      const stages = getExpectedReviewStages(task.taskType);
      form.reset({
        review_type:
          initialReviewType && stages.includes(initialReviewType)
            ? initialReviewType
            : nextStage,
        result: initialResult ?? "PASSED",
        notes: "",
      });
    }
  }, [task, initialReviewType, initialResult, form]);

  const { mutateAsync: submitReview, isPending } = useSubmitReview(task?.id, () => {
    form.reset({
      review_type: defaultReviewType,
      result: defaultResult,
      notes: "",
    });
    onSuccess();
  });

  const reviewType = form.watch("review_type");
  const result = form.watch("result");
  const canSubmitCurrentReview = canRoleSubmitReview(role, reviewType, task, user?.id);

  const setReviewType = (val: ReviewType) => form.setValue("review_type", val);
  const setResult = (val: ReviewResult) => form.setValue("result", val);

  const handleSubmit = form.handleSubmit(async (values) => {
    if (!task) return;
    if (!canRoleSubmitReview(role, values.review_type, task, user?.id)) return;
    const trimmedNotes = (values.notes || "").trim();

    await submitReview({
      review_type: values.review_type,
      result: values.result,
      notes:
        values.result === "REJECTED"
          ? trimmedNotes
          : trimmedNotes ||
            `Pemeriksaan ${values.review_type} disetujui oleh ${user?.name || role}.`,
    });
  });

  return {
    form,
    register: form.register,
    errors: form.formState.errors,
    expectedStages,
    stageProgress,
    reviewType,
    setReviewType,
    result,
    setResult,
    canSubmitCurrentReview,
    handleSubmit,
    isPending,
  };
}

export default useReviewForm;
