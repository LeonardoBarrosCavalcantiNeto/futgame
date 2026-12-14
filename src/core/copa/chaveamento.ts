import { Aleatorio } from "../aleatorio";
import { adicionarDias, diaDaSemana, primeiroDiaDaSemanaDoMes } from "../calendario/datas";
import { embaralhar } from "../embaralhar";

export type FaseDaCopa = "primeira" | "oitavas" | "quartas" | "semis" | "final";

export interface ConfrontoDaCopa {
  mandanteId: number;
  visitanteId: number;
  /** Jogo único (primeira e final) ou ida e volta (oitavas a semis). */
  idaEVolta: boolean;
}

export interface PartidaDaCopa {
  fase: FaseDaCopa;
  jogo: 1 | 2;
  data: string;
  mandanteId: number;
  visitanteId: number;
}

const QUARTA_FEIRA = 3;

/** Datas das fases da Copa: quartas-feiras a partir da 1ª quarta de fevereiro. */
export function datasDaCopa(ano: number): Record<FaseDaCopa, string[]> {
  const primeiraQuarta = primeiroDiaDaSemanaDoMes(ano, 2, QUARTA_FEIRA);
  const quarta = (semanas: number) => adicionarDias(primeiraQuarta, semanas * 7);
  return {
    // 1ª fase: 3 quartas em fevereiro/março (jogo único da Série B).
    primeira: [quarta(0), quarta(1), quarta(2)],
    // Oitavas: ida e volta em abril/maio (Série A estreia).
    oitavas: [quarta(9), quarta(10)],
    quartas: [quarta(16), quarta(17)],
    semis: [quarta(24), quarta(25)],
    // Final única no início de dezembro (primeira quarta de dezembro).
    final: [primeiroDiaDaSemanaDoMes(ano, 12, QUARTA_FEIRA)],
  };
}

/** Embaralha com a seed e enfrenta os dois blocos (mais forte x mais fraco). */
function confrontosDoEmbaralho(
  clubes: readonly number[],
  aleatorio: Aleatorio,
  idaEVolta: boolean,
): ConfrontoDaCopa[] {
  const ordem = embaralhar([...clubes], aleatorio);
  const confrontos: ConfrontoDaCopa[] = [];
  for (let i = 0; i < ordem.length / 2; i++) {
    const a = ordem[i]!;
    const b = ordem[ordem.length - 1 - i]!;
    confrontos.push({ mandanteId: a, visitanteId: b, idaEVolta });
  }
  return confrontos;
}

/**
 * Chaveamento inicial da Copa (40 clubes): a Série B joga a 1ª fase (jogo único,
 * 10 confrontos); os 10 vencedores se juntam à Série A nas oitavas (16 confrontos
 * de ida e volta = 32 jogos). As fases seguintes nascem dos vencedores.
 */
export function chaveamentoInicialDaCopa(
  serieA: readonly number[],
  serieB: readonly number[],
  seed: number,
): {
  primeiraFase: ConfrontoDaCopa[];
  oitavasSemeadas: readonly number[]; // só os clubes da B passam por aqui
} {
  const aleatorio = new Aleatorio(seed);
  const primeiraFase = confrontosDoEmbaralho(serieB, aleatorio, false);
  void serieA;
  return { primeiraFase, oitavasSemeadas: serieB };
}

/** Monta as partidas agendáveis de uma fase a partir dos confrontos. */
export function partidasDaFase(
  fase: FaseDaCopa,
  confrontos: readonly ConfrontoDaCopa[],
  datas: readonly string[],
): PartidaDaCopa[] {
  const partidas: PartidaDaCopa[] = [];
  confrontos.forEach((confronto, indice) => {
    void indice;
    if (confronto.idaEVolta) {
      partidas.push({
        fase,
        jogo: 1,
        data: datas[0]!,
        mandanteId: confronto.mandanteId,
        visitanteId: confronto.visitanteId,
      });
      partidas.push({
        fase,
        jogo: 2,
        data: datas[1] ?? datas[0]!,
        mandanteId: confronto.visitanteId,
        visitanteId: confronto.mandanteId,
      });
    } else {
      partidas.push({
        fase,
        jogo: 1,
        data: datas[0]!,
        mandanteId: confronto.mandanteId,
        visitanteId: confronto.visitanteId,
      });
    }
  });
  return partidas;
}

/** Próxima quarta-feira estritamente depois da data (para agendar fases seguintes). */
export function quartaDepoisDe(data: string): string {
  const dia = diaDaSemana(data);
  const ateQuarta = (QUARTA_FEIRA - dia + 7) % 7;
  return adicionarDias(data, ateQuarta === 0 ? 7 : ateQuarta);
}
