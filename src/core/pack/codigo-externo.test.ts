import { describe, expect, it } from "vitest";
import {
  ehCodigoClubeValido,
  ehCodigoEstadioValido,
  ehCodigoJogadorValido,
  ehCodigoPackValido,
  ehSlugValido,
  montarCodigoClube,
  montarCodigoEstadio,
  montarCodigoJogador,
  montarCodigoPack,
  normalizarSlug,
} from "./codigo-externo";

describe("normalizarSlug", () => {
  it("converte texto livre para a forma canônica", () => {
    expect(normalizarSlug("São Paulo FC!")).toBe("sao-paulo-fc");
    expect(normalizarSlug("  BRASIL  ")).toBe("brasil");
    expect(normalizarSlug("Grêmio Foot-Ball")).toBe("gremio-foot-ball");
    expect(normalizarSlug("Atlético   Mineiro")).toBe("atletico-mineiro");
    expect(normalizarSlug("Vasco!!")).toBe("vasco");
  });

  it("colapsa hífens e remove os das bordas", () => {
    expect(normalizarSlug("a -- b")).toBe("a-b");
    expect(normalizarSlug("--flamengo--")).toBe("flamengo");
  });
});

describe("códigos externos válidos", () => {
  it("aceita códigos no formato do contrato", () => {
    expect(ehCodigoClubeValido("club:brasil:flamengo")).toBe(true);
    expect(ehCodigoClubeValido("club:brasil:sao-paulo-fc")).toBe(true);
    expect(ehCodigoJogadorValido("player:carlos-almeida-2004")).toBe(true);
    expect(ehCodigoJogadorValido("player:gerado-000123")).toBe(true);
    expect(ehCodigoPackValido("pack:brasil:padrao")).toBe(true);
    expect(ehCodigoEstadioValido("stadium:brasil:maracana")).toBe(true);
    expect(ehSlugValido("sao-paulo-fc")).toBe(true);
  });

  it("rejeita códigos fora do formato (nome cru, maiúsculas, espaço, acento)", () => {
    expect(ehCodigoClubeValido("Flamengo")).toBe(false);
    expect(ehCodigoClubeValido("club:BRASIL:flamengo")).toBe(false);
    expect(ehCodigoClubeValido("club:brasil:São Paulo")).toBe(false);
    expect(ehCodigoClubeValido("club:brasil:")).toBe(false);
    expect(ehCodigoJogadorValido("club:brasil:flamengo")).toBe(false);
    expect(ehCodigoJogadorValido("player:")).toBe(false);
    // Identidade própria: código de jogador não carrega clube nem país.
    expect(ehCodigoJogadorValido("player:brasil:fulano")).toBe(false);
    expect(ehCodigoPackValido("pack:brasil")).toBe(false);
    expect(ehCodigoEstadioValido("brasil:maracana")).toBe(false);
    expect(ehSlugValido("São")).toBe(false);
  });
});

describe("montagem de códigos", () => {
  it("monta códigos a partir do país e do nome", () => {
    expect(montarCodigoClube("Brasil", "São Paulo FC")).toBe("club:brasil:sao-paulo-fc");
    expect(montarCodigoJogador("Carlos Almeida 2004")).toBe("player:carlos-almeida-2004");
    expect(montarCodigoPack("Brasil", "Padrão")).toBe("pack:brasil:padrao");
    expect(montarCodigoEstadio("Brasil", "Arena Maracanã!")).toBe("stadium:brasil:arena-maracana");
  });

  it("códigos montados passam nas próprias validações", () => {
    expect(ehCodigoClubeValido(montarCodigoClube("Brasil", "Grêmio"))).toBe(true);
    expect(ehCodigoJogadorValido(montarCodigoJogador("Gerado 000001"))).toBe(true);
    expect(ehCodigoPackValido(montarCodigoPack("Brasil", "Padrão"))).toBe(true);
  });
});
