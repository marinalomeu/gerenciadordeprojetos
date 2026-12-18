# Deploy: Neon + Cloudflare Workers

Tudo é feito pelos painéis web e pelo GitHub Actions; nada depende de comandos na máquina de ninguém.
Nenhum segredo é colado em chat, código ou issue: eles ficam só nos cofres do GitHub e do Cloudflare.

## 1. Neon (banco)

1. Em console.neon.tech, crie um projeto no plano **Free** (região sugerida: **AWS São Paulo / sa-east-1**), Postgres 17, banco `neondb`.
2. Em **Branches**, crie a branch `preview` a partir de `main` (banco separado para os deploys de pré-visualização).
3. Em **Connect**, copie a connection string de cada branch com **Connection pooling desligado** (formato `postgresql://…/neondb?sslmode=require`).

## 2. GitHub (migrations)

Em **Settings → Secrets and variables → Actions → New repository secret**:

| Nome | Valor |
|---|---|
| `DATABASE_URL` | connection string da branch `main` do Neon |
| `DATABASE_URL_PREVIEW` | connection string da branch `preview` |

O workflow **Database migrations** (`.github/workflows/database-migrate.yml`) aplica `drizzle/migrations/*.sql` em ordem, uma vez cada (controle em `schema_migrations`):
- automaticamente a cada push na `main` que altere migrations (produção);
- em cada pull request que altere migrations: aplica no banco `preview` e, em produção, só testa a conexão e lista pendentes;
- manualmente em **Actions → Database migrations → Run workflow**, escolhendo `production` ou `preview` (com opção de só listar pendentes).

## 3. Cloudflare (Worker com arquivos estáticos)

O repositório está conectado a um **Worker** chamado `gerenciadordeprojetos` (Workers Builds). A configuração fica em `wrangler.jsonc`:
- o build roda `npm run build` e publica `dist/` como arquivos estáticos (SPA);
- `/api/*` é atendido por `worker/index.ts`, que executa os handlers de `functions/api` (mesmo formato do Pages; a tabela de rotas fica em `worker/routes.ts`, e um teste falha se algum arquivo ficar de fora);
- o nome em `wrangler.jsonc` precisa ser igual ao do Worker no painel.

No painel do Worker → **Settings → Variables and Secrets**, adicione como **Secret**:
- `DATABASE_URL`: connection string da branch `main` do Neon;
- `BOOTSTRAP_SECRET`: frase longa e aleatória (guarde-a).

Atenção: são variáveis **de execução** (Settings → Variables and Secrets), não as de **Build** (Settings → Build → Variables), que só existem durante a compilação. Depois de salvar, a Cloudflare publica uma nova versão; para conferir, abra `https://<endereço do Worker>/api/health`, que deve mostrar `"databaseConfigured": true` e `"bootstrapSecretConfigured": true` (sem revelar valores). O `wrangler.jsonc` usa `keep_vars: true` para que um deploy não apague variáveis criadas no painel.

A `main` publica em produção (`https://gerenciadordeprojetos.<sua-conta>.workers.dev`). Branches e PRs geram versões de pré-visualização, que **usam as mesmas variáveis da produção** (o banco `preview` do Neon fica para testes de migration pelo GitHub Actions).

## 4. Primeiro acesso

1. Rode as migrations (passo 2) no banco de destino.
2. Abra `https://<endereço do Worker>/#/setup`, informe o `BOOTSTRAP_SECRET`, o nome do workspace e de uma a três contas (ao menos um Admin, senhas com 12+ caracteres). Quem ainda não tem e-mail pode ser cadastrado depois: o Admin usa **Equipe → Adicionar pessoa** (limite de três contas ativas). Depois do primeiro acesso, cada pessoa deve trocar a senha inicial em **Configurações → Senha e sessão**.
3. A configuração só funciona uma vez; depois disso a API responde 409. Opcional: apague o `BOOTSTRAP_SECRET` do Cloudflare.

`GET /api/health` informa se o `DATABASE_URL` está configurado.

## Limites (custo zero)

Neon Free e Cloudflare Workers Free (D-133). Senhas usam PBKDF2-SHA256 com 100.000 iterações, o máximo aceito pelo WebCrypto do Workers. Não ativar planos pagos sem aprovação.
