// Un short por idea (id «short-N»). La duración sale de la voz del usuario (public/voces/N/voz.tiempos.json).
import React from "react";
import { CalculateMetadataFunction, Composition, staticFile } from "remotion";
import { IDEAS } from "./ideas/lista";
import { ShortAnimales } from "./motor/Short";
import { duracionDe, Tiempos } from "./motor/voz";
import { Taller, PropsTaller } from "./motor/Taller";
import { ShortMisterio } from "./misterio/Misterio";
import { MISTERIO } from "./ideas/6";
import { ShortRefrigeradora } from "./construccion/Refrigeradora";
import { REFRI } from "./ideas/7";
import { ShortPiramide } from "./construccion/Piramide";
import { PIRAMIDE } from "./ideas/8";
import { ShortWow, COLA_CANAL } from "./espacio/SenalWow";
import { WOW } from "./ideas/9";
import { ShortGeminidas } from "./espacio/Geminidas";
import { GEMINIDAS } from "./ideas/10";
import { FPS } from "./motor/estilo";

type Props = { n: number; tiempos?: Tiempos; sinVoz?: boolean };

const metadatos: CalculateMetadataFunction<Props> = async ({ props }) => {
  const r = await fetch(staticFile(`voces/${props.n}/voz.tiempos.json`));
  if (!r.ok) throw new Error(`Falta la voz del short ${props.n}. Deja tu audio en «Pon aquí tu voz» y pide a Claude que lo prepare.`);
  const tiempos = (await r.json()) as Tiempos;
  const extra = props.n === 9 || props.n === 10 ? Math.round(COLA_CANAL * FPS) : 0; // la nota del canal al final
  return { durationInFrames: duracionDe(tiempos) + extra, props: { ...props, tiempos } };
};

const Short: React.FC<Props> = ({ n, tiempos, sinVoz }) => {
  // la idea 6 es de misterio (pirámides): la monta el motor de misterio con el mismo estilo
  if (n === 6) return tiempos ? <ShortMisterio idea={MISTERIO} tiempos={tiempos} sinVoz={sinVoz} voz={`voces/${n}/voz.mp3`} /> : null;
  // la idea 7 es de construcción (refrigeradora): la monta el motor de construcción con el mismo estilo
  if (n === 7) return tiempos ? <ShortRefrigeradora idea={REFRI} tiempos={tiempos} sinVoz={sinVoz} voz={`voces/${n}/voz.mp3`} /> : null;
  // la idea 8 es de construcción (pirámide de Keops)
  if (n === 8) return tiempos ? <ShortPiramide idea={PIRAMIDE} tiempos={tiempos} sinVoz={sinVoz} voz={`voces/${n}/voz.mp3`} /> : null;
  // la idea 9 es del espacio (la señal Wow!)
  if (n === 9) return tiempos ? <ShortWow idea={WOW} tiempos={tiempos} sinVoz={sinVoz} voz={`voces/${n}/voz.mp3`} /> : null;
  // la idea 10 es del espacio (las Gemínidas)
  if (n === 10) return tiempos ? <ShortGeminidas idea={GEMINIDAS} tiempos={tiempos} sinVoz={sinVoz} voz={`voces/${n}/voz.mp3`} /> : null;
  const def = IDEAS.find((i) => i.n === n);
  if (!def || !tiempos) return null;
  return <ShortAnimales idea={def.idea} tiempos={tiempos} sinVoz={sinVoz} voz={`voces/${n}/voz.mp3`} />;
};

export const Root: React.FC = () => (
  <>
    {[...IDEAS.map(({ n }) => n), 6, 7, 8, 9, 10].map((n) => (
      <Composition key={n} id={`short-${n}`} component={Short} durationInFrames={600} fps={30} width={1080} height={1920} defaultProps={{ n, sinVoz: false } as Props} calculateMetadata={metadatos} />
    ))}
    <Composition id="taller" component={Taller} durationInFrames={300} fps={30} width={1080} height={1920} defaultProps={{ tipo: "animal", nombre: "pollito" } as PropsTaller} />
  </>
);
