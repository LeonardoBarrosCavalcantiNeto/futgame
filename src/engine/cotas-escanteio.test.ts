import { describe, expect, it } from "vitest";
import { cotasDoEscanteio } from "./tatica";

describe("cotasDoEscanteio", () => {
  it("ofensiva sobe mais gente de quem cobra; defensiva sobe mais de quem defende", () => {
    const cobraOfensiva = cotasDoEscanteio("cobra", "ofensiva");
    const cobraDefensiva = cotasDoEscanteio("cobra", "defensiva");
    expect(cobraOfensiva.meio + cobraOfensiva.defesa).toBeGreaterThan(
      cobraDefensiva.meio + cobraDefensiva.defesa,
    );
    expect(cobraOfensiva.ataque).toBe(99);

    const defendeDefensiva = cotasDoEscanteio("defende", "defensiva");
    const defendeOfensiva = cotasDoEscanteio("defende", "ofensiva");
    expect(defendeDefensiva.meio).toBeGreaterThan(defendeOfensiva.meio);
    expect(defendeDefensiva.ataque).toBe(0);
  });

  it("equilibrada mantém o comportamento atual", () => {
    expect(cotasDoEscanteio("cobra", "equilibrada")).toEqual({ ataque: 99, meio: 1, defesa: 1 });
    expect(cotasDoEscanteio("defende", "equilibrada")).toEqual({ ataque: 0, meio: 1, defesa: 99 });
  });
});
