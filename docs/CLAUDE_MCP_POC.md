# POC — integração MCP com Claude

**Status:** planejamento técnico concluído; implementação e testes ainda não iniciados.  
**Decisão de escopo:** somente Claude no MVP (D-148).  
**Restrição:** custo recorrente R$ 0; nenhuma infraestrutura remota será provisionada ou publicada sem aprovação explícita.

## 1. O que a documentação confirmou

- Claude aceita conectores MCP remotos personalizados nos planos Free, Pro, Max, Ultra, Team e Enterprise. O plano Free permite um conector personalizado por conta.
- A conexão remota parte da infraestrutura da Anthropic, não do computador do usuário. Sem túnel corporativo, o endpoint precisa estar acessível pela internet pública em HTTPS/443.
- No fluxo OAuth, Claude permite usar sua identidade OAuth publicada (CIMD), registro automático (DCR) ou credenciais OAuth próprias.
- Cloudflare Workers OAuth Provider v1 suporta CIMD e mantém compatibilidade com DCR. O suporte CIMD requer habilitação explícita e a flag de compatibilidade `global_fetch_strictly_public`.
- A arquitetura recomendada pelo Cloudflare separa Authorization Server e Resource Server. O servidor de recursos valida tokens com o Authorization Server por Service Binding. O Authorization Server usa KV para persistência.
- O Cloudflare OAuth Provider não é um provedor de identidade: a rota `/authorize` é responsabilidade da aplicação e deve autenticar o usuário e obter consentimento.

## 2. Arquitetura candidata da POC

1. **MCP Resource Server:** Cloudflare Worker com Streamable HTTP, expondo apenas ferramentas de gestão de tarefas/projetos.
2. **OAuth Authorization Server:** Cloudflare Worker com Workers OAuth Provider v1, CIMD habilitado, PKCE e emissão/revogação de tokens.
3. **Persistência OAuth:** Cloudflare KV, vinculada ao Authorization Server.
4. **Identidade humana:** integração com a sessão/autenticação do produto (preferencialmente Neon Managed Better Auth), a validar. Não aceitar identidade enviada em parâmetros, headers arbitrários ou argumentos das ferramentas.
5. **Dados e regras:** camada server-side do produto/Neon, reutilizando o mesmo serviço de autorização da aplicação web. O MCP não terá regras paralelas.
6. **Vínculo de identidade:** token identifica o membro humano e a conexão Claude. Em cada chamada, backend valida membro ativo, workspace, acesso ao projeto/tarefa e escopos concedidos.

A separação em dois Workers é a referência da POC; só será consolidada depois de medir complexidade, limites gratuitos e integração com a autenticação.

## 3. Principal risco técnico a resolver

O OAuth Provider do Cloudflare cuida do protocolo OAuth, tokens e consentimento do cliente MCP, mas não autentica por si só a pessoa da equipe. A rota de autorização precisa validar uma sessão humana existente.

A POC deve demonstrar como o fluxo `/authorize` reconhece uma sessão Neon Managed Better Auth com segurança, inclusive quando o usuário chega a partir de uma janela OAuth aberta pelo Claude. Se a sessão não existir, deve encaminhar ao login do produto e retornar ao fluxo OAuth sem perder state/PKCE. Não assumir que um cookie de sessão pode ser validado por simples decodificação ou que o navegador compartilha automaticamente a sessão entre domínios.

**Gate:** não publicar endpoint nem começar integração real com dados até comprovar a validação server-side da identidade e o vínculo seguro entre usuário, workspace e grant OAuth.

## 4. Etapas e critérios de aceite

### Etapa A — contrato MCP local, sem banco real

- Criar servidor MCP local com transporte Streamable HTTP e ferramentas de teste.
- Usar dados sintéticos e dois usuários/workspaces isolados.
- Testar descoberta/listagem de ferramentas e schemas.
- Testar leitura de tarefas/projetos, criação, edição, mudança de status/prioridade, comentários e exclusão lógica.
- Testar scopes separados de leitura e escrita; chamada sem escopo deve falhar.
- Testar isolamento: usuário A não lê, altera ou descobre IDs de recursos do usuário B.
- Testar validação de argumentos, limites de responsáveis e regras de domínio.
- Testar auditoria com ator humano, conexão, ação, entidade e resultado, sem tokens ou dados sensíveis desnecessários.

