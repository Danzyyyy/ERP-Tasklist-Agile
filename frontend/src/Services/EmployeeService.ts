// src/Services/EmployeeService.ts
import { apiUtils } from "@/Services/Common/Base";
import type { ApiResponse } from "@/Types/api";

export interface F2Employee {
  employeeId: string;
  name: string;
  position?: string | null;
  status?: string;
}

const EmployeeService = {
  getAll: async (search?: string): Promise<ApiResponse<F2Employee[]>> => {
    const response = await apiUtils.get<ApiResponse<F2Employee[]>>("/employees", {
      params: search ? { q: search } : undefined,
    });
    return response.data;
  },
};

export default EmployeeService;
