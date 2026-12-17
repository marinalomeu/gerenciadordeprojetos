# Divisão de implementação: estrutura e interface

**Decisão aprovada em 2026-12-17:** a implementação estrutural fica sob responsabilidade do agente técnico; o desenho e a implementação visual das telas ficam sob responsabilidade do Claude, que já tem acesso ao repositório.

## Responsabilidades do agente técnico

- Modelo de dados, Drizzle schema e migrations.
- Pages Functions/API server-side, validação, autorização e regras de negócio.
- Autenticação, sessões, segurança, auditoria e integração de dados.
- Testes unitários, de integração e de segurança.
- Tipos e contratos compartilhados da API, documentação técnica e CI.
- Revisão de compatibilidade entre frontend e backend.

## Responsabilidades do Claude

- Arquitetura visual e UX das telas.
- Layout responsivo, navegação, componentes visuais, estados vazios/carregamento/erro e acessibilidade da interface.
- Implementação e refinamento dos componentes e páginas React.
- Aplicação da identidade visual aprovada e uso da logo oficial.

## Fronteiras para evitar conflitos

1. Claude deve concentrar as mudanças visuais em `src/` (páginas, componentes, estilos e assets da interface).
2. O agente técnico deve concentrar mudanças estruturais em `functions/`, `src/lib/db/`, `drizzle/`, testes de backend e documentação técnica.
3. Não editar nem substituir arquivos do outro escopo sem coordenação explícita.
4. O frontend deve consumir a API por HTTP; nunca conectar diretamente ao Neon nem expor `DATABASE_URL`, segredos ou credenciais no bundle do navegador.
5. Os contratos atuais estão documentados em `docs/API_CONTRACTS.md` e tipados em `src/lib/api/contracts.ts`; o cliente HTTP está em `src/lib/api/client.ts`. Ainda são contratos iniciais: ao evoluir uma rota, atualizar a documentação e os tipos no mesmo lote. Se um contrato precisar mudar, coordenar com Claude para manter frontend e backend compatíveis.
6. Não introduzir autenticação pública, novos provedores de IA, notificações ou serviços pagos.
7. Não provisionar banco, KV, secrets, endpoints públicos ou deploy sem autorização explícita.
8. Não assumir que CI verde significa que o backend está operacional: o banco ainda não foi provisionado e migrations não foram aplicadas.

## Fluxo de integração

- Claude trabalha nas telas e componentes sem bloquear o avanço estrutural.
- O agente técnico implementa e testa os módulos de backend em commits pequenos e coerentes.
- A integração ocorre por contratos documentados e testes; quando necessário, criar mocks tipados no frontend sem simular que o banco real está conectado.
- Antes de qualquer publicação, executar CI completo e validar a aplicação integrada em ambiente autorizado.

## Escopo visual esperado

A interface deverá contemplar os fluxos aprovados no briefing: login fechado; Dashboard; All Tasks com Board inicial e filtros; List, Board, Calendar e Workload; criação/edição e detalhe de tarefas; projetos e membros; comentários, subtarefas, tags, links, tempo e campos personalizados; lixeira; configurações e conexão individual com Claude, conforme a implementação estrutural disponibilizar cada recurso.

A implementação visual pode avançar por etapas. Não criar telas que afirmem disponibilidade de funcionalidades ainda não implementadas no backend; usar estados de indisponibilidade ou dados demonstrativos claramente identificados quando apropriado.
