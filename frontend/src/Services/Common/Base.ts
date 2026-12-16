// src/Services/Common/Base.ts
import axios, { type AxiosInstance, type AxiosRequestConfig, type AxiosResponse } from "axios";
import { sessionUtils } from "@/Utils/sessionUtils";
import type {
  ApiDependencyConflictError,
  ApiResponse,
  ApiValidationError,
  StructuredApiError,
} from "@/Types/api";

export const AUTH_UNAUTHORIZED_EVENT = "erp:auth:unauthorized";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api/v1";

export const apiClient: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
  timeout: 15000,
});

// Request Interceptor: Attach Bearer Token
apiClient.interceptors.request.use(
  (config) => {
    const token = sessionUtils.getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// Response Interceptor: Normalize response & errors
apiClient.interceptors.response.use(
  (response: AxiosResponse) => {
    // If backend returns { status: 'success' }, normalize it to success: true
    if (response.data && typeof response.data === "object") {
      if (response.data.status === "success" && response.data.success === undefined) {
        response.data.success = true;
      }
    }
    return response;
  },
  (error) => {
    if (!error.response) {
      const networkError: StructuredApiError = {
        message: "Tidak dapat terhubung ke server backend. Periksa koneksi atau status layanan.",
        status: 0,
        code: "NETWORK_ERROR",
        isUpstreamUnavailable: true,
        isApiError: true,
      };
      return Promise.reject(networkError);
    }

    const { status, data, config } = error.response;
    const requestUrl = String(config?.url || "");

    // Handle 409 Dependency Warning Confirmation Required
    if (status === 409 && (data?.requiresConfirmation || data?.code === "DEPENDENCY_WARNING_CONFIRMATION_REQUIRED")) {
      const conflictError: ApiDependencyConflictError = {
        message: data?.message || "Prasyarat WARNING belum selesai. Konfirmasi diperlukan.",
        status: 409,
        code: data?.code || "DEPENDENCY_WARNING_CONFIRMATION_REQUIRED",
        requiresConfirmation: Boolean(data?.requiresConfirmation ?? true),
        warnings: Array.isArray(data?.warnings) ? data.warnings : [],
        isDependencyConflict: true,
      };
      return Promise.reject(conflictError);
    }

    // Handle 422 Validation Error
    if (status === 422) {
      const validationErrors: Record<string, string> = {};
      const allErrors: string[] = [];

      if (data?.errors && typeof data.errors === "object") {
        Object.entries(data.errors).forEach(([field, msgs]) => {
          const messageArray = Array.isArray(msgs) ? msgs : [String(msgs)];
          validationErrors[field] = messageArray[0] || "Validasi gagal";
          allErrors.push(...messageArray);
        });
      }

      const validationError: ApiValidationError = {
        message: allErrors[0] || data?.message || "Data yang dikirimkan tidak valid",
        validationErrors,
        allErrors,
        status: 422,
        code: data?.code,
        traceId: data?.traceId,
        isValidationError: true,
      };

      return Promise.reject(validationError);
    }

    // Handle 401 Unauthorized (clear session & trigger redirect listener unless logging in
    // or an upstream E-3 proxy endpoint forwarded a 401 while the user's E-4 JWT itself is valid)
    if (status === 401) {
      const message = data?.message || "Sesi autentikasi berakhir. Silakan login kembali.";
      const isLoginRequest = requestUrl.includes("/auth/login");
      const isUpstreamE3Proxy =
        (requestUrl.includes("/execution-readiness") ||
          requestUrl.includes("/planning-references")) &&
        Boolean(data?.projectId);

      if (!isLoginRequest && !isUpstreamE3Proxy && typeof window !== "undefined") {
        sessionUtils.clearSession();
        window.dispatchEvent(new CustomEvent(AUTH_UNAUTHORIZED_EVENT, { detail: { message } }));
      }
      const unauthorizedError: StructuredApiError = {
        message: isUpstreamE3Proxy
          ? "Kesiapan eksekusi Modul E-3 belum terverifikasi untuk peran saat ini."
          : message,
        status: isUpstreamE3Proxy ? 403 : 401,
        code: isUpstreamE3Proxy ? "E3_UNVERIFIED" : data?.code || "UNAUTHORIZED",
        traceId: data?.traceId,
        isApiError: true,
      };
      return Promise.reject(unauthorizedError);
    }

    // Fallback default message by status code
    const defaultByStatus: Record<number, string> = {
      400: "Permintaan tidak valid atau ditolak oleh aturan bisnis.",
      403: "Akses ditolak: Anda tidak memiliki wewenang untuk tindakan ini.",
      404: "Data atau sumber daya yang diminta tidak ditemukan.",
      503: "Layanan upstream sedang tidak tersedia. Silakan coba beberapa saat lagi.",
    };

    const structuredError: StructuredApiError = {
      message: data?.message || defaultByStatus[status] || `Terjadi kesalahan server (${status})`,
      status,
      code: data?.code,
      traceId: data?.traceId,
      isUpstreamUnavailable: status === 503 || data?.code === "UPSTREAM_UNAVAILABLE",
      isApiError: true,
    };

    return Promise.reject(structuredError);
  },
);

export const apiUtils = {
  get: <T = ApiResponse<unknown>>(
    url: string,
    config?: AxiosRequestConfig,
  ): Promise<AxiosResponse<T>> => {
    return apiClient.get<T>(url, config);
  },

  post: <T = ApiResponse<unknown>>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig,
  ): Promise<AxiosResponse<T>> => {
    return apiClient.post<T>(url, data, config);
  },

  put: <T = ApiResponse<unknown>>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig,
  ): Promise<AxiosResponse<T>> => {
    return apiClient.put<T>(url, data, config);
  },

  patch: <T = ApiResponse<unknown>>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig,
  ): Promise<AxiosResponse<T>> => {
    return apiClient.patch<T>(url, data, config);
  },

  delete: <T = ApiResponse<unknown>>(
    url: string,
    config?: AxiosRequestConfig,
  ): Promise<AxiosResponse<T>> => {
    return apiClient.delete<T>(url, config);
  },
};
