import type { AppState, LoginInfo, Member } from "./types";

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 500, code = "UNKNOWN") {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

type ApiErrorPayload = {
  code?: string;
  message?: string;
};

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  let response: Response;
  try {
    response = await fetch(path, {
      credentials: "same-origin",
      cache: "no-store",
      ...options,
      headers,
    });
  } catch {
    throw new ApiError("网络好像走丢了，检查一下连接？", 0, "NETWORK_ERROR");
  }

  if (!response.ok) {
    let payload: ApiErrorPayload = {};
    try {
      payload = (await response.json()) as ApiErrorPayload;
    } catch {
      // Keep the friendly fallback below.
    }
    throw new ApiError(
      payload.message || "小屋暂时没有回应，请稍后再试",
      response.status,
      payload.code || "REQUEST_FAILED",
    );
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const api = {
  loginInfo: () => request<LoginInfo>("/api/login-info", { cache: "no-store" }),
  login: (memberId: string, code: string) =>
    request<{ member: Member }>("/api/login", {
      method: "POST",
      body: JSON.stringify({ memberId, code }),
    }),
  logout: () => request<{ ok: true }>("/api/logout", { method: "POST" }),
  state: () => request<AppState>("/api/state"),

  createTask: (input: Record<string, unknown>) =>
    request<AppState>("/api/tasks", { method: "POST", body: JSON.stringify(input) }),
  updateTask: (taskId: string, input: Record<string, unknown>) =>
    request<AppState>(`/api/tasks/${taskId}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  archiveTask: (taskId: string) =>
    request<AppState>(`/api/tasks/${taskId}`, { method: "DELETE" }),
  restoreTask: (taskId: string) =>
    request<AppState>(`/api/tasks/${taskId}/restore`, { method: "POST" }),

  completeTask: (taskId: string) =>
    request<AppState>(`/api/tasks/${taskId}/complete`, { method: "POST" }),
  undoCompletion: (completionId: string) =>
    request<AppState>(`/api/completions/${completionId}`, { method: "DELETE" }),
  combine: () => request<AppState>("/api/wallet/combine", { method: "POST" }),

  createWish: (content: string) =>
    request<AppState>("/api/wishes", { method: "POST", body: JSON.stringify({ content }) }),
  fulfillWish: (wishId: string, note: string) =>
    request<AppState>(`/api/wishes/${wishId}/fulfill`, {
      method: "POST",
      body: JSON.stringify({ note }),
    }),
  withdrawWish: (wishId: string) =>
    request<AppState>(`/api/wishes/${wishId}/withdraw`, { method: "POST" }),

  updateSettings: (input: Record<string, unknown>) =>
    request<AppState>("/api/settings", { method: "PATCH", body: JSON.stringify(input) }),
  changeAccessCode: (currentCode: string, newCode: string) =>
    request<AppState>("/api/settings/access-code", {
      method: "POST",
      body: JSON.stringify({ currentCode, newCode }),
    }),
};

export const exportUrl = "/api/export";
