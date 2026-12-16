// src/Contexts/ProjectContext.tsx
import React, { createContext, useContext, useCallback, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import ProjectService from "@/Services/ProjectService";
import { PROJECT_QUERY_KEYS } from "@/Constants/ProjectConstant";
import { DEFAULT_PROJECT_ID } from "@/Constants/CommonConstant";
import { TASK_QUERY_KEYS } from "@/Constants/TaskConstant";
import { MODULE_QUERY_KEYS } from "@/Constants/ModuleConstant";
import { PROGRESS_QUERY_KEYS } from "@/Constants/ProgressConstant";
import { useAuth } from "@/Hooks/useAuth";
import type { ProjectItem, ProjectGuardResponse } from "@/Types/task";

export interface ProjectContextType {
  activeProjectId: string;
  activeProject: ProjectItem | null;
  projects: ProjectItem[];
  isLoadingProjects: boolean;
  projectsError: unknown;
  guard: ProjectGuardResponse | null;
  guardError: unknown;
  isAllowed: boolean;
  setActiveProjectId: (id: string) => void;
  refetchProjects: () => Promise<void>;
  refetchGuard: () => Promise<void>;
}

export const ProjectContext = createContext<ProjectContextType | undefined>(undefined);

const STORAGE_KEY = "erp_active_project_id";

export const ProjectProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();

  const [activeProjectId, setActiveProjectIdState] = useState<string>(() => {
    return localStorage.getItem(STORAGE_KEY) || DEFAULT_PROJECT_ID;
  });

  // Fetch only REGISTERED projects for switcher
  const {
    data: projectsData,
    isLoading: isLoadingProjects,
    error: projectsError,
    refetch: refetchProjectsQuery,
  } = useQuery({
    queryKey: PROJECT_QUERY_KEYS.list({ status: "REGISTERED" }),
    queryFn: async () => {
      const res = await ProjectService.getAll({ status: "REGISTERED" });
      return (res.data || []).filter((p) => p.status === "REGISTERED");
    },
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000,
  });

  const projects = useMemo(() => projectsData || [], [projectsData]);

  // If stored project ID is not in REGISTERED list, resolve immediately to the first REGISTERED project
  const resolvedActiveProjectId = useMemo(() => {
    if (projects.length > 0 && !projects.some((p) => p.projectId === activeProjectId)) {
      return projects[0].projectId;
    }
    return activeProjectId;
  }, [projects, activeProjectId]);

  // Persist automatic fallback to state and localStorage when stored project is invalid/non-REGISTERED
  useEffect(() => {
    if (!isAuthenticated || isLoadingProjects || projects.length === 0) return;
    const isValidStoredProject = projects.some((p) => p.projectId === activeProjectId);
    if (!isValidStoredProject) {
      const fallbackProjectId = projects[0].projectId;
      setActiveProjectIdState(fallbackProjectId);
      localStorage.setItem(STORAGE_KEY, fallbackProjectId);
      queryClient.invalidateQueries({ queryKey: TASK_QUERY_KEYS.all });
      queryClient.invalidateQueries({ queryKey: MODULE_QUERY_KEYS.all });
      queryClient.invalidateQueries({ queryKey: PROGRESS_QUERY_KEYS.all });
      queryClient.invalidateQueries({ queryKey: PROJECT_QUERY_KEYS.all });
    }
  }, [isAuthenticated, isLoadingProjects, projects, activeProjectId, queryClient]);

  // Active project object
  const activeProject = useMemo(() => {
    return projects.find((p) => p.projectId === resolvedActiveProjectId) || null;
  }, [projects, resolvedActiveProjectId]);

  // Fetch guard for active project only after REGISTERED project list is resolved
  const {
    data: guardData,
    error: guardError,
    refetch: refetchGuardQuery,
  } = useQuery({
    queryKey: PROJECT_QUERY_KEYS.guard(resolvedActiveProjectId),
    queryFn: async () => ProjectService.getGuard(resolvedActiveProjectId),
    enabled: isAuthenticated && !isLoadingProjects && Boolean(resolvedActiveProjectId),
  });

  const guard = guardData || null;
  const isAllowed = guard ? guard.allowed : true;

  const setActiveProjectId = useCallback(
    (id: string) => {
      setActiveProjectIdState(id);
      localStorage.setItem(STORAGE_KEY, id);
      // Invalidate queries so that dashboard, kanban, modules, and tasks update automatically
      queryClient.invalidateQueries({ queryKey: TASK_QUERY_KEYS.all });
      queryClient.invalidateQueries({ queryKey: MODULE_QUERY_KEYS.all });
      queryClient.invalidateQueries({ queryKey: PROGRESS_QUERY_KEYS.all });
      queryClient.invalidateQueries({ queryKey: PROJECT_QUERY_KEYS.all });
    },
    [queryClient],
  );

  const refetchProjects = useCallback(async () => {
    await refetchProjectsQuery();
  }, [refetchProjectsQuery]);

  const refetchGuard = useCallback(async () => {
    await refetchGuardQuery();
  }, [refetchGuardQuery]);

  const value = useMemo<ProjectContextType>(
    () => ({
      activeProjectId: resolvedActiveProjectId,
      activeProject,
      projects,
      isLoadingProjects,
      projectsError,
      guard,
      guardError,
      isAllowed,
      setActiveProjectId,
      refetchProjects,
      refetchGuard,
    }),
    [
      resolvedActiveProjectId,
      activeProject,
      projects,
      isLoadingProjects,
      projectsError,
      guard,
      guardError,
      isAllowed,
      setActiveProjectId,
      refetchProjects,
      refetchGuard,
    ],
  );

  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
};

export function useProject() {
  const context = useContext(ProjectContext);
  if (!context) {
    throw new Error("useProject must be used within a ProjectProvider");
  }
  return context;
}

export default ProjectProvider;
