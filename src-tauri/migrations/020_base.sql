-- Base do clube (9.18): piscina de jovens separada do elenco. O jogador é
-- uma linha normal de `jogadores` (com atributos), SEM contrato — o vínculo
-- com o clube vive aqui. Promover = criar contrato + apagar da base.
CREATE TABLE base (
  jogador_id INTEGER PRIMARY KEY REFERENCES jogadores(id) ON DELETE CASCADE,
  clube_id INTEGER NOT NULL REFERENCES clubes(id)
);
