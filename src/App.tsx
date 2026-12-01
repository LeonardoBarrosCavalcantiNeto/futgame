import { escalar } from "./engine/auxiliares-teste";
import { criarCena } from "./engine/cena";
import { nomesDosJogadores } from "./engine/descrever-evento";
import { simularPartida } from "./engine/partida";
import type { Escalacao } from "./engine/tipos-partida";
import type { EstiloJogador } from "./ui/campo/PartidaCampo";
import { PartidaTela } from "./ui/partida/PartidaTela";

const casa = escalar(() => 74, 1, 0);
const fora = escalar(() => 70, 2, 100);
const resultado = simularPartida(casa, fora, 2027);
const cena = criarCena(resultado, { CASA: casa, FORA: fora });
const nomes = nomesDosJogadores({ CASA: casa, FORA: fora });
const nomesDosTimes = { CASA: "Time A", FORA: "Time B" };

function estilosDoTime(escalacao: Escalacao, primaria: string, secundaria: string) {
  return escalacao.titulares.map((jogador, indice): [number, EstiloJogador] => [
    jogador.id,
    { numero: indice + 1, corPrimaria: primaria, corSecundaria: secundaria },
  ]);
}

const estilos = new Map<number, EstiloJogador>([
  ...estilosDoTime(casa, "#1d4ed8", "#ffffff"),
  ...estilosDoTime(fora, "#dc2626", "#111827"),
]);

function App() {
  return (
    <main style={{ position: "fixed", inset: 0, padding: 16, boxSizing: "border-box" }}>
      <PartidaTela
        cena={cena}
        eventos={resultado.eventos}
        estilos={estilos}
        nomes={nomes}
        nomesDosTimes={nomesDosTimes}
      />
    </main>
  );
}

export default App;
