// src/Components/Shared/ApiErrorBanner.tsx
import React, { memo } from "react";
import { Alert } from "@/Components/Elements/Alert";
import { Button } from "@/Components/Elements/Button";
import { parseApiError } from "@/Utils/errorHandler";
import { cn } from "@/Utils/cn";
import { RefreshCw } from "lucide-react";

export interface ApiErrorBannerProps {
  error: unknown;
  onRetry?: () => void;
  title?: string;
  compact?: boolean;
  className?: string;
}

function getDefaultTitle(status?: number, isUpstreamUnavailable?: boolean): string {
  if (isUpstreamUnavailable || status === 503) {
    return "Layanan Upstream Tidak Tersedia (503)";
  }
  if (status === 403) return "Akses Ditolak (403)";
  if (status === 404) return "Data Tidak Ditemukan (404)";
  if (status === 401) return "Sesi Autentikasi Berakhir (401)";
  if (status === 422) return "Validasi Data Gagal (422)";
  if (status === 400) return "Permintaan Tidak Valid (400)";
  return "Gagal Memuat Data";
}

export const ApiErrorBanner = memo<ApiErrorBannerProps>(
  ({ error, onRetry, title, compact = false, className }) => {
    if (!error) return null;

    const parsed = parseApiError(error);
    const resolvedTitle = title || getDefaultTitle(parsed.status, parsed.isUpstreamUnavailable);
    const variant = parsed.isUpstreamUnavailable || parsed.status === 503 ? "warning" : "destructive";

    return (
      <Alert variant={variant} title={resolvedTitle} className={cn(compact ? "p-3" : "", className)}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p>{parsed.message}</p>
            {(parsed.code || parsed.traceId) && (
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10.5px] font-mono opacity-85">
                {parsed.code && <span>Kode: {parsed.code}</span>}
                {parsed.traceId && <span>Trace ID: {parsed.traceId}</span>}
              </div>
            )}
          </div>
          {onRetry && (
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={onRetry}
              className="bg-card/80 shrink-0 self-start sm:self-center"
            >
              <RefreshCw className="size-3" />
              <span>Coba Lagi</span>
            </Button>
          )}
        </div>
      </Alert>
    );
  },
);

ApiErrorBanner.displayName = "ApiErrorBanner";
export default ApiErrorBanner;
