// src/Hooks/useGetEmployees.ts
import { useQuery } from "@tanstack/react-query";
import EmployeeService, { type F2Employee } from "@/Services/EmployeeService";

export const useGetEmployees = (search?: string) => {
  return useQuery<F2Employee[]>({
    queryKey: ["employees", search ?? ""],
    queryFn: async () => {
      const res = await EmployeeService.getAll(search);
      return res.data || [];
    },
    staleTime: 1000 * 60 * 5,
  });
};

export default useGetEmployees;
