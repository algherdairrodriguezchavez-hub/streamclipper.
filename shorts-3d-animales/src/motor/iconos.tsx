// Iconos de PROBLEMA que salen encima de los animales: frío, calor, agua, alerta, sueño, olor…
// Dibujados con SVG (se ven igual en Mac y en Windows; nada de emojis).
import React from "react";
import { Easing, interpolate } from "remotion";
import { Problema } from "./idea";
import { FUENTE } from "./fuentes";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const TINTA = "#222";

const Copo: React.FC<{ c: string; w: number }> = ({ c, w }) => (
  <g stroke={c} strokeWidth={w} strokeLinecap="round">
    {[0, 60, 120].map((a) => (
      <g key={a} transform={`rotate(${a})`}>
        <line x1={0} y1={-34} x2={0} y2={34} />
        <line x1={0} y1={-22} x2={-10} y2={-32} />
        <line x1={0} y1={-22} x2={10} y2={-32} />
        <line x1={0} y1={22} x2={-10} y2={32} />
        <line x1={0} y1={22} x2={10} y2={32} />
      </g>
    ))}
  </g>
);


const Texto: React.FC<{ txt: string; color: string; tam?: number }> = ({ txt, color, tam = 84 }) => (
  <text x={0} y={tam * 0.35} textAnchor="middle" fontFamily={FUENTE} fontWeight={800} fontSize={tam} fill={color} stroke={TINTA} strokeWidth={10} paintOrder="stroke">
    {txt}
  </text>
);

const Gota: React.FC<{ color: string }> = ({ color }) => <path d="M0,-34 C14,-14 22,0 22,12 A22,22 0 0 1 -22,12 C-22,0 -14,-14 0,-34Z" fill={color} stroke={TINTA} strokeWidth={6} />;

const Ondas: React.FC<{ color: string; t: number }> = ({ color, t }) => (
  <g fill="none" strokeLinecap="round">
    {[-26, 0, 26].map((x, i) => {
      const d = `M${x},30 C${x - 12},15 ${x + 12},0 ${x},-15 C${x - 12},-30 ${x + 12},-40 ${x},-50`;
      return (
        <g key={i} transform={`translate(0,${-((t * 30 + i * 10) % 12)})`}>
          <path d={d} stroke={TINTA} strokeWidth={14} />
          <path d={d} stroke={color} strokeWidth={8} />
        </g>
      );
    })}
  </g>
);

const Corazon: React.FC<{ color: string }> = ({ color }) => <path d="M0,30 C-40,0 -34,-34 -12,-34 C-4,-34 0,-26 0,-22 C0,-26 4,-34 12,-34 C34,-34 40,0 0,30Z" fill={color} stroke={TINTA} strokeWidth={6} />;

/** Un icono que aparece con rebote, flota y se va. Varios iguales en grupo para que se lea mejor. */
export const Icono: React.FC<{ tipo: Problema; t: number; desde: number; hasta: number; x: number; y: number }> = ({ tipo, t, desde, hasta, x, y }) => {
  if (t < desde - 0.05 || t > hasta) return null;
  const op = interpolate(t, [hasta - 0.3, hasta], [1, 0], clamp);
  const piezas = [-1, 0, 1];
  return (
    <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
      {piezas.map((k, i) => {
        const ti = t - desde - i * 0.12;
        if (ti < 0) return null;
        const s = interpolate(ti, [0, 0.25], [0.2, 1], { ...clamp, easing: Easing.out(Easing.back(2.2)) });
        const px = x + k * 95;
        const py = y - (k === 0 ? 40 : 0) - Math.sin(ti * 3 + i) * 10;
        let dibujo: React.ReactNode;
        switch (tipo) {
          case "frio":
            dibujo = (
              <>
                <Copo c={TINTA} w={16} />
                <Copo c="#8fd0ff" w={9} />
              </>
            );
            break;
          case "calor":
            dibujo = <Ondas color="#ff7a45" t={ti} />;
            break;
          case "agua":
          case "sucio":
            dibujo = <Gota color={tipo === "agua" ? "#59b7ec" : "#9c8a5a"} />;
            break;
          case "olor":
            dibujo = <Ondas color="#9ccf6a" t={ti} />;
            break;
          case "sueno":
            dibujo = <Texto txt={k === 0 ? "Z" : "z"} color="#c9d6ff" tam={k === 0 ? 92 : 64} />;
            break;
          case "corazon":
            dibujo = <Corazon color="#ff7d8a" />;
            break;
          case "hambre":
            dibujo = k === 0 ? <Texto txt="?" color="#ffc531" /> : null;
            break;
          case "ruido":
            dibujo = <Texto txt={k === 0 ? "♪" : "!"} color="#ffffff" tam={70} />;
            break;
          case "resbala":
            dibujo = k === 0 ? <Texto txt="¡ups!" color="#ff5a4a" tam={70} /> : null;
            break;
          case "dolor":
          case "miedo":
          case "alerta":
          default:
            dibujo = k === 0 ? <Texto txt="!" color="#ff4a3d" tam={120} /> : null;
        }
        if (!dibujo) return null;
        return (
          <g key={i} transform={`translate(${px},${py}) scale(${s})`} opacity={op}>
            {dibujo}
          </g>
        );
      })}
    </svg>
  );
};
