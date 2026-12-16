// src/Hooks/useGetAllProjects.ts
import { useQuery } from "@tanstack/react-query";
import ProjectService from "@/Services/ProjectService";
import { PROJECT_QUERY_KEYS } from "@/Constants/ProjectConstant";
import { useAuth } from "@/Hooks/useAuth";

export const useGetAllProjects = () => {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: PROJECT_QUERY_KEYS.list({ status: "ALL" }),
    queryFn: async () => {
      const res = await ProjectService.getAll({ status: "ALL" });
      return res.data || [];
    },
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000,
  });
};

export default useGetAllProjects;
