CREATE TABLE taticas (
  clube_id INTEGER PRIMARY KEY REFERENCES clubes(id) ON DELETE CASCADE,
  mentalidade TEXT NOT NULL CHECK (mentalidade IN ('defensiva','equilibrada','ofensiva')),
  linhas TEXT NOT NULL CHECK (linhas IN ('recuadas','normais','adiantadas'))
);
