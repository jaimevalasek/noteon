-- Schema inicial do NoteOn (migração 1). Apenas aditivo: novas migrações
-- acrescentam colunas/tabelas, nunca reescrevem estas.

CREATE TABLE IF NOT EXISTS noteons (
  id         TEXT PRIMARY KEY,
  title      TEXT NOT NULL,
  -- Caminho relativo na pasta de mídia do app ou URL http(s). Vazio = sem capa.
  cover_path TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- A árvore do curso mora nesta lista plana: `depth` diz o nível e o pai é a
-- linha anterior mais próxima com nível menor. A ordem de leitura é `position`.
CREATE TABLE IF NOT EXISTS outline_nodes (
  id           TEXT PRIMARY KEY,
  noteon_id    TEXT NOT NULL REFERENCES noteons(id) ON DELETE CASCADE,
  title        TEXT NOT NULL DEFAULT '',
  depth        INTEGER NOT NULL DEFAULT 0,
  style        TEXT NOT NULL DEFAULT 'text',
  -- O autor escolheu o estilo à mão; a derivação por nível não o reescreve.
  style_locked INTEGER NOT NULL DEFAULT 0,
  description  TEXT NOT NULL DEFAULT '',
  media_url    TEXT NOT NULL DEFAULT '',
  position     INTEGER NOT NULL DEFAULT 0,
  -- Invariante da fonte: Módulo, Item e Subitem; não existe quarto nível.
  CHECK (depth BETWEEN 0 AND 2),
  CHECK (style IN ('h1', 'h2', 'h3', 'text', 'bold'))
);

CREATE INDEX IF NOT EXISTS idx_outline_nodes_noteon ON outline_nodes(noteon_id, position);
