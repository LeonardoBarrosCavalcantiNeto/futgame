import { describe, expect, it } from "vitest";
import { Aleatorio } from "./aleatorio";
import { embaralhar } from "./embaralhar";

const lista = Array.from({ length: 20 }, (_, i) => i + 1);

describe("embaralhar", () => {
  it("mantém os mesmos elementos e não altera a lista original", () => {
    const original = [...lista];
    const resultado = embaralhar(lista, new Aleatorio(1));
    expect([...resultado].sort((a, b) => a - b)).toEqual(lista);
    expect(lista).toEqual(original);
  });

  it("muda a ordem", () => {
    expect(embaralhar(lista, new Aleatorio(1))).not.toEqual(lista);
  });

  it("é reproduzível com a mesma seed e muda com outra", () => {
    expect(embaralhar(lista, new Aleatorio(5))).toEqual(embaralhar(lista, new Aleatorio(5)));
    expect(embaralhar(lista, new Aleatorio(5))).not.toEqual(embaralhar(lista, new Aleatorio(6)));
  });

  it("aceita lista vazia e de um elemento", () => {
    expect(embaralhar([], new Aleatorio(1))).toEqual([]);
    expect(embaralhar([7], new Aleatorio(1))).toEqual([7]);
  });
});
