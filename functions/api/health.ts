export const onRequestGet: PagesFunction = async ({ env }) => {
  const configured = Boolean(env.DATABASE_URL);
  return Response.json({
    status: configured ? "ready-for-database-check" : "database-not-configured",
    databaseConfigured: configured,
    application: "gerenciador-projetos"
  }, { status: configured ? 200 : 503 });
};

interface Env { DATABASE_URL?: string }
type PagesFunction = (context: { env: Env }) => Promise<Response>;