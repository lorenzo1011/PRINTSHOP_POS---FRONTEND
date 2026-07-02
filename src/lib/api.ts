import axios, { AxiosError, type AxiosRequestConfig } from "axios";
import { toast } from "sonner";
import { useAuthStore } from "../store/auth-store";
import type { ApiErrorPayload, Page, Wrapped } from "../types/domain";

const baseURL = import.meta.env.VITE_API_BASE_URL ?? "/api";

export const http = axios.create({
  baseURL: baseURL.endsWith("/") ? baseURL : `${baseURL}/`,
  headers: { "Content-Type": "application/json" },
});

let refreshPromise: Promise<string> | null = null;

type RefreshPayload = { access: string } | Wrapped<{ access: string }>;

function accessFromRefresh(payload: RefreshPayload) {
  if ("success" in payload && "data" in payload) return payload.data.access;
  return payload.access;
}

http.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

http.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorPayload>) => {
    const original = error.config as (AxiosRequestConfig & { _retry?: boolean }) | undefined;
    const refresh = useAuthStore.getState().refreshToken;

    const requestUrl = original?.url ?? "";
    const isAuthRefresh = requestUrl.includes("auth/refresh/");
    const isAuthLogin = requestUrl.includes("auth/login/");

    if (error.response?.status === 401 && original && !original._retry && refresh && !isAuthRefresh && !isAuthLogin) {
      original._retry = true;
      refreshPromise ??= axios
        .post<RefreshPayload>(`${http.defaults.baseURL}auth/refresh/`, { refresh })
        .then((response) => {
          const access = accessFromRefresh(response.data);
          if (!access) throw new Error("Refresh response did not include an access token");
          useAuthStore.getState().setAccessToken(access);
          return access;
        })
        .finally(() => {
          refreshPromise = null;
        });

      try {
        const access = await refreshPromise;
        original.headers = { ...original.headers, Authorization: `Bearer ${access}` };
        return http(original);
      } catch {
        useAuthStore.getState().clearSession();
        toast.error("Session expired. Please sign in again.");
      }
    }

    if (error.response?.status === 401 && !refresh && !isAuthLogin) {
      useAuthStore.getState().clearSession();
    }

    return Promise.reject(error);
  },
);

export function unwrapResponse<T>(payload: Wrapped<T> | T): T {
  if (payload && typeof payload === "object" && "success" in payload && "data" in payload) {
    return (payload as Wrapped<T>).data;
  }
  return payload as T;
}

export function normalizePage<T>(payload: Wrapped<Page<T>> | Page<T> | T[]): Page<T> {
  const unwrapped = unwrapResponse<Page<T> | T[]>(payload);
  if (Array.isArray(unwrapped)) {
    return { count: unwrapped.length, next: null, previous: null, results: unwrapped };
  }
  return unwrapped;
}

export function apiMessage(error: unknown, fallback = "Something went wrong") {
  if (axios.isAxiosError<ApiErrorPayload>(error)) {
    return error.response?.data?.message ?? error.message ?? fallback;
  }
  return fallback;
}

export const api = {
  async getWrapped<T>(url: string, config?: AxiosRequestConfig) {
    const response = await http.get<Wrapped<T> | T>(url, config);
    return unwrapResponse<T>(response.data);
  },
  async postWrapped<T, B = unknown>(url: string, body?: B, config?: AxiosRequestConfig) {
    const response = await http.post<Wrapped<T> | T>(url, body, config);
    return unwrapResponse<T>(response.data);
  },
  async patchWrapped<T, B = unknown>(url: string, body?: B, config?: AxiosRequestConfig) {
    const response = await http.patch<Wrapped<T> | T>(url, body, config);
    return unwrapResponse<T>(response.data);
  },
  async deleteWrapped<T = Record<string, never>>(url: string, config?: AxiosRequestConfig) {
    const response = await http.delete<Wrapped<T> | T>(url, config);
    return unwrapResponse<T>(response.data);
  },
  async getPage<T>(url: string, config?: AxiosRequestConfig) {
    const response = await http.get<Wrapped<Page<T>> | Page<T> | T[]>(url, config);
    return normalizePage<T>(response.data);
  },
  downloadUrl(path: string) {
    const normalized = path.startsWith("/") ? path.slice(1) : path;
    return `${http.defaults.baseURL}${normalized}`;
  },
};
