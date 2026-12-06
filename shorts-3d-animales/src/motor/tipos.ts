// Contratos entre el motor y las bibliotecas de animales, objetos y recintos.
// Unidades: 1 = unos 20 cm reales. El suelo del recinto está en y = 0 de cada pieza (el motor la coloca encima).
// Todo mira hacia +z (hacia la cámara cuando el animal está «de frente»).
import * as THREE from "three";

export type TipoAnimal = "pollito" | "conejo" | "pez" | "gallina" | "perro";

/** Lo que hace el animal en este fotograma (el motor lo calcula; el animal solo se mueve). */
export type EstadoAnimal = {
  t: number; // segundos
  i: number; // número del animal (para que no se muevan todos igual)
  andando: boolean; // se está desplazando
  accion?: "comer" | "dormir" | "temblar" | "beber" | "mojado" | "resbalar" | "contento";
  intensidad?: number; // 0..1 de la acción (para entrar y salir suave)
};

export type Animal = {
  g: THREE.Group; // origen = entre las patas, en el suelo
  radio: number; // hueco que ocupa en el suelo (para repartirlos sin que se pisen)
  alto: number; // altura total (para poner iconos encima)
  nada?: boolean; // los peces flotan: el motor les da altura dentro del agua
  animar: (e: EstadoAnimal) => void;
};

/** Objeto del recinto (lámpara, bebedero, casita…). Origen = centro de su base, en el suelo. */
export type Objeto = {
  g: THREE.Group;
  radio: number;
  alto: number;
  colgante?: boolean; // cuelga del techo (lámpara): el motor lo baja desde arriba al aparecer
  pared?: boolean; // va pegado a la pared del fondo del recinto (henil, termómetro)
  animar?: (t: number) => void; // movimiento propio opcional (burbujas, llama, luz)
};
