import { useState } from "react";
import type { Save } from "./core/modelos/save";
import { validarPack } from "./core/pack/validar-pack";
import { jogadorRepositorio } from "./data/repositorios/jogador-repositorio";
import { recomecarJogo } from "./data/servico-jogo";
import { montarEscalacao } from "./engine/montar-escalacao";
import type { Escalacao } from "./engine/tipos-partida";
import packMinimo from "./packs/pack-minimo.json";
import { EscalacaoTela } from "./ui/escalacao/EscalacaoTela";
import { PartidaFluxo } from "./ui/partida/PartidaFluxo";
import { prepararPartida, type PartidaPronta } from "./ui/partida/preparar-partida";
import { SelecaoClube } from "./ui/selecao/SelecaoClube";

const SLOT_MARCO_1 = 1;
const validacao = validarPack(JSON.stringify(packMinimo));

interface CarreiraIniciada {
  save: Save;
  nomeClube: string;
  escalacao: Escalacao;
}

function App() {
  const [carreira, setCarreira] = useState<CarreiraIniciada | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [partida, setPartida] = useState<PartidaPronta | null>(null);

  const estiloPagina = {
    position: "fixed",
    inset: 0,
    padding: 24,
    boxSizing: "border-box",
    overflowY: "auto",
    background: "#111827",
    color: "#e5e7eb",
  } as const;

  if (!validacao.ok) {
    return (
      <main style={estiloPagina}>
        <h1>Pack inválido</h1>
        <ul>
          {validacao.erros.map((mensagem) => (
            <li key={mensagem}>{mensagem}</li>
          ))}
        </ul>
      </main>
    );
  }

  const pack = validacao.pack;

  async function confirmar(nomeTreinador: string, nomeClube: string) {
    setOcupado(true);
    setErro(null);
    try {
      const save = await recomecarJogo(SLOT_MARCO_1, pack, nomeTreinador, nomeClube);
      if (save.clubeId === null) throw new Error("O save não tem clube.");
      const elenco = await jogadorRepositorio.listarPorClube(save.clubeId);
      const escalacao = montarEscalacao(elenco, "4-3-3", save.clubeId);
      setCarreira({ save, nomeClube, escalacao });
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  async function jogar() {
    if (!carreira || carreira.save.clubeId === null) return;
    setOcupado(true);
    setErro(null);
    try {
      setPartida(await prepararPartida(pack, carreira.save.clubeId, carreira.escalacao));
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <main style={estiloPagina}>
      {carreira ? (
        partida ? (
          <PartidaFluxo
            key={partida.semente}
            cena={partida.cena}
            eventos={partida.eventos}
            estilos={partida.estilos}
            nomes={partida.nomes}
            nomesDosTimes={partida.nomesDosTimes}
            resultado={partida.resultado}
            onVoltar={() => setPartida(null)}
          />
        ) : (
          <EscalacaoTela
            nomeTreinador={carreira.save.nomeTreinador}
            nomeClube={carreira.nomeClube}
            escalacao={carreira.escalacao}
            ocupado={ocupado}
            erro={erro}
            onJogar={() => {
              void jogar();
            }}
          />
        )
      ) : (
        <SelecaoClube
          pack={pack}
          ocupado={ocupado}
          erro={erro}
          onConfirmar={(treinador, clube) => {
            void confirmar(treinador, clube);
          }}
        />
      )}
    </main>
  );
}

export default App;
