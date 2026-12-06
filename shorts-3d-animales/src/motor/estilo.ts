// Estilo «dibujo 3D» (como el canal bru3D): colores pastel planos, sombreado suave de 3 tonos y contorno negro fino.
// TODO lo que se dibuja en la plantilla (habitación, recintos, animales y objetos) usa estas piezas, así todo combina.
//
//   mat("#f7d774")                 material de dibujo (toon) de ese color
//   mat("#dcbc8a", true)           …con motas (cartón, saco, madera)
//   aristas(geo)                   contorno negro de las aristas (cajas, cilindros…)
//   casco(geo, 0.06)               contorno negro de lo redondo (esferas): una copia negra un poco más grande, del revés
//   pieza(padre, geo, color, …)    malla + contorno en un grupo, ya colocada
//   caja(padre, [an, al, fo], [x, y, z], color)
import * as THREE from "three";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";

export const W = 1080;
export const H = 1920;
export const FPS = 30;
export const LINEA = 2.6;
export const TINTA = 0x2a2a2e;

export const C = {
  pared: "#a9c6ae",
  zocalo: "#ece6d6",
  moldura: "#f6f2e6",
  sueloA: "#e7e2d4",
  sueloB: "#cfd8d3",
  madera: "#c9a47c",
  maderaOscura: "#a9825c",
  carton: "#dcbc8a",
  cartonDentro: "#cfab77",
  metal: "#7c8188",
  blanco: "#f4f3ee",
  rojo: "#d9655a",
  azul: "#8fb8d9",
  verde: "#94c08c",
  verdeOscuro: "#7fae7a",
  agua: "#9fd3e6",
  cesped: "#a8cf8e",
  pico: "#f0a043",
  rosa: "#f4a4a0",
};

export const gradiente = (() => {
  const d = new Uint8Array([196, 196, 196, 255, 228, 228, 228, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();

const textura = (dibujar: (x: CanvasRenderingContext2D, r: () => number) => void, w = 256, h = 256, rep: [number, number] = [3, 3]) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d")!;
  let s = 7;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  dibujar(x, r);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...rep);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

export const motas = textura((x, r) => {
  x.fillStyle = "#fff";
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) {
    x.fillStyle = `rgba(110,80,45,${0.06 + r() * 0.1})`;
    x.beginPath();
    x.arc(r() * 256, r() * 256, 0.8 + r() * 1.8, 0, Math.PI * 2);
    x.fill();
  }
});

export const rayas = textura(
  (x) => {
    x.fillStyle = "#fff";
    x.fillRect(0, 0, 256, 8);
    x.fillStyle = "rgba(60,90,70,0.10)";
    x.fillRect(0, 0, 128, 8);
  },
  256,
  8,
  [10, 1],
);

export const mat = (color: string, conMotas = false, extra: THREE.MeshToonMaterialParameters = {}) =>
  new THREE.MeshToonMaterial({ color, gradientMap: gradiente, map: conMotas ? motas : null, ...extra });

export const plano = (color: string, opacidad = 1) =>
  new THREE.MeshBasicMaterial({ color, transparent: opacidad < 1, opacity: opacidad, depthWrite: opacidad >= 1 });

export const negro = new THREE.MeshBasicMaterial({ color: TINTA });
export const blanco = new THREE.MeshBasicMaterial({ color: 0xffffff });

const lineMat = () => new LineMaterial({ color: TINTA, linewidth: LINEA, resolution: new THREE.Vector2(W, H) });

/** Contorno de las aristas marcadas (umbral en grados: 25 para cajas, 30-40 para cilindros, 1 para aros). */
export const aristas = (geo: THREE.BufferGeometry, umbral = 25) =>
  new LineSegments2(new LineSegmentsGeometry().fromEdgesGeometry(new THREE.EdgesGeometry(geo, umbral)), lineMat());

/** Contorno de lo redondo: copia negra del revés, «grueso» más grande (0.05-0.1). */
export const casco = (geo: THREE.BufferGeometry, grueso = 0.06) => {
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: TINTA, side: THREE.BackSide }));
  m.scale.setScalar(1 + grueso);
  return m;
};

type V3 = [number, number, number];

/**
 * Malla + su contorno en un grupo. «redondo» usa casco (esferas, cuerpos); si no, aristas.
 * Devuelve el grupo (para moverlo o escalarlo entero).
 */
export const pieza = (
  padre: THREE.Object3D,
  geo: THREE.BufferGeometry,
  color: string | THREE.Material,
  pos: V3 = [0, 0, 0],
  opciones: { rot?: V3; esc?: V3; redondo?: boolean; grueso?: number; umbral?: number; motas?: boolean } = {},
) => {
  const g = new THREE.Group();
  const m = typeof color === "string" ? mat(color, opciones.motas) : color;
  const malla = new THREE.Mesh(geo, m);
  g.add(malla);
  if (opciones.redondo) g.add(casco(geo, opciones.grueso ?? 0.06));
  else g.add(aristas(geo, opciones.umbral ?? 25));
  g.position.set(...pos);
  if (opciones.rot) g.rotation.set(...opciones.rot);
  if (opciones.esc) g.scale.set(...opciones.esc);
  padre.add(g);
  return g;
};

export const caja = (padre: THREE.Object3D, tam: V3, pos: V3, color: string, conMotas = false, rot: V3 = [0, 0, 0]) =>
  pieza(padre, new THREE.BoxGeometry(...tam), color, pos, { rot, motas: conMotas });

export const cilindro = (padre: THREE.Object3D, rArriba: number, rAbajo: number, alto: number, pos: V3, color: string, opciones: { rot?: V3; lados?: number; abierto?: boolean } = {}) =>
  pieza(padre, new THREE.CylinderGeometry(rArriba, rAbajo, alto, opciones.lados ?? 28, 1, opciones.abierto ?? false), color, pos, { rot: opciones.rot, umbral: 35 });

export const esfera = (padre: THREE.Object3D, r: number, pos: V3, color: string, esc?: V3, grueso = 0.06) =>
  pieza(padre, new THREE.SphereGeometry(r, 28, 20), color, pos, { esc, redondo: true, grueso });

/** Azar fijo (mismo resultado en cada fotograma): rnd(i, k) entre 0 y 1. */
export const rnd = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
