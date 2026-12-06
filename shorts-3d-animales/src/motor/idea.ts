// Cómo se escribe una IDEA (un short). Cada idea es una lista de MOMENTOS atados a palabras de la voz:
// cuando la voz dice esa palabra, pasa lo que pone el momento (los animales se mueven, aparece un objeto,
// sale un rótulo…). La cámara se mueve sola según lo que pase.
//
// Mira src/ideas/1.ts (pollitos) como ejemplo completo.
import { TipoAnimal, EstadoAnimal } from "./tipos";

/** Sitio dentro del recinto: [x, z] de -1 a 1. [-1,-1] = rincón del fondo a la izquierda; [0,0] = centro; [1,1] = delante a la derecha. */
export type Donde = [number, number];

export type Forma =
  | "sueltos" // repartidos por todo el recinto
  | "rincon" // apretados en un rincón (usa «donde»; si no, el del fondo a la izquierda)
  | "monton" // amontonados unos encima de otros (pánico, frío): usa «donde»
  | "punto" // juntos alrededor de un sitio (comedero, casita…): usa «donde»
  | "aro" // en círculo alrededor de un sitio (bajo la lámpara a la temperatura justa): usa «donde»
  | "paredes" // pegados a las paredes, huyendo del centro
  | "fila"; // en fila (comedero largo, palo para dormir): usa «donde» como centro

export type Problema =
  | "frio" | "calor" | "agua" | "alerta" | "sueno" | "olor" | "resbala" | "hambre" | "miedo" | "ruido" | "dolor" | "sucio" | "corazon";

export type Momento = {
  /** Palabra (o frase corta) de la voz en la que pasa. Si se repite en la voz, di cuál: ["eso es", 2]. */
  en: string | [string, number];
  /** Los animales se colocan así (andando hasta allí). */
  animales?: Forma;
  /** Con «animales»: suben a esta altura (por ejemplo 1.5 para dormir en el palo del aseladero). */
  alto?: number;
  /** Lo que hacen todos desde ahora (hasta otro momento que lo cambie; «nada» lo quita). */
  accion?: EstadoAnimal["accion"] | "nada";
  /** Solo el animal protagonista (el nº 0): va a «donde» y hace «accion». «vuelve» lo devuelve con los demás. */
  uno?: { donde?: Donde; accion?: EstadoAnimal["accion"] | "nada"; vuelve?: boolean };
  /** Aparece un objeto de la biblioteca (ver «objetos» en la herramienta). */
  pon?: string;
  /** Sitio del objeto, del problema o de la forma. */
  donde?: Donde;
  /** Tamaño del objeto (1 = normal). */
  tam?: number;
  /** Quita un objeto que se puso antes (por su nombre). */
  quita?: string;
  /** Icono de problema encima de «donde» durante unos segundos. */
  problema?: Problema;
  /** Rótulo grande «eso es…»: «la lámpara de calor». El artículo sale pequeño encima. */
  nombre?: string;
  /** Rótulo corto (cifras, «día 1», «35 °C»). */
  marca?: string;
  /** Se hace de noche (true) o vuelve el día (false). */
  noche?: boolean;
  /** Aparece en transparente un animal grande (la madre que los calentaba…) en «donde». */
  recuerdo?: TipoAnimal;
  /** Fuerza el plano: general (todo el recinto), medio, cerca. Si no, la cámara decide sola. */
  camara?: "general" | "medio" | "cerca";
};

export type Idea = {
  titulo: string; // título del short (va al .txt para subirlo)
  subir?: string; // frase para la descripción
  tags?: string;
  animal: TipoAnimal;
  cuantos: number; // cuántos animales (1-12)
  recinto: "caja" | "jaula" | "acuario" | "gallinero" | "ninguno";
  lugar?: "casa" | "jardin"; // dónde está el recinto (por defecto: casa; el gallinero, jardín)
  musica?: "alegre" | "tranquilo" | "curioso";
  momentos: Momento[];
};
