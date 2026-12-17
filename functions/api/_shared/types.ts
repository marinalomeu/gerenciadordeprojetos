export interface AppEnv {
  DATABASE_URL?: string;
}
export interface RequestContext {
  request: Request;
  env: AppEnv;
}
export interface AuthenticatedMember {
  id: string;
  workspace_id: string;
  email: string;
  display_name: string;
  role: "Admin" | "Manager" | "Collaborator" | "Viewer";
  timezone: string;
}
