-- D-160: conexão individual com Claude (servidor MCP remoto + OAuth 2.1 com PKCE).
-- Cada pessoa autoriza a própria conta; a conexão guarda escopos, exige confirmação para
-- ações destrutivas (padrão) e pode ser revogada a qualquer momento. Tokens e códigos são
-- guardados apenas como hash SHA-256.

CREATE TABLE oauth_clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id varchar(64) NOT NULL UNIQUE,
  client_name varchar(120) NOT NULL,
  redirect_uris text[] NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX oauth_clients_created_idx ON oauth_clients(created_at);

CREATE TABLE ai_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES oauth_clients(id) ON DELETE CASCADE,
  scopes text[] NOT NULL,
  confirm_destructive boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz,
  revoked_at timestamptz,
  CONSTRAINT ai_connections_scopes_check CHECK (scopes <@ ARRAY['read', 'write', 'delete']::text[] AND 'read' = ANY(scopes))
);
CREATE INDEX ai_connections_member_idx ON ai_connections(member_id, created_at DESC);
-- Uma conexão ativa por pessoa e cliente: autorizar de novo atualiza a existente.
CREATE UNIQUE INDEX ai_connections_active_unique ON ai_connections(member_id, client_id) WHERE revoked_at IS NULL;

CREATE TABLE oauth_codes (
  code_hash varchar(64) PRIMARY KEY,
  connection_id uuid NOT NULL REFERENCES ai_connections(id) ON DELETE CASCADE,
  redirect_uri text NOT NULL,
  code_challenge varchar(128) NOT NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz
);
CREATE INDEX oauth_codes_expires_idx ON oauth_codes(expires_at);

CREATE TABLE ai_tokens (
  token_hash varchar(64) PRIMARY KEY,
  connection_id uuid NOT NULL REFERENCES ai_connections(id) ON DELETE CASCADE,
  kind varchar(10) NOT NULL CHECK (kind IN ('access', 'refresh')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);
CREATE INDEX ai_tokens_connection_idx ON ai_tokens(connection_id);
CREATE INDEX ai_tokens_expires_idx ON ai_tokens(expires_at);
