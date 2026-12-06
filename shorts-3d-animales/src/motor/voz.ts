// La voz manda: cada momento de la idea pasa AL DECIR una palabra. voz.tiempos.json lo escribe
// la herramienta (`animales voz N`): cada palabra del guion con su segundo de inicio y fin.
import { FPS } from "./estilo";

export type Palabra = { p: string; ini: number; fin: number };
export type Tiempos = { duracion: number; palabras: Palabra[] };

const normal = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9ñ ]/g, "")
    .trim();

/** Segundo en que la voz dice «texto» (la vez nº «vez»). Vale una palabra o varias seguidas. */
export const momentoEn = (tiempos: Tiempos, en: string | [string, number]): number => {
  const [texto, vez] = Array.isArray(en) ? en : [en, 1];
  const limpias = tiempos.palabras.map((w) => normal(w.p));
  const buscadas = normal(texto).split(/\s+/).filter(Boolean);
  let n = 0;
  for (let i = 0; i + buscadas.length <= limpias.length; i++) {
    if (buscadas.every((b, k) => limpias[i + k] === b)) {
      n++;
      if (n === vez) return tiempos.palabras[i].ini;
    }
  }
  throw new Error(`La voz no dice «${texto}»${vez > 1 ? ` (${vez}.ª vez)` : ""}. Usa una palabra que esté en el guion.`);
};

/** Fotogramas totales: lo que dura la voz + un poco de cola. */
export const duracionDe = (t: Tiempos) => Math.ceil((t.duracion + 0.9) * FPS);
