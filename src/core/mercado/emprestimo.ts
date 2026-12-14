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

export function validarEmprestimo(
  meses: number,
  opcaoDeCompra: boolean,
  valorOpcao: number | null,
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
}
