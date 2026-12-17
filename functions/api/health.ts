/**
 * Diagnóstico público e sem segredos: diz apenas se as variáveis do servidor existem.
 * Útil para conferir a configuração do Worker (Settings → Variables and Secrets).
 */
export const onRequestGet: PagesFunction = async ({ env }) => {
  const configured = Boolean(env.DATABASE_URL);
  return Response.json({
    status: configured ? "ready-for-database-check" : "database-not-configured",
    databaseConfigured: configured,
    bootstrapSecretConfigured: Boolean(env.BOOTSTRAP_SECRET),
    application: "gerenciador-projetos"
  }, { status: configured ? 200 : 503, headers: { "Cache-Control": "no-store" } });
};

interface Env { DATABASE_URL?: string; BOOTSTRAP_SECRET?: string }
type PagesFunction = (context: { env: Env }) => Promise<Response>;
