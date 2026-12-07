import { describe, expect, it } from "vitest";
import { sementeDaPartida } from "./semente-da-partida";

describe("sementeDaPartida", () => {
  it("é sempre a mesma para a mesma partida", () => {
    expect(sementeDaPartida(42)).toBe(sementeDaPartida(42));
  });

  it("dá seeds diferentes às partidas 1 a 5000, todas entre 0 e 2^32 - 1", () => {
    const seeds = new Set<number>();
    for (let id = 1; id <= 5000; id++) {
      const seed = sementeDaPartida(id);
      expect(seed).toBeGreaterThanOrEqual(0);
      expect(seed).toBeLessThan(2 ** 32);
      seeds.add(seed);
    }
    expect(seeds.size).toBe(5000);
  });
});
