// src/Hooks/useSeedDemoData.ts
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import ModuleService from "@/Services/ModuleService";
import { DEFAULT_PROJECT_ID } from "@/Constants/CommonConstant";
import { useProject } from "@/Contexts/ProjectContext";
import { getErrorMessage } from "@/Utils/errorHandler";

export const useSeedDemoData = () => {
  const queryClient = useQueryClient();
  const { activeProjectId } = useProject();
  const [seeding, setSeeding] = useState(false);

  const seed = async () => {
    setSeeding(true);
    try {
      const targetProjectId = activeProjectId || DEFAULT_PROJECT_ID;
      toast.info("Menyelaraskan modul dari baseline Modul E-3...");
      await ModuleService.seedFromBaseline(targetProjectId);
      await queryClient.invalidateQueries();
      toast.success("Struktur modul dari baseline berhasil disinkronkan!");
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Gagal menyinkronkan modul dari baseline"));
    } finally {
      setSeeding(false);
    }
  };

  return { seed, seeding };
};

export default useSeedDemoData;

