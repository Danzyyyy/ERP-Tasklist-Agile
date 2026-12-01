// src/Hooks/useCreateTask.ts
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { addDays, format, subDays } from "date-fns";
import TaskService from "@/Services/TaskService";
import DependencyService, { type DependencyType } from "@/Services/DependencyService";
import { DEPENDENCY_QUERY_KEYS } from "@/Hooks/useTaskDependencies";
import { TASK_QUERY_KEYS } from "@/Constants/TaskConstant";
import { PROGRESS_QUERY_KEYS } from "@/Constants/ProgressConstant";
import {
  CreateTaskSchema,
  type CreateTaskInput,
  type CreateTaskOutput,
} from "@/Schemas/TaskSchema";
import { getErrorMessage } from "@/Utils/errorHandler";
import type { ApiValidationError } from "@/Types/api";
import useGetModuleList from "@/Hooks/useGetModuleList";
import useGetEmployees from "@/Hooks/useGetEmployees";
import useGetTaskList from "@/Hooks/useGetTaskList";

interface UseCreateTaskOptions {
  defaultModuleId?: string;
  defaultFeatureId?: string;
  onSuccess?: () => void;
}

export function useCreateTask({
  defaultModuleId = "",
  defaultFeatureId = "",
  onSuccess,
}: UseCreateTaskOptions = {}) {
  const queryClient = useQueryClient();
  const { data: modules = [] } = useGetModuleList();
  const {
    data: employees = [],
    isLoading: isLoadingEmployees,
    error: employeesError,
    refetch: refetchEmployees,
  } = useGetEmployees();
  const { data: projectTasks = [] } = useGetTaskList();
  const [prerequisiteTaskId, setPrerequisiteTaskId] = useState<string>("");
  const [dependencyType, setDependencyType] = useState<DependencyType>("HARD_BLOCK");

  const defaultDeadline = useMemo(() => format(addDays(new Date(), 3), "yyyy-MM-dd"), []);

  const initialTaskCode = useMemo(() => `TSK-${Math.floor(100 + Math.random() * 900)}`, []);

  const form = useForm<CreateTaskInput, unknown, CreateTaskOutput>({
    resolver: zodResolver(CreateTaskSchema),
    defaultValues: {
      module_id: defaultModuleId,
      feature_id: defaultFeatureId || null,
      task_code: initialTaskCode,
      title: "",
      description: "",
      task_type: "DEVELOPMENT",
      complexity_weight: "MEDIUM",
      estimated_man_hours: 8.0,
      target_deadline: defaultDeadline,
    },
  });

  const selectedModuleId = form.watch("module_id");
  const selectedModule = useMemo(
    () => modules.find((m) => m.id === selectedModuleId),
    [modules, selectedModuleId],
  );
  const availableFeatures = useMemo(() => selectedModule?.features || [], [selectedModule]);

  // Maximum allowed due date is H-1 (1 calendar day before selected module's targetDeadline)
  const maxAllowedDeadline = useMemo(() => {
    if (!selectedModule?.targetDeadline) return null;
    const refDate = new Date(selectedModule.targetDeadline);
    if (Number.isNaN(refDate.getTime())) return null;
    return format(subDays(refDate, 1), "yyyy-MM-dd");
  }, [selectedModule]);

  useEffect(() => {
    if (modules.length > 0 && !selectedModuleId) {
      const first = defaultModuleId || modules[0].id;
      form.setValue("module_id", first);
    }
  }, [modules, selectedModuleId, defaultModuleId, form]);

  const mutation = useMutation({
    mutationFn: async (payload: CreateTaskOutput) => {
      let isoDeadline: string;
      const d = new Date(payload.target_deadline);
      isoDeadline = Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();

      const response = await TaskService.create({
        ...payload,
        task_code: payload.task_code?.trim().toUpperCase(),
        target_deadline: isoDeadline,
      });

      if (!response.success && response.status !== "success") {
        throw new Error(response.message || "Gagal membuat tugas");
      }

      if (prerequisiteTaskId && response.data?.id) {
        try {
          await DependencyService.create(response.data.id, {
            prerequisiteTaskId,
            dependencyType,
          });
        } catch (depErr) {
          toast.warning(
            getErrorMessage(
              depErr,
              "Tugas dibuat, namun gagal menambahkan dependensi prasyarat.",
            ),
          );
        }
      }
      return response;
    },
    onSuccess: async (response) => {
      toast.success(
        response.message ||
          "Tugas berhasil dibuat dengan status TODO (fase Disusun) dan menunggu Dual-Approval!",
      );
      setPrerequisiteTaskId("");
      setDependencyType("HARD_BLOCK");
      await queryClient.invalidateQueries({ queryKey: TASK_QUERY_KEYS.all });
      await queryClient.invalidateQueries({ queryKey: PROGRESS_QUERY_KEYS.all });
      await queryClient.invalidateQueries({ queryKey: DEPENDENCY_QUERY_KEYS.all });
      form.reset({
        module_id: defaultModuleId || modules[0]?.id || "",
        feature_id: defaultFeatureId || null,
        task_code: `TSK-${Math.floor(100 + Math.random() * 900)}`,
        title: "",
        description: "",
        task_type: "DEVELOPMENT",
        complexity_weight: "MEDIUM",
        estimated_man_hours: 8.0,
        target_deadline: defaultDeadline,
      });
      onSuccess?.();
    },
    onError: (error: ApiValidationError | Error) => {
      if ("isValidationError" in error && error.validationErrors) {
        Object.entries(error.validationErrors).forEach(([field, message]) => {
          form.setError(field as keyof CreateTaskInput, { type: "server", message });
        });
        const firstErrMsg = Object.values(error.validationErrors)[0];
        toast.error(firstErrMsg || error.message);
        return;
      }
      toast.error(getErrorMessage(error, "Gagal membuat tugas"));
    },
  });

  const onSubmit = form.handleSubmit(
    async (values) => {
      // Client-side H-1 check against module targetDeadline (1 calendar day before deliverable target)
      if (maxAllowedDeadline && values.target_deadline > maxAllowedDeadline) {
        const refDay = selectedModule?.targetDeadline?.split("T")[0] || "";
        const msg = `Batas waktu tugas wajib paling lambat H-1 (${maxAllowedDeadline}), yaitu 1 hari kalender sebelum target modul (${refDay}).`;
        form.setError("target_deadline", { type: "manual", message: msg });
        toast.error(msg);
        return;
      }

      await mutation.mutateAsync(values as CreateTaskOutput);
    },
    (validationErrors) => {
      const firstErr = Object.values(validationErrors)[0];
      if (firstErr?.message) {
        toast.error(firstErr.message);
      }
    },
  );

  const incrementManHours = () => {
    const current = Number(form.getValues("estimated_man_hours")) || 0;
    form.setValue("estimated_man_hours", Number((current + 0.5).toFixed(2)), {
      shouldValidate: true,
    });
  };

  const decrementManHours = () => {
    const current = Number(form.getValues("estimated_man_hours")) || 0;
    const next = Math.max(0, Number((current - 0.5).toFixed(2)));
    form.setValue("estimated_man_hours", next, { shouldValidate: true });
  };

  return {
    form,
    register: form.register,
    control: form.control,
    setValue: form.setValue,
    watch: form.watch,
    errors: form.formState.errors,
    onSubmit,
    incrementManHours,
    decrementManHours,
    isPending: mutation.isPending,
    loading: mutation.isPending,
    reset: form.reset,
    modules,
    selectedModule,
    maxAllowedDeadline,
    availableFeatures,
    employees,
    isLoadingEmployees,
    employeesError,
    refetchEmployees,
    projectTasks,
    prerequisiteTaskId,
    setPrerequisiteTaskId,
    dependencyType,
    setDependencyType,
  };
}

export default useCreateTask;
