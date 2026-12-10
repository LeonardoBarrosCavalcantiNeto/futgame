CREATE TABLE escalacoes (
  clube_id INTEGER PRIMARY KEY REFERENCES clubes(id) ON DELETE CASCADE,
  formacao TEXT NOT NULL CHECK (formacao IN ('4-3-3','4-4-2','4-2-3-1','3-5-2')),
  titulares TEXT NOT NULL,
  reservas TEXT NOT NULL
);