### Etapa B — OAuth local

- Integrar Workers OAuth Provider v1 em ambiente local.
- Validar descoberta OAuth/MCP, CIMD, PKCE S256, consentimento, emissão, refresh/rotação e revogação.
- Usar MCP Inspector para executar o fluxo OAuth e chamar as ferramentas.
- Testar token com audience incorreta, expirado, revogado, scope insuficiente e resource server incorreto.
- Confirmar que a revogação impede novas chamadas imediatamente ou dentro do comportamento de revogação efetivamente implementado.

### Etapa C — integração de identidade

- Validar sessão Neon Managed Better Auth server-side no Authorization Server.
- Confirmar login, logout, sessão expirada, membro desativado e remoção de workspace.
- Garantir que cada grant seja vinculado ao usuário autenticado, não ao nome/e-mail fornecido pelo cliente.
- Confirmar que a revogação da conexão Claude invalida o grant correspondente sem afetar outras sessões do produto.
- Não criar projeto Neon nem aplicar migrations sem aprovação específica.

### Etapa D — teste remoto controlado

Somente após aprovação explícita para publicar:
- Criar endpoint HTTPS público em Cloudflare Workers e recursos gratuitos estritamente necessários.
- Configurar secrets/bindings sem inserir credenciais no GitHub, frontend ou logs.
- Conectar uma conta Claude de teste e executar o conjunto de aceitação.
- Medir requests, CPU, KV reads/writes, latência e consumo do Neon.
- Desligar/remover recursos da POC caso o custo zero não possa ser garantido.

## 5. Ferramentas e fontes técnicas

- Claude — conectores remotos: https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp
- Cloudflare — servidor MCP remoto: https://developers.cloudflare.com/agents/model-context-protocol/guides/remote-mcp-server/
- Cloudflare — autorização MCP: https://developers.cloudflare.com/agents/model-context-protocol/protocol/authorization/
- Cloudflare — Workers OAuth Provider v1 e CIMD: https://developers.cloudflare.com/changelog/post/2026-10-01-workers-oauth-provider-1x/
- Workers OAuth Provider — Authorization Server, CIMD, PKCE e tokens: https://github.com/cloudflare/workers-oauth-provider/blob/main/docs/authorization-server.md
- Workers OAuth Provider — autenticação upstream: https://github.com/cloudflare/workers-oauth-provider/blob/main/docs/upstream-sign-in.md
- MCP Inspector: https://github.com/modelcontextprotocol/inspector

## 6. Estado e limites desta etapa

- A documentação oficial indica compatibilidade de protocolo entre Claude e Cloudflare Workers OAuth Provider, inclusive CIMD.
- A validação de sessão Neon Managed Better Auth no fluxo OAuth ainda é uma incógnita técnica.
- O repositório principal contém documentação de produto e especificação, mas ainda não contém a aplicação/infraestrutura para executar essa POC.
- Nenhum servidor foi criado, nenhum endpoint publicado, nenhum banco ou KV provisionado e nenhum teste de integração foi executado.
- O próximo passo de implementação é construir a POC local isolada, sem credenciais reais e sem dados de produção. O teste remoto depende de aprovação específica.


## Revisão de autenticação do produto — D-149 (2026-12-17)

O produto não utilizará Neon Managed Better Auth nem OAuth para o login humano do MVP. O acesso à plataforma será feito por três contas fixas cadastradas manualmente, com e-mail autorizado e senha armazenada como hash. A POC MCP deve consumir a sessão já validada pelo backend e continuar limitando as operações às permissões do usuário autenticado. Não implementar fluxo de convites, registro público ou identidade externa. Qualquer OAuth exigido pelo protocolo MCP remoto é uma camada distinta e só deverá ser reavaliada se for indispensável para conectar Claude; não confundir OAuth do conector com autenticação de login da plataforma.
