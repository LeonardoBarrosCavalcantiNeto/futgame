import { useEffect, useRef } from "react";
import { desenharBola } from "./desenhar-bola";
import { desenharCampo } from "./desenhar-campo";
import { dimensaoDoCanvas } from "./dimensao-canvas";
import { desenharJogadores, type JogadorNoCampo } from "./desenhar-jogadores";
import { avancarRelogio, RELOGIO_INICIAL, type ParadaDoRelogio } from "./relogio";
import type { Cena } from "../../engine/cena";

export interface EstiloJogador {
  numero: number;
  corPrimaria: string;
  corSecundaria: string;
}

interface PartidaCampoProps {
  reprodutor: Pick<Cena, "duracaoMs" | "quadroEm">;
  /** Número e cores de cada jogador, pelo id. */
  estilos: ReadonlyMap<number, EstiloJogador>;
  velocidade?: number;
  pausado?: boolean;
  /** Instante e duração (ms de partida) do intervalo, em que o relógio para. */
  intervalo?: ParadaDoRelogio | null;
  /** Chamado a cada quadro com o tempo da partida (ms no 1x) e se o intervalo está em andamento. */
  onTempo?: (tempoMs: number, emIntervalo: boolean) => void;
  /** Tempo (ms) em que começar a reproduzir (0 para uma partida nova). */
  tempoInicialMs?: number;
  /** Marca o intervalo como já feito (ao retomar depois do menu do intervalo). */
  intervaloJaFeito?: boolean;
}

export function PartidaCampo({
  reprodutor,
  estilos,
  velocidade = 1,
  pausado = false,
  intervalo = null,
  onTempo,
  tempoInicialMs = 0,
  intervaloJaFeito = false,
}: PartidaCampoProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const velocidadeRef = useRef(velocidade);
  const pausadoRef = useRef(pausado);
  const intervaloRef = useRef(intervalo);
  const onTempoRef = useRef(onTempo);

  useEffect(() => {
    velocidadeRef.current = velocidade;
    pausadoRef.current = pausado;
    intervaloRef.current = intervalo;
    onTempoRef.current = onTempo;
  });

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let largura = 0;

    const ajustarTamanho = () => {
      const dimensao = dimensaoDoCanvas(container.clientWidth, container.clientHeight);
      largura = dimensao.largura;
      if (largura === 0) return;

      const altura = dimensao.altura;
      const densidade = window.devicePixelRatio || 1;
      canvas.width = Math.round(largura * densidade);
      canvas.height = Math.round(altura * densidade);
      canvas.style.width = `${largura}px`;
      canvas.style.height = `${altura}px`;
      ctx.setTransform(densidade, 0, 0, densidade, 0, 0);
    };

    let ultimo = performance.now();
    let relogio = {
      ...RELOGIO_INICIAL,
      tempoMs: Math.min(Math.max(tempoInicialMs, 0), reprodutor.duracaoMs),
      intervaloFeito: intervaloJaFeito,
    };
    let quadroId = 0;

    const desenharQuadro = (agora: number) => {
      relogio = avancarRelogio(
        relogio,
        agora - ultimo,
        velocidadeRef.current,
        pausadoRef.current,
        reprodutor.duracaoMs,
        intervaloRef.current,
      );
      ultimo = agora;
      onTempoRef.current?.(relogio.tempoMs, relogio.esperaMs > 0);

      if (largura > 0) {
        const quadro = reprodutor.quadroEm(relogio.tempoMs);

        const jogadores: JogadorNoCampo[] = [];
        for (const jogador of quadro.jogadores) {
          const estilo = estilos.get(jogador.id);
          if (estilo) {
            jogadores.push({ id: jogador.id, x: jogador.x, y: jogador.y, ...estilo });
          }
        }

        desenharCampo(ctx, largura);
        desenharJogadores(ctx, largura, jogadores);
        desenharBola(ctx, largura, quadro.bola);
      }
      quadroId = requestAnimationFrame(desenharQuadro);
    };

    ajustarTamanho();
    const observador = new ResizeObserver(ajustarTamanho);
    observador.observe(container);
    quadroId = requestAnimationFrame(desenharQuadro);

    return () => {
      cancelAnimationFrame(quadroId);
      observador.disconnect();
    };
  }, [reprodutor, estilos, tempoInicialMs, intervaloJaFeito]);

  return (
    <div
      ref={containerRef}
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <canvas ref={canvasRef} style={{ display: "block" }} />
    </div>
  );
}
