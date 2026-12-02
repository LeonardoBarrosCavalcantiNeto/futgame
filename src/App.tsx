import { useState } from "react";
import type { Save } from "./core/modelos/save";
import { validarPack } from "./core/pack/validar-pack";
import { recomecarJogo } from "./data/servico-jogo";
import packMinimo from "./packs/pack-minimo.json";
import { SelecaoClube } from "./ui/selecao/SelecaoClube";

const SLOT_MARCO_1 = 1;
const validacao = validarPack(JSON.stringify(packMinimo));

interface CarreiraIniciada {
  save: Save;
  nomeClube: string;
}

function App() {
  const [carreira, setCarreira] = useState<CarreiraIniciada | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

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
      setCarreira({ save, nomeClube });
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <main style={estiloPagina}>
      {carreira ? (
        <div>
          <h1>Carreira iniciada</h1>
          <p>
            Treinador: {carreira.save.nomeTreinador}
            <br />
            Clube: {carreira.nomeClube}
            <br />
            Data: {carreira.save.dataJogo}
          </p>
        </div>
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
