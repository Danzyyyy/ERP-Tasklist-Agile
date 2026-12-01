// src/Components/Shared/PmChecklistSection.tsx
import React, { useEffect, useMemo, useState } from "react";
import { PM_CHECKLIST_DEFAULT_ITEMS } from "@/Constants/ReviewConstant";
import type { PmChecklistPayload } from "@/Services/ReviewService";
import type { PmChecklistItemKey, Task } from "@/Types/task";
import { Button } from "@/Components/Elements/Button";
import { Checkbox } from "@/Components/Elements/Checkbox";
import { Badge } from "@/Components/Elements/Badge";
import { formatDateTime } from "@/Utils/formatters";
import { CheckCircle2, Lock, UserCheck } from "lucide-react";

export interface PmChecklistSectionProps {
  task: Task;
  isPm: boolean;
  isPending?: boolean;
  onVerify: (checklist: PmChecklistPayload) => void;
}

export const PmChecklistSection: React.FC<PmChecklistSectionProps> = ({
  task,
  isPm,
  isPending = false,
  onVerify,
}) => {
  const isPmVerified = Boolean(task.isPmVerified);

  const itemsFromBackend = useMemo(() => {
    const map = new Map<string, { label: string; isChecked: boolean; checkedBy?: string | null; checkedAt?: string | null }>();
    (task.pmChecklists ?? []).forEach((item) => {
      map.set(item.itemKey, {
        label: item.label,
        isChecked: Boolean(item.isChecked),
        checkedBy: item.checkedBy,
        checkedAt: item.checkedAt,
      });
    });
    return map;
  }, [task.pmChecklists]);

  const [checks, setChecks] = useState<PmChecklistPayload>({
    DELIVERABLE_MATCHES_SCOPE: false,
    REVIEW_AND_TEST_PASSED: false,
    DOCUMENTATION_AND_HANDOVER_READY: false,
  });

  useEffect(() => {
    setChecks({
      DELIVERABLE_MATCHES_SCOPE:
        isPmVerified || Boolean(itemsFromBackend.get("DELIVERABLE_MATCHES_SCOPE")?.isChecked),
      REVIEW_AND_TEST_PASSED:
        isPmVerified || Boolean(itemsFromBackend.get("REVIEW_AND_TEST_PASSED")?.isChecked),
      DOCUMENTATION_AND_HANDOVER_READY:
        isPmVerified || Boolean(itemsFromBackend.get("DOCUMENTATION_AND_HANDOVER_READY")?.isChecked),
    });
  }, [task.id, isPmVerified, itemsFromBackend]);

  const allChecked =
    checks.DELIVERABLE_MATCHES_SCOPE &&
    checks.REVIEW_AND_TEST_PASSED &&
    checks.DOCUMENTATION_AND_HANDOVER_READY;

  const toggleItem = (key: PmChecklistItemKey, nextVal: boolean) => {
    if (isPmVerified || !isPm) return;
    setChecks((prev) => ({ ...prev, [key]: nextVal }));
  };

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        {PM_CHECKLIST_DEFAULT_ITEMS.map(({ key, label }) => {
          const backendItem = itemsFromBackend.get(key);
          const displayLabel = backendItem?.label || label;
          const checked = isPmVerified ? true : checks[key];
          const actor = backendItem?.checkedBy || (isPmVerified ? task.pmVerifiedBy : null);
          const timestamp = backendItem?.checkedAt || (isPmVerified ? task.pmVerifiedAt : null);

          return (
            <label
              key={key}
              className={`flex items-start justify-between gap-3 p-2.5 rounded-lg border text-xs transition-colors ${
                checked
                  ? "border-success-subtle-border bg-success-subtle/30"
                  : "border-border bg-card"
              } ${!isPmVerified && isPm ? "cursor-pointer hover:bg-muted/40" : "cursor-default"}`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <Checkbox
                  checked={checked}
                  disabled={isPmVerified || !isPm}
                  onCheckedChange={(val) => toggleItem(key, Boolean(val))}
                  className="mt-0.5"
                />
                <div className="min-w-0">
                  <p className="font-medium text-foreground leading-snug">{displayLabel}</p>
                  {(actor || timestamp) && (
                    <p className="text-[10px] text-muted-foreground font-mono mt-0.5">
                      Dicentang oleh: {actor || "Project Manager"}
                      {timestamp ? ` · ${formatDateTime(timestamp)}` : ""}
                    </p>
                  )}
                </div>
              </div>
              <Badge variant={checked ? "APPROVED" : "PENDING"} size="xs" className="shrink-0">
                {checked ? "OK" : "BELUM"}
              </Badge>
            </label>
          );
        })}
      </div>

      {isPmVerified ? (
        <div className="text-[11px] text-success-subtle-foreground flex items-center gap-1.5 font-medium pt-0.5">
          <CheckCircle2 className="size-4 text-success shrink-0" />
          <span>
            Ketiga sub-item DoD diverifikasi oleh{" "}
            <b>{task.pmVerifiedBy || "Project Manager"}</b>
            {task.pmVerifiedAt ? ` (${formatDateTime(task.pmVerifiedAt)})` : ""}. Gerbang Sign-Off TL
            kini terbuka!
          </span>
        </div>
      ) : isPm ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
          <span className="text-[11px] text-muted-foreground">
            {allChecked
              ? "Semua 3 sub-item terpenuhi. Klik untuk mengesahkan verifikasi PM."
              : "Centang seluruh 3 sub-item di atas agar isPmVerified dapat disahkan."}
          </span>
          <Button
            type="button"
            variant="primary"
            size="sm"
            loading={isPending}
            disabled={!allChecked || isPending}
            onClick={() => onVerify(checks)}
            className="shrink-0"
          >
            <UserCheck className="size-3.5 mr-1" />
            Validasi Kelayakan PM (3/3)
          </Button>
        </div>
      ) : (
        <div className="text-[11px] font-semibold text-warning-subtle-foreground flex items-center gap-1.5 pt-0.5">
          <Lock className="size-3.5 shrink-0" />
          <span>
            Menunggu Project Manager mencentang seluruh 3 sub-item ceklis DoD sebelum Sign-off TL terbuka.
          </span>
        </div>
      )}
    </div>
  );
};

export default PmChecklistSection;
