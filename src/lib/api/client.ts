import type {
  ApiErrorBody,
  CreateProjectInput,\n  ProjectDeletedResponse,\n  ProjectDetailResponse,\n  UpdateProjectInput,
  CreateTaskInput,
  CreatedResponse,
  DeletedResponse,
  LoginInput,
  LoginResponse,
  OkResponse,
  ProjectListResponse,
  TaskListResponse,
  UpdateTaskInput,
  UpdatedResponse
} from "./contracts";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(path, {
    ...init,
    headers,
    credentials: "same-origin",
    cache: "no-store"
  });

  const body = await response.json().catch(() => null) as ApiErrorBody | null;
  if (!response.ok) {
    throw new ApiError(
      body?.error ?? "Não foi possível concluir a solicitação.",
      response.status,
      body?.details
    );
  }
  return body as T;
}

export const api = {
  login(input: LoginInput) {
    return request<LoginResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(input)
    });
  },

  me() {
    return request<LoginResponse>("/api/auth/me");
  },

  logout() {
    return request<OkResponse>("/api/auth/logout", { method: "POST" });
  },

  listProjects() {
    return request<ProjectListResponse>("/api/projects");
  },

  createProject(input: CreateProjectInput) {
    return request<CreatedResponse>("/api/projects", {
      method: "POST",
      body: JSON.stringify(input)
    });
  },

  getProject(id: string) {
    return request<ProjectDetailResponse>(`/api/projects/${encodeURIComponent(id)}`);
  },

  updateProject(id: string, input: UpdateProjectInput) {
    return request<UpdatedResponse>(`/api/projects/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input)
    });
  },

  deleteProject(id: string) {
    return request<ProjectDeletedResponse>(`/api/projects/${encodeURIComponent(id)}`, {
      method: "DELETE"
    });
  },

  listTasks() {
    return request<TaskListResponse>("/api/tasks");
  },

  createTask(input: CreateTaskInput) {
    return request<CreatedResponse>("/api/tasks", {
      method: "POST",
      body: JSON.stringify(input)
    });
  },

  updateTask(id: string, input: UpdateTaskInput) {
    return request<UpdatedResponse>(`/api/tasks/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input)
    });
  },

  moveTaskToTrash(id: string) {
    return request<DeletedResponse>(`/api/tasks/${encodeURIComponent(id)}`, {
      method: "DELETE"
    });
  }
};
