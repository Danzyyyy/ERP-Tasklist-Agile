// src/Features/Kanban/Hooks/useAssigneeSelection.ts
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/Hooks/useAuth";
import useGetEmployees from "@/Hooks/useGetEmployees";
import { isExecutorRole } from "@/Utils/taskUtils";
import type { Task } from "@/Types/task";
import type { F2Employee } from "@/Services/EmployeeService";

export function useAssigneeSelection(
  onConfirm: (assigneeId: string, assigneeName: string) => void,
  onClose: () => void,
  task?: Task | null,
  isOpen?: boolean,
) {
  const { user, role } = useAuth();
  const isExecutor = isExecutorRole(role);
  const {
    data: f2Employees = [],
    isLoading: isLoadingEmployees,
    error: employeesError,
    refetch: refetchEmployees,
  } = useGetEmployees();

  const availableEmployees = useMemo<F2Employee[]>(() => {
    if (isExecutor && user?.id) {
      const matched = f2Employees.find((e) => e.employeeId === user.id);
      if (matched) return [matched];
      return [
        {
          employeeId: user.id,
          name: user.name || "Pelaksana Aktif",
          position: "Pelaksana Tugas",
          status: "ACTIVE",
        },
      ];
    }
    return f2Employees;
  }, [f2Employees, isExecutor, user?.id, user?.name]);

  const [selectedId, setSelectedId] = useState<string>("");

  useEffect(() => {
    if (!isOpen) return;
    if (isExecutor && user?.id) {
      setSelectedId(user.id);
      return;
    }
    if (task?.assigneeId && availableEmployees.some((e) => e.employeeId === task.assigneeId)) {
      setSelectedId(task.assigneeId);
      return;
    }
    if (availableEmployees.length > 0) {
      setSelectedId(availableEmployees[0].employeeId);
    } else {
      setSelectedId("");
    }
  }, [isOpen, task?.assigneeId, user?.id, isExecutor, availableEmployees]);

  const handleConfirm = () => {
    const emp =
      availableEmployees.find((e) => e.employeeId === selectedId) || availableEmployees[0];
    if (!emp) return;
    onConfirm(emp.employeeId, emp.name);
    onClose();
  };

  return {
    selectedId,
    setSelectedId,
    employees: availableEmployees,
    isLoadingEmployees,
    employeesError,
    refetchEmployees,
    isDeveloperSelfAssign: isExecutor,
    handleConfirm,
  };
}

export default useAssigneeSelection;
