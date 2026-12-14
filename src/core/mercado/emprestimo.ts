import { adicionarDias } from "../calendario/datas";

/** Durações permitidas de empréstimo (meses). */
export const DURACOES_DE_EMPRESTIMO = [6, 12, 24] as const;
export type DuracaoEmprestimo = (typeof DURACOES_DE_EMPRESTIMO)[number];

export type StatusEmprestimo = "ATIVO" | "EXECUTADO" | "DEVOLVIDO" | "EXPIRADO";

export interface Emprestimo {
  id: number;
  jogadorId: number;
  clubeOrigemId: number;
  clubeDestinoId: number;
  dataInicio: string;
  dataFim: string;
  meses: DuracaoEmprestimo;
  /** Tem opção de compra no fim? */
  opcaoDeCompra: boolean;
  /** Valor acertado da opção (null = sem opção). */
  valorOpcao: number | null;
  status: StatusEmprestimo;
}

/** Data de fim a partir da duração em meses (aproximação: 30 dias por mês). */
export function dataFimDoEmprestimo(dataInicio: string, meses: DuracaoEmprestimo): string {
  return adicionarDias(dataInicio, meses * 30);
}

/** Contrato original precisa passar do fim do empréstimo por pelo menos este tanto. */
export const SOBRA_MINIMA_DE_CONTRATO_MESES = 2;

/**
 * Valida um empréstimo: duração permitida, opção coerente e contrato de origem
 * com pelo menos 2 meses além do fim do empréstimo (ninguém empresta quem está
 * acabando o contrato — voltaria sem vínculo).
 */
export function validarEmprestimo(
  meses: number,
  opcaoDeCompra: boolean,
  valorOpcao: number | null,
  dataInicio: string,
  dataFimContratoOrigem: string,
): void {
  if (!DURACOES_DE_EMPRESTIMO.includes(meses as DuracaoEmprestimo)) {
    throw new Error(`Duração de empréstimo inválida: ${meses} meses (use 6, 12 ou 24).`);
  }
  if (opcaoDeCompra && (valorOpcao === null || valorOpcao < 0)) {
    throw new Error("Empréstimo com opção de compra exige um valor (>= 0).");
  }
  if (!opcaoDeCompra && valorOpcao !== null) {
    throw new Error("Valor de opção só vale com opção de compra marcada.");
  }
  const fimEmprestimo = dataFimDoEmprestimo(dataInicio, meses as DuracaoEmprestimo);
  const sobraMinima = adicionarDias(fimEmprestimo, SOBRA_MINIMA_DE_CONTRATO_MESES * 30);
  if (dataFimContratoOrigem < sobraMinima) {
    throw new Error(
      `Contrato acaba em ${dataFimContratoOrigem}: empréstimo de ${meses} meses exige contrato até ${sobraMinima} (pelo menos ${SOBRA_MINIMA_DE_CONTRATO_MESES} meses além do fim).`,
    );
  }
}
