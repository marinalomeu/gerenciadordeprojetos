# POC local — Claude + MCP

POC isolada do produto. Não usa banco real, não publica endpoint e não contém credenciais.

## O que existe

- Worker Cloudflare com servidor MCP stateless via `createMcpHandler`.
- SDK oficial MCP TypeScript v2.
- Ferramentas: `list_my_tasks`, `create_task`, `update_task_status`.
- Dados sintéticos de dois workspaces.
- Identidade de demonstração configurada no servidor por `DEMO_ACTOR_ID`; a identidade nunca é aceita como argumento de ferramenta nem por header enviado pelo cliente.
- Auditoria em memória para ações de escrita e tentativas negadas.
- Testes unitários de isolamento entre workspaces.

## Rodar localmente

Requer Node.js 22+ e npm.

```bash
npm install
npm test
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
- A conexão remota de Claude em claude.ai pode exigir autorização própria do protocolo MCP; esta POC local valida o servidor e as ferramentas, não conclui a conexão remota.

## Critérios para avançar

1. Instalação e typecheck sem erros.
2. Testes verdes para isolamento e auditoria.
3. Ferramentas visíveis e executáveis no MCP Inspector.
4. Só então avaliar integração com a API e dados reais, sem provisionar recursos remotos automaticamente.
