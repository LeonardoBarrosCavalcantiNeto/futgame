import type { Aleatorio } from "./aleatorio";

/** Embaralha uma cópia da lista (Fisher-Yates), de forma reproduzível pela seed. */
export function embaralhar<T>(lista: readonly T[], aleatorio: Aleatorio): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = aleatorio.inteiro(0, i);
    [copia[i], copia[j]] = [copia[j] as T, copia[i] as T];
  }
  return copia;
}
