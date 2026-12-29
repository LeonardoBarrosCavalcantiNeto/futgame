export type PosicaoLinha = "ZAG" | "LD" | "LE" | "VOL" | "MC" | "MEI" | "PON" | "ATA";
export type Posicao = "GOL" | PosicaoLinha;
export type Pe = "D" | "E" | "A";
/** Origem do jogador no pack (9.10): real (fonte verificada) ou gerado (procedural). */
export type OrigemJogador = "real" | "gerado";

export interface AtributosLinha {
  ritmo: number;
  finalizacao: number;
  passe: number;
  drible: number;
  defesa: number;
  fisico: number;
}

export interface AtributosGoleiro {
  elasticidade: number;
  manejo: number;
  chute: number;
  reflexos: number;
  velocidade: number;
  posicionamento: number;
}

export interface Contrato {
  id: number;
  clubeId: number;
  salario: number;
  dataInicio: string;
  dataFim: string;
}

interface JogadorBase {
  id: number;
  nome: string;
  dataNascimento: string;
  nacionalidade: string;
  pe: Pe;
  potencial: number;
  contrato: Contrato | null;
  /** Código externo estável do pack (8.1): player:<slug>. Nulo em saves/packs antigos. */
  codigo?: string | null;
  /** Origem declarada no pack (9.10). Nulo em saves/packs antigos = desconhecido. */
  origem?: OrigemJogador | null;
  /** Treinador sinalizou para vender/emprestar: aumenta chance de proposta (9.14). */
  sinalizadoVenda?: boolean;
}

export interface JogadorGoleiro extends JogadorBase {
  posicao: "GOL";
  atributos: AtributosGoleiro;
}

export interface JogadorLinha extends JogadorBase {
  posicao: PosicaoLinha;
  atributos: AtributosLinha;
}

export type Jogador = JogadorGoleiro | JogadorLinha;

export function ehGoleiro(jogador: Jogador): jogador is JogadorGoleiro {
  return jogador.posicao === "GOL";
}
