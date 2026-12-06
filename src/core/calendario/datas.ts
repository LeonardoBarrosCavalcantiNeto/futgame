const FORMATO = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_POR_DIA = 24 * 60 * 60 * 1000;

function formatar(instante: number): string {
  return new Date(instante).toISOString().slice(0, 10);
}

/** Converte AAAA-MM-DD em instante UTC, recusando formatos errados e datas que não existem. */
function paraInstante(data: string): number {
  const partes = FORMATO.exec(data);
  if (!partes) throw new Error(`Data inválida: "${data}". Use o formato AAAA-MM-DD.`);
  const instante = Date.UTC(Number(partes[1]), Number(partes[2]) - 1, Number(partes[3]));
  if (Number.isNaN(instante) || formatar(instante) !== data) {
    throw new Error(`A data "${data}" não existe.`);
  }
  return instante;
}

export function montarData(ano: number, mes: number, dia: number): string {
  const data = `${String(ano).padStart(4, "0")}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
  paraInstante(data);
  return data;
}

export function adicionarDias(data: string, dias: number): string {
  if (!Number.isInteger(dias)) throw new Error("A quantidade de dias deve ser um inteiro.");
  return formatar(paraInstante(data) + dias * MS_POR_DIA);
}

/** Dias de `inicio` até `fim` (negativo se `fim` for anterior). */
export function diasEntre(inicio: string, fim: string): number {
  return Math.round((paraInstante(fim) - paraInstante(inicio)) / MS_POR_DIA);
}

/** Negativo se a < b, zero se iguais, positivo se a > b. */
export function compararDatas(a: string, b: string): number {
  return paraInstante(a) - paraInstante(b);
}

/** 0 = domingo, 1 = segunda ... 6 = sábado. */
export function diaDaSemana(data: string): number {
  return new Date(paraInstante(data)).getUTCDay();
}

/** Primeira data do mês (1 a 12) que cai no dia da semana pedido (0 = domingo ... 6 = sábado). */
export function primeiroDiaDaSemanaDoMes(
  ano: number,
  mes: number,
  diaDaSemanaDesejado: number,
): string {
  if (
    !Number.isInteger(diaDaSemanaDesejado) ||
    diaDaSemanaDesejado < 0 ||
    diaDaSemanaDesejado > 6
  ) {
    throw new Error("O dia da semana deve ser um inteiro de 0 (domingo) a 6 (sábado).");
  }
  const primeiro = montarData(ano, mes, 1);
  const diferenca = (diaDaSemanaDesejado - diaDaSemana(primeiro) + 7) % 7;
  return adicionarDias(primeiro, diferenca);
}
