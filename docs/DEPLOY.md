# Deploy: Neon + Cloudflare Pages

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

## 3. Cloudflare Pages (site + API)

O deploy é feito pelo workflow **Deploy Cloudflare Pages** (`.github/workflows/deploy-pages.yml`), sem conectar o repositório pelo painel do Cloudflare.

1. Em `https://dash.cloudflare.com/profile/api-tokens` → **Create Token** → **Custom token**: permissão **Account › Cloudflare Pages › Edit**, recurso da sua conta. Copie o token.
2. Copie o **Account ID** (aparece na URL do painel, `dash.cloudflare.com/<account id>/…`, ou em *Account home*).
3. Adicione no GitHub (Settings → Secrets and variables → Actions): `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` e `BOOTSTRAP_SECRET` (frase longa e aleatória; guarde-a).

O workflow cria o projeto `gerenciador-projetos` se não existir, copia `DATABASE_URL`/`DATABASE_URL_PREVIEW`/`BOOTSTRAP_SECRET` para as variáveis secretas do Pages (produção e preview) e publica:
- push na `main` → `https://gerenciador-projetos.pages.dev` (banco de produção);
- pull request → `https://<branch>.gerenciador-projetos.pages.dev` (banco `preview`).

A pasta `functions/` vira a API em `/api/*`.

## 4. Primeiro acesso

1. Rode as migrations (passo 2) no banco de destino.
2. Abra `https://<projeto>.pages.dev/#/setup`, informe o `BOOTSTRAP_SECRET`, o nome do workspace e as três contas (ao menos um Admin, senhas com 12+ caracteres).
3. A configuração só funciona uma vez; depois disso a API responde 409. Opcional: apague o `BOOTSTRAP_SECRET` do Cloudflare.

`GET /api/health` informa se o `DATABASE_URL` está configurado.

## Limites (custo zero)

Neon Free e Cloudflare Pages Free (D-133). Não ativar planos pagos sem aprovação.
