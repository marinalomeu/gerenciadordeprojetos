# POC — integração MCP com Claude

**Status:** primeira implementação local criada no repositório; testes ainda não executados.  
**Decisão de escopo:** somente Claude no MVP (D-148).  
**Autenticação humana:** três contas manuais, conforme D-149.  
**Restrição:** custo recorrente R$ 0; nenhuma infraestrutura remota será provisionada ou publicada sem aprovação explícita.

## 1. Objetivo

Validar o contrato MCP e a camada de ferramentas antes de conectar a integração à API real do produto. A POC não deve atrasar a construção da plataforma nem introduzir um projeto paralelo de autenticação.

## 2. Implementação local criada

Diretório: `experiments/claude-mcp-poc/`.

- Cloudflare Worker local com Streamable HTTP.
- SDK TypeScript oficial MCP v2 (`@modelcontextprotocol/server`).
- Cloudflare Agents SDK (`createMcpHandler`).
- Ferramentas: `list_my_tasks`, `create_task`, `update_task_status`.
- Dados sintéticos de dois workspaces.
- Identidade de demonstração definida por configuração do Worker, nunca pelo payload da ferramenta.
- Auditoria em memória e testes unitários de isolamento.

## 3. Executar e validar

No diretório da POC, com Node.js 22+:

```bash
npm install
npm test
npm run typecheck
npm run dev
```

Conectar MCP Inspector ao endpoint local indicado pelo Wrangler, normalmente `http://localhost:8787/mcp`.

Para alternar o ator da demonstração, alterar `DEMO_ACTOR_ID` em `wrangler.toml` entre `user-a` e `user-b`, reiniciando o Worker. Essa configuração é exclusivamente de teste; não é autenticação de produção.

## 4. Critérios de aceite locais

1. Dependências instaladas sem conflito.
2. Testes verdes para isolamento de workspaces e auditoria.
3. Typecheck sem erros.
4. MCP Inspector descobre as ferramentas e executa leitura/escrita.
5. Tentativa de alterar ID de outro workspace é recusada sem revelar o recurso.
6. Dados permanecem sintéticos e isolados do produto.

## 5. Próxima etapa após validação

- Integrar as ferramentas à camada de domínio/API do produto, não diretamente às tabelas.
- Derivar o ator da sessão humana validada pelo backend. O MCP nunca poderá aceitar identidade declarada pelo cliente como prova de identidade.
- Aplicar as mesmas permissões de papel, projeto e tarefa da interface web.
- Registrar auditoria no armazenamento do produto.
- Só então avaliar o mecanismo de conexão remota com Claude. OAuth, se necessário para o protocolo MCP remoto, é independente do login humano com três contas e requer decisão técnica específica.
- Não publicar endpoint, criar Worker remoto, KV, banco ou secrets sem aprovação expressa.

## 6. Referências técnicas

- SDK MCP TypeScript v2: https://github.com/modelcontextprotocol/typescript-sdk
- Exemplo oficial Cloudflare Agents MCP Worker: https://github.com/cloudflare/agents/tree/main/examples/mcp-worker
- Cloudflare Workers local development: https://developers.cloudflare.com/workers/local-development/
- MCP Inspector: https://github.com/modelcontextprotocol/inspector
- Claude custom connectors: https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp

## 7. Estado do ambiente

Nenhum endpoint foi publicado. Nenhum banco/KV foi provisionado. Nenhuma credencial real foi usada. O ambiente de execução desta sessão não conseguiu acessar github.com pelo terminal, então instalação de dependências e testes automatizados não foram executados aqui. A POC permanece criada no GitHub, mas ainda não validada em execução.
