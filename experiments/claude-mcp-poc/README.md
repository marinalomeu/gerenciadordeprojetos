# POC local — Claude + MCP

POC técnica isolada do produto. Não usa banco real, não publica endpoint e não contém credenciais.

> **Status: validação parcial; integração HTTP/MCP inconclusiva e temporariamente adiada.** Os testes de domínio passaram. Os testes de integração HTTP contra o handler MCP retornaram HTTP 403 no ambiente de teste e, por isso, foram separados do CI principal. Isso não significa que a conexão com Claude esteja validada.

## O que existe

- Worker Cloudflare com servidor MCP stateless via `createMcpHandler`.
- SDK oficial MCP TypeScript v2.
- Ferramentas: `list_my_tasks`, `create_task`, `update_task_status`.
- Dados sintéticos de dois workspaces.
- Identidade de demonstração configurada no servidor por `DEMO_ACTOR_ID`; a identidade nunca é aceita como argumento de ferramenta nem por header enviado pelo cliente.
- Auditoria em memória para ações de escrita e tentativas negadas.
- Testes unitários de domínio para isolamento entre workspaces e auditoria.
- Testes HTTP/MCP experimentais mantidos separados, fora da validação principal do CI.

## Validação automatizada

O CI executa:

1. Testes unitários de domínio (`npm run test:unit`).
2. Verificação de tipos TypeScript (`npm run typecheck`).
3. Validação de configuração/empacotamento Wrangler (`npx wrangler deploy --dry-run`).

Os testes de integração HTTP não fazem parte do CI principal enquanto a causa do HTTP 403 não for esclarecida. Podem ser executados separadamente com `npm run test:integration`, mas atualmente são conhecidos por falhar no ambiente de teste.

## Rodar localmente

Requer Node.js 22+ e npm.

```bash
npm install
npm run test:unit
npm run typecheck
npm run dev
```

Conecte o MCP Inspector ao endereço local indicado pelo Wrangler, normalmente `http://localhost:8787/mcp`.

## Testar outro usuário

Altere `DEMO_ACTOR_ID` no início de `src/index.ts` para `user-b` e reinicie o Worker. A identidade é configuração de servidor exclusiva desta POC; não é mecanismo de autenticação de produção.

## Limitações deliberadas

- Dados são sintéticos e ficam em memória; reiniciar o Worker restaura os exemplos.
- Ainda não há ligação com Neon, API do produto, sessão de usuário ou conta Claude.
- O Worker é apenas local. Não fazer deploy.
- A identidade fixa serve para testar isolamento no domínio. Na integração real, o backend deverá derivar o usuário da sessão já validada pelo login fechado do produto.
- A conexão remota de Claude em claude.ai pode exigir autorização própria do protocolo MCP; esta POC não comprova conexão remota nem execução de ferramentas via Claude.

## Próxima validação

Retomar a integração MCP quando a API real do produto estiver implementada. Nessa etapa, validar o fluxo ponta a ponta com a identidade autenticada, permissões do usuário, auditoria e uma conexão Claude real, sem provisionar recursos remotos automaticamente.
