import type { FeedbackLabel, HistoryPage, ScanDetail, ScanResult, User } from "./types";

const BASE = "/api/v1";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(BASE + path, {
      credentials: "include",
      ...options,
      headers: { "Content-Type": "application/json", ...(options.headers ?? {}) },
    });
  } catch {
    throw new ApiError(0, "Could not reach the server. Check your connection and try again.");
  }
  if (response.status === 204) {
    return undefined as T;
  }
  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (!response.ok) {
    const message =
      (data as { error?: { message?: string } } | null)?.error?.message ??
      "Something went wrong. Please try again.";
    throw new ApiError(response.status, message);
  }
  return data as T;
}

function post<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, { method: "POST", body: JSON.stringify(body) });
}

export const api = {
  scanUrl: (url: string) => post<ScanResult>("/scan/url", { url }),
  scanUpi: (payload: string) => post<ScanResult>("/scan/upi", { payload }),
  scanMessage: (text: string) => post<ScanResult>("/scan/message", { text }),
  me: () => request<User>("/auth/me"),
  login: (email: string, password: string) => post<User>("/auth/login", { email, password }),
  register: (email: string, password: string) => post<{ message: string }>("/auth/register", { email, password }),
  logout: () => post<void>("/auth/logout", {}),
  history: (page = 1, limit = 20) => request<HistoryPage>(`/scans?page=${page}&limit=${limit}`),
  scanDetail: (id: string) => request<ScanDetail>(`/scans/${id}`),
  deleteScan: (id: string) => request<void>(`/scans/${id}`, { method: "DELETE" }),
  feedback: (id: string, label: FeedbackLabel) => post<void>(`/scans/${id}/feedback`, { label }),
};
