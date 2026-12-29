import { TEMA } from "../tema";

/** Barrinha de energia (100 − fadiga): verde descansado, amarelo cansado, vermelho exausto. */
export function BarraEnergia({ fadiga }: { fadiga: number }) {
  const energia = Math.max(0, Math.min(100, 100 - fadiga));
  const cor =
    energia >= 70 ? TEMA.energiaAlta : energia >= 40 ? TEMA.energiaMedia : TEMA.energiaBaixa;
  return (
    <span
      title={`Energia ${energia}%`}
      style={{
        display: "inline-block",
        width: 52,
        height: 6,
        borderRadius: 3,
        background: TEMA.borda,
        overflow: "hidden",
        verticalAlign: "middle",
      }}
    >
      <span
        style={{
          display: "block",
          height: "100%",
          width: `${energia}%`,
          background: cor,
        }}
      />
    </span>
  );
}
