import { useCallback, useEffect, useState } from "react";

/** Roteador mínimo baseado em hash (#/rota?parametros), sem dependências externas. */
export interface Route {
  path: string;
  segments: string[];
  params: URLSearchParams;
}

function readRoute(): Route {
  const raw = window.location.hash.replace(/^#/, "") || "/dashboard";
  const [pathPart, query = ""] = raw.split("?");
  const path = "/" + pathPart.replace(/^\/+|\/+$/g, "");
  return { path, segments: path.split("/").filter(Boolean), params: new URLSearchParams(query) };
}

function buildHash(path: string, params?: URLSearchParams | Record<string, string | undefined>): string {
  const search = params instanceof URLSearchParams ? params : new URLSearchParams(
    Object.entries(params ?? {}).filter((e): e is [string, string] => !!e[1])
  );
  const query = search.toString();
  return `#${path}${query ? `?${query}` : ""}`;
}

export function navigate(path: string, params?: URLSearchParams | Record<string, string | undefined>, options: { replace?: boolean } = {}) {
  const hash = buildHash(path, params);
  if (options.replace) {
    window.history.replaceState(null, "", hash);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  } else {
    window.location.hash = hash;
  }
}

export function hrefTo(path: string, params?: Record<string, string | undefined>): string {
  return buildHash(path, params);
}

export function useRoute() {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const onChange = () => setRoute(readRoute());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  /** Atualiza parâmetros da rota atual preservando o caminho. */
  const setParams = useCallback((update: (params: URLSearchParams) => URLSearchParams | void, options: { replace?: boolean } = { replace: true }) => {
    const current = readRoute();
    const next = new URLSearchParams(current.params);
    const result = update(next) ?? next;
    navigate(current.path, result, options);
  }, []);

  return { ...route, setParams };
}

/** Abre o detalhe de uma tarefa sobre a tela atual. */
export function openTask(taskId: string) {
  const current = readRoute();
  const params = new URLSearchParams(current.params);
  params.set("task", taskId);
  navigate(current.path, params);
}

export function closeTask() {
  const current = readRoute();
  const params = new URLSearchParams(current.params);
  params.delete("task");
  navigate(current.path, params);
}

/** Abre o detalhe de uma meta (?goal=) na rota atual. */
export function openGoal(goalId: string) {
  const current = readRoute();
  const params = new URLSearchParams(current.params);
  params.set("goal", goalId);
  params.delete("task");
  navigate(current.path, params);
}

export function closeGoal() {
  const current = readRoute();
  const params = new URLSearchParams(current.params);
  params.delete("goal");
  navigate(current.path, params);
}

/** A partir do detalhe de uma meta, abre uma tarefa fechando a meta (evita painéis empilhados). */
export function openTaskFromGoal(taskId: string) {
  const current = readRoute();
  const params = new URLSearchParams(current.params);
  params.delete("goal");
  params.set("task", taskId);
  navigate(current.path, params);
}
