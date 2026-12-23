import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, ApiError } from "../lib/api/client";
import type { SessionUser } from "../lib/api/contracts";
import { DEMO_USER, createDemoSource } from "./demo";
import { PORTFOLIO, safeSession } from "./portfolio";
import { apiSource, type WorkspaceSource } from "./sources";

type SessionState =
  | { status: "loading" }
  | { status: "anonymous"; apiAvailable: boolean; notice?: string }
  | { status: "authenticated"; user: SessionUser; source: WorkspaceSource };

interface SessionContextValue {
  state: SessionState;
  login(email: string, password: string): Promise<void>;
  logout(): Promise<void>;
  enterDemo(): void;
  expire(): void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

/** Diferencia "servidor indisponível" (sem banco, sem Functions, rede) de credenciais inválidas. */
function isUnavailable(error: unknown): boolean {
  if (error instanceof ApiError) return error.status === 503 || error.status === 404 || error.status >= 500;
  return true; // falha de rede ou resposta não-JSON
}

export function loginErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401 || error.status === 400) return "E-mail ou senha incorretos.";
    if (error.status === 429) return "Muitas tentativas. Aguarde alguns minutos e tente novamente.";
    if (error.status === 403) return "Esta conta não tem acesso ao workspace.";
  }
  if (isUnavailable(error)) return "O servidor não está disponível no momento. Tente novamente mais tarde.";
  return error instanceof Error ? error.message : "Não foi possível entrar.";
}

const DEMO_FLAG = "valor.demo-session";

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>(() =>
    PORTFOLIO || safeSession.get(DEMO_FLAG) ? { status: "authenticated", user: DEMO_USER, source: createDemoSource() } : { status: "loading" });

  useEffect(() => {
    if (PORTFOLIO || safeSession.get(DEMO_FLAG)) return;
    let cancelled = false;
    api.me()
      .then(response => {
        if (cancelled) return;
        // Sem Pages Functions (ex.: `vite dev`), o servidor devolve HTML e o corpo vem nulo.
        if (!response?.user) setState({ status: "anonymous", apiAvailable: false });
        else setState({ status: "authenticated", user: response.user, source: apiSource });
      })
      .catch(error => {
        if (!cancelled) setState({ status: "anonymous", apiAvailable: !isUnavailable(error) });
      });
    return () => { cancelled = true; };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const response = await api.login({ email: email.trim(), password });
    if (!response?.user) throw new Error("O servidor não está disponível no momento. Tente novamente mais tarde.");
    setState({ status: "authenticated", user: response.user, source: apiSource });
  }, []);

  const logout = useCallback(async () => {
    const current = state;
    if (current.status === "authenticated" && current.source.mode === "api") {
      await api.logout().catch(() => undefined);
    }
    safeSession.remove(DEMO_FLAG);
    window.location.hash = "#/dashboard";
    // Portfólio: "Sair" recomeça a demonstração do zero.
    if (PORTFOLIO) { setState({ status: "authenticated", user: DEMO_USER, source: createDemoSource() }); return; }
    setState({ status: "anonymous", apiAvailable: current.status === "authenticated" ? current.source.mode === "api" : true });
  }, [state]);

  const enterDemo = useCallback(() => {
    // Só o modo é lembrado nesta aba; os dados demonstrativos são recriados a cada carregamento.
    safeSession.set(DEMO_FLAG, "1");
    setState({ status: "authenticated", user: DEMO_USER, source: createDemoSource() });
  }, []);

  const expire = useCallback(() => {
    setState({ status: "anonymous", apiAvailable: true, notice: "Sua sessão expirou. Entre novamente para continuar." });
  }, []);

  const value = useMemo(() => ({ state, login, logout, enterDemo, expire }), [state, login, logout, enterDemo, expire]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession fora do SessionProvider");
  return ctx;
}

/** Usuário autenticado e origem de dados; só usar dentro da área logada. */
export function useAuth() {
  const { state, logout } = useSession();
  if (state.status !== "authenticated") throw new Error("useAuth requer sessão autenticada");
  return { user: state.user, source: state.source, logout };
}
