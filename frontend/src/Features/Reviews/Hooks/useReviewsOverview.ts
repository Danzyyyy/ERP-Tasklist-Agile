// src/Features/Reviews/Hooks/useReviewsOverview.ts
import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import TaskService from "@/Services/TaskService";
import { TASK_QUERY_KEYS } from "@/Constants/TaskConstant";
import { DEFAULT_PROJECT_ID } from "@/Constants/CommonConstant";
import { useProject } from "@/Contexts/ProjectContext";
import { getReviewStageStatus } from "@/Utils/taskUtils";
import type { Task } from "@/Types/task";

export type ReviewTabType = "ALL" | "STAGE_1" | "STAGE_2" | "SIGNOFF";

export function useReviewsOverview() {
  const { activeProjectId } = useProject();
  const [tab, setTab] = useState<ReviewTabType>("ALL");

  const [activeReviewTask, setActiveReviewTask] = useState<Task | null>(null);
  const [activeSignOffTask, setActiveSignOffTask] = useState<Task | null>(null);
  const [activeDetailTask, setActiveDetailTask] = useState<Task | null>(null);

  const {
    data: allReviewTasks = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: [...TASK_QUERY_KEYS.all, "reviews", activeProjectId],
    queryFn: async () => {
      const res = await TaskService.getAll();
      const rawTasks = res.data || [];

      const projectTasks = rawTasks.filter((t) => {
        const projId = t.projectId || t.module?.projectId;
        if (projId) {
          return projId === activeProjectId;
        }
        return activeProjectId === DEFAULT_PROJECT_ID;
      });

      return projectTasks.filter((t) => t.status === "IN_REVIEW" || t.status === "DONE");
    },
  });

  // Hitung antrean sub-tahap berdasarkan reviewType + reviewLogs
  const tabCounts = useMemo(() => {
    let stage1 = 0;
    let stage2 = 0;
    let signoff = 0;

    allReviewTasks.forEach((t) => {
      if (t.status === "DONE") {
        signoff++;
        return;
      }
      if (t.status === "IN_REVIEW") {
        const prog = getReviewStageStatus(t);
        if (!prog.stage1Passed) {
          stage1++;
        } else if (!prog.stage2Passed) {
          stage2++;
        } else {
          signoff++;
        }
      }
    });

    return {
      stage1,
      stage2,
      signoff,
      all: allReviewTasks.length,
    };
  }, [allReviewTasks]);

  const relevantTasks = useMemo(() => {
    switch (tab) {
      case "STAGE_1":
        return allReviewTasks.filter((t) => {
          if (t.status !== "IN_REVIEW") return false;
          return !getReviewStageStatus(t).stage1Passed;
        });
      case "STAGE_2":
        return allReviewTasks.filter((t) => {
          if (t.status !== "IN_REVIEW") return false;
          const prog = getReviewStageStatus(t);
          return prog.stage1Passed && !prog.stage2Passed;
        });
      case "SIGNOFF":
        return allReviewTasks.filter((t) => {
          if (t.status === "DONE") return true;
          if (t.status === "IN_REVIEW") {
            return getReviewStageStatus(t).bothPassed;
          }
          return false;
        });
      case "ALL":
      default:
        return allReviewTasks;
    }
  }, [allReviewTasks, tab]);

  const getEmptyMessage = () => {
    switch (tab) {
      case "STAGE_1":
        return "Tidak ada tugas di Sub-Tahap 1 (CODE_REVIEW / RESULT_REVIEW).";
      case "STAGE_2":
        return "Tidak ada tugas di Sub-Tahap 2 (QA_TESTING / ACCEPTANCE_REVIEW).";
      case "SIGNOFF":
        return "Tidak ada tugas yang siap di Gerbang Ceklis PM & Sign-Off DONE.";
      default:
        return "Tidak ada tugas dalam antrean IN_REVIEW atau DONE pada proyek aktif.";
    }
  };

  return {
    tab,
    setTab,
    tabCounts,
    relevantTasks,
    isLoading,
    isError,
    error,
    refetch,
    getEmptyMessage,
    activeReviewTask,
    setActiveReviewTask,
    activeSignOffTask,
    setActiveSignOffTask,
    activeDetailTask,
    setActiveDetailTask,
  };
}

export default useReviewsOverview;
