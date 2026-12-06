// Idea propia NUMERO. Guion: Guiones/NUMERO - ….txt — escribe los momentos siguiendo GUIA-IDEAS-PROPIAS.md
// (cada «en» tiene que ser una palabra que diga la voz; si se repite, ["eso es", 2]).
import { Idea } from "../motor/idea";

export const IDEA: Idea = {
  titulo: "TITULO",
  subir: "TITULO",
  tags: "#animales #mascotas #shorts",
  animal: "pollito", // pollito, conejo, pez, gallina, perro
  cuantos: 6,
  recinto: "caja", // caja, jaula, acuario, gallinero, ninguno
  lugar: "casa", // casa (habitación) o jardin
  musica: "alegre", // alegre, tranquilo, curioso
  momentos: [
    // { en: "pero", animales: "rincon", donde: [-1, -1] },
    // { en: "así que", pon: "lampara-calor", donde: [0.4, -0.3] },
    // { en: ["eso es", 1], nombre: "la lámpara de calor" },
  ],
};
