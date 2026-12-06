// Idea 2 — Conejos en una jaula. Guion: Guiones/2 - Conejos.txt
import { Idea } from "../motor/idea";

export const IDEA: Idea = {
  titulo: "Nunca dejes a tu conejo pisar la rejilla",
  subir: "Nunca dejes a tu conejo pisar la rejilla 🐰",
  tags: "#conejos #mascotas #animales #shorts",
  animal: "conejo",
  cuantos: 3,
  recinto: "jaula",
  musica: "tranquilo",
  momentos: [
    { en: "rejilla", camara: "cerca", donde: [0, 0.2] },
    { en: "almohadillas", problema: "dolor", donde: [0, 0.2] },
    { en: "cubres", pon: "alfombrilla", donde: [0, 0] },
    { en: ["eso es", 1], nombre: "la alfombrilla" },
    { en: "esquina", animales: "rincon", donde: [1, -1] },
    { en: "temblando", accion: "temblar", problema: "miedo", donde: [1, -1] },
    { en: "casita", pon: "casita", donde: [-0.65, -0.55] },
    { en: "atrapado", animales: "punto", donde: [-0.5, 0.1], accion: "nada" },
    { en: ["eso es", 2], nombre: "el escondite" },
    { en: "tira", pon: "paja", donde: [0.45, 0.45], tam: 0.45 },
    { en: "ensucia", animales: "punto", donde: [0.45, 0.45], problema: "sucio" },
    { en: "cuelgas", quita: "paja", pon: "henil", donde: [0.45, -1] },
    { en: "henil", animales: "fila", donde: [0.45, -0.45], accion: "comer" },
    { en: ["eso es", 3], nombre: "el henil" },
    { en: "dientes", accion: "nada", animales: "sueltos" },
    { en: "crecer", marca: "12 cm al año" },
    { en: "manzano", pon: "mordedor", donde: [0.2, 0.55] },
    { en: "roer", uno: { donde: [0.1, 0.35], accion: "comer" } },
    { en: ["eso es", 4], nombre: "el mordedor" },
    { en: "ahora", uno: { vuelve: true }, accion: "contento" },
  ],
};
