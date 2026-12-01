// src/Utils/errorHandler.ts

export interface ParsedApiError {
  message: string;
  status?: number;
  code?: string;
  traceId?: string;
  isUpstreamUnavailable: boolean;
  validationErrors?: Record<string, string>;
}

export function getErrorMessage(
  error: unknown,
  fallbackMessage = "Terjadi kesalahan sistem",
): string {
  if (!error) return fallbackMessage;

  if (typeof error === "string") return error;

  const err = error as Record<string, any>;

  if (err.isValidationError && err.validationErrors) {
    const firstField = Object.keys(err.validationErrors)[0];
    if (firstField && err.validationErrors[firstField]) {
      return err.validationErrors[firstField];
    }
  }

  if (err.allErrors && Array.isArray(err.allErrors) && err.allErrors.length > 0) {
    return err.allErrors[0];
  }

  if (err.response?.data?.message) {
    return err.response.data.message;
  }

  if (err.message && typeof err.message === "string") {
    return err.message;
  }

  return fallbackMessage;
}

export function parseApiError(
  error: unknown,
  fallbackMessage = "Terjadi kesalahan saat berkomunikasi dengan server.",
): ParsedApiError {
  if (!error) {
    return {
      message: fallbackMessage,
      isUpstreamUnavailable: false,
    };
  }

  const err = error as Record<string, any>;
  const status: number | undefined =
    typeof err.status === "number"
      ? err.status
      : typeof err.response?.status === "number"
        ? err.response.status
        : undefined;
  const code: string | undefined = err.code || err.response?.data?.code || undefined;
  const traceId: string | undefined = err.traceId || err.response?.data?.traceId || undefined;
  const isUpstreamUnavailable = Boolean(
    err.isUpstreamUnavailable || status === 503 || status === 0 || code === "UPSTREAM_UNAVAILABLE",
  );

  return {
    message: getErrorMessage(error, fallbackMessage),
    status,
    code,
    traceId,
    isUpstreamUnavailable,
    validationErrors: err.validationErrors,
  };
}
