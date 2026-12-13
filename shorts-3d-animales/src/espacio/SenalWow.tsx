// MOTOR DEL ESPACIO — «La señal Wow!»: el mismo estilo «dibujo 3D» de la plantilla y del misterio de las
// pirámides (colores pastel, contorno negro, subtítulos palabra a palabra, rótulos amarillos centrados arriba),
// en un campo de Ohio de noche con el radiotelescopio Big Ear, la sala donde Jerry Ehman leyó la hoja impresa
// y el cielo con Sagitario. Cada momento pasa cuando la voz dice una palabra.
import React, { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, Audio, Easing, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { FPS, H, W, aristas, casco, caja, cilindro, esfera, mat, pieza, rnd } from "../motor/estilo";
import { Tiempos, momentoEn } from "../motor/voz";
import { Icono } from "../motor/iconos";
import { Problema } from "../motor/idea";
import { cargarFuente, FUENTE } from "../motor/fuentes";
import { Marca, Nombre, Subtitulo, Toma, alien } from "../misterio/Misterio";
import { crearHumano } from "../construccion/humano";

type V3 = [number, number, number];
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const suave = Easing.inOut(Easing.cubic);

export type PiezaWow =
  | "onda" | "grafica" | "circulo" | "wow" | "atomo" | "planeta" | "barrido" | "sagitario"
  | "avion" | "satelite" | "cometa" | "respuesta" | "nube" | "destello" | "golf" | "alien";
export type PlanoWow =
  | "general" | "ondas" | "telescopio" | "granja" | "reflector" | "bocinas" | "sala" | "hoja" | "grafica"
  | "atomo" | "planeta" | "haz" | "sagitario" | "cielo" | "nube" | "golf" | "final" | "alien";

export type MomentoWow = {
  en: string | [string, number];
  pon?: PiezaWow;
  quita?: PiezaWow | PiezaWow[];
  nombre?: string;
  marca?: string;
  problema?: Problema;
  donde?: V3;
  letra?: number; // ilumina la letra N de «6EQUJ5» en la hoja
  tacha?: "avion" | "satelite" | "cometa"; // una X roja encima: «no fue eso»
  camara?: PlanoWow;
};

export type IdeaWow = {
  titulo: string;
  subir?: string;
  tags?: string;
  musica?: "alegre" | "tranquilo" | "curioso";
  canal?: { nombre: string; usuario: string }; // la nota del final
  momentos: MomentoWow[];
};

type Hecho = MomentoWow & { t: number; k: number };

// ---------------------------------------------------------------- sitios
const SAG: V3 = [-10, 45, -110]; // Sagitario (de donde vino la señal)
const BOCINAS: V3 = [0, 3, -12]; // las antenas que recogen la señal
const ATOMO: V3 = [0, 24, -14];
const PLANETA: V3 = [70, 45, -170];
const CIELO: V3 = [0, 30, -55];
const SX = 1000; // la sala de Ehman está lejos (otro «decorado»: se pasa a ella con un corte)
const ALIEN: V3 = [-3, 0, 7];

const PLANOS: Record<PlanoWow, Toma> = {
  general: { mira: [0, 12, 0], dist: 165, elev: 11, az: 90 },
  ondas: { mira: [-5, 22, -50], dist: 78, elev: 6, az: 22 },
  telescopio: { mira: [0, 2, 0], dist: 150, elev: 26, az: 90 },
  granja: { mira: [-40, 6, 20], dist: 62, elev: 9, az: -18 },
  reflector: { mira: [0, 7, 24], dist: 34, elev: 10, az: 158 },
  bocinas: { mira: [0, 3, -12], dist: 15, elev: 14, az: 30 },
  sala: { mira: [SX + 0.3, 1.35, 0], dist: 7.2, elev: 10, az: 18 },
  hoja: { mira: [SX - 0.2, 1.2, 0.1], dist: 3.9, elev: 35, az: 0 },
  grafica: { mira: [SX + 3, 2.7, -3.9], dist: 7.4, elev: 3, az: -6 },
  atomo: { mira: ATOMO, dist: 15, elev: 6, az: 15 },
  planeta: { mira: [PLANETA[0], PLANETA[1] + 2, PLANETA[2]], dist: 28, elev: 8, az: -12 },
  haz: { mira: [0, 25, -26], dist: 82, elev: 6, az: 72 },
  sagitario: { mira: [SAG[0], SAG[1], SAG[2]], dist: 66, elev: 0, az: 8 },
  cielo: { mira: CIELO, dist: 34, elev: 3, az: 8 },
  nube: { mira: SAG, dist: 44, elev: 2, az: -10 },
  golf: { mira: [2, 2, 4], dist: 36, elev: 22, az: 30 },
  final: { mira: [-5, 22, -60], dist: 100, elev: 7, az: 70 },
  alien: { mira: [ALIEN[0], 1.6, ALIEN[2]], dist: 9, elev: 9, az: 15 },
};

// ---------------------------------------------------------------- cámara (con cortes entre decorados)
export type Paso = { t: number; toma: Toma; corte: boolean };
export const enSala = (toma: Toma) => toma.mira[0] > SX / 2;

export const posCam = (lista: Paso[], t: number) => {
  let k = 0;
  while (k + 1 < lista.length && lista[k + 1].t <= t) k++;
  const b = lista[k];
  const a = b.corte ? b : lista[Math.max(0, k - 1)];
  const p = k === 0 || b.corte ? 1 : suave(Math.min(1, (t - b.t) / 1.1));
  const mez = (x: number, y: number) => x + (y - x) * p;
  const mira: V3 = [mez(a.toma.mira[0], b.toma.mira[0]), mez(a.toma.mira[1], b.toma.mira[1]), mez(a.toma.mira[2], b.toma.mira[2])];
  const deriva = Math.min((t - b.t) * 0.025, 0.1);
  const dist = mez(a.toma.dist, b.toma.dist) * (1 - deriva);
  const el = (mez(a.toma.elev, b.toma.elev) * Math.PI) / 180;
  const az = (mez(a.toma.az, b.toma.az) * Math.PI) / 180;
  const pos = new THREE.Vector3(mira[0] + Math.sin(az) * Math.cos(el) * dist, mira[1] + Math.sin(el) * dist, mira[2] + Math.cos(az) * Math.cos(el) * dist);
  return { pos, mira: new THREE.Vector3(...mira), sala: enSala(b.toma) };
};

export const camaraDe = (c: { pos: THREE.Vector3; mira: THREE.Vector3 }) => {
  const cam = new THREE.PerspectiveCamera(38, W / H, 0.1, 500);
  cam.position.copy(c.pos);
  cam.lookAt(c.mira);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  return cam;
};

export const proyectar = (cam: THREE.PerspectiveCamera, p: V3) => {
  const v = new THREE.Vector3(...p).project(cam);
  return { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H, delante: v.z < 1 };
};

// ---------------------------------------------------------------- materiales y texturas
export const brillo = (color: string, opacidad = 1) =>
  new THREE.MeshBasicMaterial({ color, transparent: opacidad < 1, opacity: opacidad, depthWrite: opacidad >= 1, toneMapped: false });
export const halo = (color: string, opacidad: number) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity: opacidad, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });

export const lienzo = (w: number, h: number, pinta: (x: CanvasRenderingContext2D) => void, rep: [number, number] = [1, 1]) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  pinta(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...rep);
  return t;
};

const rejilla = (fondo: string, linea: string, rep: [number, number]) =>
  lienzo(
    128,
    128,
    (x) => {
      x.fillStyle = fondo;
      x.fillRect(0, 0, 128, 128);
      x.strokeStyle = linea;
      x.lineWidth = 6;
      x.strokeRect(0, 0, 128, 128);
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(64, 0);
      x.lineTo(64, 128);
      x.moveTo(0, 64);
      x.lineTo(128, 64);
      x.stroke();
    },
    rep,
  );

// ---------------------------------------------------------------- la hoja impresa (se repinta cuando cambia)
const FILAS = 28;
const COLS = [95, 160, 225, 290, 355, 420, 485, 545];
const COL_WOW = 2;
const FILA_WOW = 11;
const CODIGO = "6EQUJ5";

const pintarHoja = (x: CanvasRenderingContext2D, letras: number, pc: number, pw: number) => {
  x.fillStyle = "#fbfbf3";
  x.fillRect(0, 0, 600, 800);
  for (let f = 0; f < FILAS; f += 2) {
    x.fillStyle = "#dcefd6";
    x.fillRect(48, 20 + f * 27, 504, 27);
  }
  x.fillStyle = "#d8d8cf";
  for (let f = 0; f < 30; f++) {
    x.beginPath();
    x.arc(22, 14 + f * 27, 7, 0, Math.PI * 2);
    x.arc(578, 14 + f * 27, 7, 0, Math.PI * 2);
    x.fill();
  }
  x.font = "bold 25px 'Courier New', monospace";
  x.textAlign = "center";
  x.textBaseline = "middle";
  for (let f = 0; f < FILAS; f++) {
    COLS.forEach((cx, c) => {
      const y = 33 + f * 27;
      let ch = "";
      if (c === COL_WOW && f >= FILA_WOW && f < FILA_WOW + 6) {
        const i = f - FILA_WOW;
        ch = CODIGO[i];
        if (i < letras) {
          x.fillStyle = "#ffd84a";
          x.fillRect(cx - 15, y - 13, 30, 26);
        }
      } else {
        const r = rnd(f * 13 + c, 77);
        ch = r < 0.42 ? " " : r < 0.86 ? "1" : r < 0.95 ? "2" : "3";
      }
      x.fillStyle = "#2d2d33";
      x.fillText(ch, cx, y);
    });
  }
  // el círculo rojo de Ehman alrededor de 6EQUJ5
  const cx = COLS[COL_WOW];
  const cy = 33 + (FILA_WOW + 2.5) * 27;
  if (pc > 0) {
    x.strokeStyle = "#d8262a";
    x.lineWidth = 6;
    x.lineCap = "round";
    x.beginPath();
    x.ellipse(cx, cy, 30, 100, 0.05, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2.08 * pc);
    x.stroke();
  }
  // «Wow!» escrito a mano al lado
  if (pw > 0) {
    x.save();
    x.beginPath();
    x.rect(40, cy - 120, 150 * pw, 120);
    x.clip();
    x.translate(118, cy - 50);
    x.rotate(-0.16);
    x.fillStyle = "#d8262a";
    x.font = "italic bold 56px Georgia, 'Times New Roman', serif";
    x.fillText("Wow!", 0, 0);
    x.restore();
  }
};

// ---------------------------------------------------------------- piezas del escenario
const arbol = (padre: THREE.Object3D, x: number, z: number, s: number, i: number) => {
  const g = new THREE.Group();
  cilindro(g, 0.35, 0.5, 3, [0, 1.5, 0], "#7a5a3c", { lados: 10 });
  const verdes = ["#5f9a57", "#6fae63", "#4f8a4c"];
  esfera(g, 2.1, [0, 4.2, 0], verdes[i % 3], undefined, 0.04);
  esfera(g, 1.6, [1.1, 3.6, 0.4], verdes[(i + 1) % 3], undefined, 0.04);
  esfera(g, 1.5, [-1.0, 3.8, -0.3], verdes[(i + 2) % 3], undefined, 0.04);
  g.position.set(x, 0, z);
  g.scale.setScalar(s);
  padre.add(g);
};

const granja = (padre: THREE.Object3D) => {
  const g = new THREE.Group();
  // casa con ventanas encendidas
  caja(g, [7, 4.5, 5.5], [0, 2.25, 0], "#f1ead8");
  pieza(g, new THREE.ConeGeometry(5.6, 3, 4), "#8a4b3c", [0, 6, 0], { rot: [0, Math.PI / 4, 0], esc: [1, 1, 0.8] });
  const luz = brillo("#ffd77a");
  [[-2, 2.6], [0.2, 2.6], [2.3, 2.6]].forEach(([x, y]) => {
    const v = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.2), luz);
    v.position.set(x, y, 2.77);
    g.add(v);
  });
  // granero rojo y silo
  caja(g, [8, 6, 7], [12, 3, -2], "#c4524a");
  pieza(g, new THREE.ConeGeometry(6.4, 3.4, 4), "#6f3a33", [12, 7.7, -2], { rot: [0, Math.PI / 4, 0] });
  caja(g, [3, 3.6, 0.2], [12, 1.8, 1.55], "#f4efe2");
  cilindro(g, 1.8, 1.8, 10, [18.5, 5, -3], "#cfd4d8");
  esfera(g, 1.8, [18.5, 10, -3], "#aeb6bd", [1, 0.6, 1]);
  g.position.set(-48, 0, 26);
  g.rotation.y = 0.5;
  padre.add(g);
};

const cerca = (padre: THREE.Object3D) => {
  for (let i = 0; i < 31; i++) {
    const x = -60 + i * 4;
    caja(padre, [0.3, 1.6, 0.3], [x, 0.8, 42], "#9a7a58");
    if (i < 30) {
      caja(padre, [4, 0.18, 0.12], [x + 2, 1.2, 42], "#b08d68");
      caja(padre, [4, 0.18, 0.12], [x + 2, 0.6, 42], "#b08d68");
    }
  }
};

/** El radiotelescopio Big Ear: espejo plano inclinado, suelo de aluminio, espejo curvo y las bocinas. */
const bigEar = (padre: THREE.Object3D) => {
  const g = new THREE.Group();
  const metal = new THREE.MeshToonMaterial({ map: rejilla("#d9dee4", "#9aa3ad", [8, 12]) });
  const metal2 = new THREE.MeshToonMaterial({ map: rejilla("#e4e8ec", "#9aa3ad", [10, 4]), side: THREE.DoubleSide });
  // suelo de aluminio
  pieza(g, new THREE.BoxGeometry(30, 0.2, 50), metal, [0, 0.1, 0]);
  // espejo plano (inclinado hacia atrás) con sus patas
  const plano = new THREE.Group();
  pieza(plano, new THREE.BoxGeometry(30, 13, 0.4), metal2, [0, 6.5, 0]);
  for (let i = 0; i < 6; i++) caja(plano, [0.4, 13, 0.6], [-14.5 + i * 5.8, 6.5, -0.4], "#8e98a3");
  plano.position.set(0, 0, -26);
  plano.rotation.x = -0.38;
  g.add(plano);
  for (let i = 0; i < 6; i++) caja(g, [0.4, 0.4, 9], [-14.5 + i * 5.8, 4.2, -32], "#7b8590", false, [0.55, 0, 0]);
  // espejo curvo (cóncavo hacia el plano)
  const curvo = new THREE.CylinderGeometry(45, 45, 14, 40, 1, true, Math.PI - 0.34, 0.68);
  const curvoM = new THREE.Mesh(curvo, metal2);
  curvoM.position.set(0, 7, -19);
  curvoM.rotation.y = Math.PI;
  const curvoG = new THREE.Group();
  curvoG.add(curvoM, aristas(curvo, 30));
  curvoG.children[1].position.copy(curvoM.position);
  curvoG.children[1].rotation.copy(curvoM.rotation);
  g.add(curvoG);
  for (let i = 0; i < 7; i++) {
    const a = -0.32 + i * (0.64 / 6);
    caja(g, [0.5, 14, 0.5], [Math.sin(a) * 45.6, 7, -19 + Math.cos(a) * 45.6], "#8e98a3", false, [0, a, 0]);
  }
  // bocinas (dos antenas cuadradas que miran al espejo curvo) y su caseta
  const bocinas = new THREE.Group();
  [-1.3, 1.3].forEach((x) => {
    pieza(bocinas, new THREE.CylinderGeometry(0.4, 1.3, 2.6, 4, 1), "#f0e6c8", [x, 0, 0], { rot: [Math.PI / 2, Math.PI / 4, 0] });
  });
  caja(bocinas, [5, 0.4, 1.6], [0, -1.4, -0.6], "#8e98a3");
  bocinas.position.set(BOCINAS[0], BOCINAS[1], BOCINAS[2]);
  g.add(bocinas);
  caja(g, [4, 2.6, 3], [0, 1.4, -16], "#e9e2cf");
  caja(g, [4.4, 0.3, 3.4], [0, 2.85, -16], "#7d6a58");
  padre.add(g);
  return g;
};

const avion = (padre: THREE.Object3D) => {
  const g = new THREE.Group();
  pieza(g, new THREE.CapsuleGeometry(0.6, 5, 6, 14), "#f4f3ee", [0, 0, 0], { rot: [0, 0, Math.PI / 2], redondo: true, grueso: 0.05 });
  caja(g, [1.4, 0.15, 7], [0, 0, 0], "#c8ced6");
  caja(g, [0.8, 0.12, 2.6], [-2.8, 0.2, 0], "#c8ced6");
  caja(g, [0.9, 1.5, 0.14], [-2.8, 0.9, 0], "#d9655a");
  const l1 = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), brillo("#ff5a4f"));
  l1.position.set(0, 0, 3.5);
  const l2 = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), brillo("#6dff8a"));
  l2.position.set(0, 0, -3.5);
  g.add(l1, l2);
  g.visible = false;
  padre.add(g);
  return g;
};

const satelite = (padre: THREE.Object3D) => {
  const g = new THREE.Group();
  caja(g, [1.6, 1.6, 2], [0, 0, 0], "#f0c541");
  const panel = new THREE.MeshToonMaterial({ map: rejilla("#3f6fb5", "#cfe0ff", [3, 1]) });
  pieza(g, new THREE.BoxGeometry(4.5, 0.1, 1.5), panel, [-3.2, 0, 0]);
  pieza(g, new THREE.BoxGeometry(4.5, 0.1, 1.5), panel, [3.2, 0, 0]);
  cilindro(g, 0.06, 0.06, 1.4, [0, 1.4, 0], "#7c8188", { lados: 8 });
  pieza(g, new THREE.SphereGeometry(0.7, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2.5), "#e8ecf0", [0, 2.1, 0], { rot: [Math.PI, 0, 0], redondo: true, grueso: 0.05 });
  g.visible = false;
  padre.add(g);
  return g;
};

const cometa = (padre: THREE.Object3D) => {
  const g = new THREE.Group();
  const cab = new THREE.SphereGeometry(0.9, 18, 12);
  g.add(new THREE.Mesh(cab, brillo("#e8fbff")), casco(cab, 0.1));
  g.add(new THREE.Mesh(new THREE.SphereGeometry(1.8, 18, 12), halo("#9fe6ff", 0.25)));
  const cola = new THREE.Mesh(new THREE.ConeGeometry(1.5, 14, 20, 1, true), halo("#9fe6ff", 0.28));
  cola.rotation.z = Math.PI / 2 + 0.3;
  cola.position.set(6.7, 2.1, 0);
  g.add(cola);
  g.visible = false;
  padre.add(g);
  return g;
};

const anillosOnda = (padre: THREE.Object3D, color: string, n: number) =>
  Array.from({ length: n }, () => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.09, 8, 40), brillo(color));
    m.visible = false;
    padre.add(m);
    return m;
  });

// la «tetera» de Sagitario
const ESTRELLAS_SAG: [number, number][] = [[0, 0], [3, 0], [3, 2], [0, 2], [4.6, 2.5], [1.5, 3.3], [-1.3, 0.9], [4.1, 0.4]];
const LINEAS_SAG: [number, number][] = [[0, 1], [1, 2], [2, 3], [3, 0], [2, 4], [1, 7], [7, 4], [3, 5], [5, 2], [0, 6], [6, 3]];

// ---------------------------------------------------------------- el mundo
type Mundo = ReturnType<typeof crearMundo>;

const crearMundo = () => {
  const raiz = new THREE.Group();
  // ---------- fuera: campo de Ohio de noche
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), mat("#86b86c"));
  suelo.rotation.x = -Math.PI / 2;
  raiz.add(suelo);
  // manchas de hierba y caminos
  for (let i = 0; i < 26; i++) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 20), mat(i % 3 ? "#7aae61" : "#93c47a"));
    m.rotation.x = -Math.PI / 2;
    m.scale.set(6 + rnd(i, 1) * 10, 3 + rnd(i, 2) * 6, 1);
    m.position.set((rnd(i, 3) - 0.5) * 220, 0.02, (rnd(i, 4) - 0.5) * 220);
    if (Math.abs(m.position.x) < 20 && Math.abs(m.position.z) < 34) m.position.x += 45;
    raiz.add(m);
  }
  const camino = new THREE.Mesh(new THREE.PlaneGeometry(4, 120), mat("#d9c9a0"));
  camino.rotation.set(-Math.PI / 2, 0, 0.3);
  camino.position.set(26, 0.03, 10);
  raiz.add(camino);
  // colinas lejanas
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const c = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), mat(i % 2 ? "#6f9f5c" : "#7cab66"));
    c.scale.set(40 + rnd(i, 5) * 30, 10 + rnd(i, 6) * 10, 30);
    c.position.set(Math.cos(a) * 230, -2, Math.sin(a) * 230);
    raiz.add(c);
  }
  // árboles alrededor (bosquecillos de Ohio)
  let k = 0;
  for (let i = 0; i < 70; i++) {
    const a = rnd(i, 11) * Math.PI * 2;
    const r = 48 + rnd(i, 12) * 90;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (Math.abs(x + 48) < 20 && Math.abs(z - 26) < 16) continue;
    arbol(raiz, x, z, 0.9 + rnd(i, 13) * 0.8, k++);
  }
  granja(raiz);
  cerca(raiz);
  // edificio del observatorio con las ventanas encendidas
  const obs = new THREE.Group();
  caja(obs, [10, 4, 6], [0, 2, 0], "#ece3cc");
  caja(obs, [10.6, 0.4, 6.6], [0, 4.2, 0], "#7d6a58");
  [-3, 0, 3].forEach((x) => {
    const v = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.2), brillo("#ffd77a"));
    v.position.set(x, 2.4, 3.02);
    obs.add(v);
  });
  obs.position.set(30, 0, 16);
  obs.rotation.y = -0.4;
  raiz.add(obs);
  // estrellas y luna
  const estrellas = new THREE.Group();
  const geoE = new THREE.SphereGeometry(0.35, 6, 4);
  const matE = brillo("#fff8dc");
  for (let i = 0; i < 260; i++) {
    const a = rnd(i, 7) * Math.PI * 2;
    const e = 0.08 + rnd(i, 8) * 1.3;
    const R = 220;
    const m = new THREE.Mesh(geoE, matE);
    m.position.set(Math.cos(a) * Math.cos(e) * R, Math.sin(e) * R, Math.sin(a) * Math.cos(e) * R - 20);
    m.scale.setScalar(0.6 + rnd(i, 9) * 1.2);
    estrellas.add(m);
  }
  const luna = new THREE.Mesh(new THREE.SphereGeometry(6, 24, 16), brillo("#fff3c4"));
  luna.position.set(90, 95, -170);
  estrellas.add(luna);
  raiz.add(estrellas);

  const telescopio = bigEar(raiz);

  // ondas que bajan del cielo y las que suben (la respuesta de 2012)
  const onda = anillosOnda(raiz, "#7dffcf", 9);
  const respuesta = anillosOnda(raiz, "#ffd75e", 9);
  const sobres = Array.from({ length: 6 }, () => {
    const s = new THREE.Group();
    caja(s, [2.2, 1.4, 0.15], [0, 0, 0], "#fbfaf2");
    const v = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-1.1, 0.7, 0.1), new THREE.Vector3(0, -0.1, 0.1), new THREE.Vector3(1.1, 0.7, 0.1)]);
    s.add(new THREE.Line(v, new THREE.LineBasicMaterial({ color: "#2a2a2e" })));
    s.visible = false;
    raiz.add(s);
    return s;
  });

  // Sagitario
  const sag = new THREE.Group();
  const med = ESTRELLAS_SAG.reduce((m, [x, y]) => [m[0] + x / ESTRELLAS_SAG.length, m[1] + y / ESTRELLAS_SAG.length], [0, 0]);
  const pts = ESTRELLAS_SAG.map(([x, y]) => new THREE.Vector3((x - med[0]) * 4.2, (y - med[1]) * 4.2, 0));
  const estSag = pts.map((p, i) => {
    const s = new THREE.Group();
    s.add(new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), brillo("#fff6c8")), new THREE.Mesh(new THREE.SphereGeometry(1.3, 14, 10), halo("#ffe08a", 0.3)));
    s.position.copy(p);
    s.userData.i = i;
    sag.add(s);
    return s;
  });
  const lineasSag = LINEAS_SAG.map(([a, b]) => {
    const pa = pts[a];
    const pb = pts[b];
    const largo = pa.distanceTo(pb);
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, largo, 6), brillo("#9fd8ff", 0.85));
    l.position.copy(pa).add(pb).multiplyScalar(0.5);
    l.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pb.clone().sub(pa).normalize());
    sag.add(l);
    return l;
  });
  sag.position.set(...SAG);
  sag.visible = false;
  raiz.add(sag);

  // nube de hidrógeno (hipótesis de 2024)
  const nube = new THREE.Group();
  for (let i = 0; i < 14; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(3 + rnd(i, 21) * 4, 18, 12), halo(i % 2 ? "#b58cff" : "#ff8fd0", 0.05));
    b.position.set((rnd(i, 22) - 0.5) * 22, (rnd(i, 23) - 0.5) * 12, (rnd(i, 24) - 0.5) * 8 - 6);
    nube.add(b);
  }
  const flash = new THREE.Mesh(new THREE.SphereGeometry(6, 24, 16), halo("#fff2c0", 0.0));
  flash.position.z = -6;
  nube.add(flash);
  nube.position.set(...SAG);
  nube.visible = false;
  raiz.add(nube);

  // átomo de hidrógeno
  const atomo = new THREE.Group();
  const prot = new THREE.SphereGeometry(1, 22, 16);
  atomo.add(new THREE.Mesh(prot, brillo("#ff8a7a")), casco(prot, 0.08), new THREE.Mesh(new THREE.SphereGeometry(1.8, 18, 12), halo("#ff8a7a", 0.18)));
  const orbita = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.07, 8, 60), brillo("#9fe6ff"));
  orbita.rotation.x = 1.2;
  atomo.add(orbita);
  const electron = new THREE.Group();
  const geoEl = new THREE.SphereGeometry(0.38, 14, 10);
  electron.add(new THREE.Mesh(geoEl, brillo("#7de0ff")), casco(geoEl, 0.1));
  atomo.add(electron);
  atomo.position.set(...ATOMO);
  atomo.visible = false;
  raiz.add(atomo);

  // planeta de «otra civilización» con su antena
  const planeta = new THREE.Group();
  esfera(planeta, 6, [0, 0, 0], "#c49be0", undefined, 0.03);
  const anillo = new THREE.Mesh(new THREE.TorusGeometry(9, 0.6, 6, 60), mat("#f2c98a"));
  anillo.rotation.x = 1.25;
  anillo.scale.set(1, 1, 0.25);
  planeta.add(anillo);
  [[2, 3, 4.5], [-3, -1, 4.8], [1, -3.5, 4.4]].forEach(([x, y, z]) => esfera(planeta, 1.1, [x, y, z], "#a97fd0", [1, 1, 0.3], 0.04));
  const antena = new THREE.Group();
  cilindro(antena, 0.12, 0.12, 1.6, [0, 0.8, 0], "#7c8188", { lados: 8 });
  pieza(antena, new THREE.SphereGeometry(1.2, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2.4), "#eef1f4", [0, 1.9, 0], { rot: [Math.PI + 0.6, 0, 0.5], redondo: true, grueso: 0.05 });
  antena.position.set(-1.6, 5.7, 1.2);
  antena.rotation.z = 0.25;
  planeta.add(antena);
  const ext = alien(planeta);
  ext.g.position.set(1.4, 5.75, 1.6);
  ext.g.rotation.y = 0;
  ext.g.scale.setScalar(1);
  ext.g.visible = true;
  const ondaPl = anillosOnda(planeta, "#ffd75e", 5);
  planeta.position.set(...PLANETA);
  planeta.visible = false;
  raiz.add(planeta);

  // el haz del telescopio y una estrella que pasa por delante
  const haz = new THREE.Group();
  const conoGeo = new THREE.ConeGeometry(5, 50, 30, 1, true);
  const conoM = halo("#7dffcf", 0.1);
  const cono = new THREE.Mesh(conoGeo, conoM);
  cono.position.y = 25;
  cono.rotation.x = Math.PI;
  haz.add(cono);
  haz.position.set(0, 3, -12);
  haz.rotation.x = -0.55;
  haz.visible = false;
  raiz.add(haz);
  const fuente = new THREE.Group();
  fuente.add(new THREE.Mesh(new THREE.SphereGeometry(1.4, 18, 12), brillo("#e7fff6")), new THREE.Mesh(new THREE.SphereGeometry(3.2, 18, 12), halo("#7dffcf", 0.35)));
  fuente.visible = false;
  raiz.add(fuente);

  const av = avion(raiz);
  const sa = satelite(raiz);
  const co = cometa(raiz);

  // polvo al derribar el telescopio y el campo de golf
  const polvo = Array.from({ length: 16 }, (_, i) => {
    const p = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshToonMaterial({ color: "#cfc6b4", transparent: true, opacity: 0.8 }));
    p.position.set((rnd(i, 51) - 0.5) * 34, 2, (rnd(i, 52) - 0.5) * 50);
    p.visible = false;
    raiz.add(p);
    return p;
  });
  const golf = new THREE.Group();
  const calle = new THREE.Mesh(new THREE.CircleGeometry(1, 40), mat("#a6d98a"));
  calle.rotation.x = -Math.PI / 2;
  calle.scale.set(22, 34, 1);
  calle.position.y = 0.05;
  golf.add(calle);
  const green = new THREE.Mesh(new THREE.CircleGeometry(7, 40), mat("#bdeca0"));
  green.rotation.x = -Math.PI / 2;
  green.position.set(3, 0.08, 2);
  golf.add(green);
  [[-9, -10, 5, 3], [10, 12, 4, 2.5], [-6, 14, 3.5, 2]].forEach(([x, z, a, b]) => {
    const ar = new THREE.Mesh(new THREE.CircleGeometry(1, 30), mat("#f0dca8"));
    ar.rotation.x = -Math.PI / 2;
    ar.scale.set(a, b, 1);
    ar.position.set(x, 0.1, z);
    golf.add(ar);
  });
  const hoyo = new THREE.Mesh(new THREE.CircleGeometry(0.35, 20), new THREE.MeshBasicMaterial({ color: "#1d1d22" }));
  hoyo.rotation.x = -Math.PI / 2;
  hoyo.position.set(3, 0.1, 2);
  golf.add(hoyo);
  cilindro(golf, 0.08, 0.08, 4, [3, 2, 2], "#f4f3ee", { lados: 8 });
  const bandera = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(1.8, -0.5, 0), new THREE.Vector3(0, -1, 0)]), new THREE.MeshBasicMaterial({ color: "#e0413a", side: THREE.DoubleSide }));
  bandera.position.set(3.05, 4, 2);
  golf.add(bandera);
  esfera(golf, 0.22, [5, 0.3, 5], "#ffffff");
  // carrito de golf
  const carro = new THREE.Group();
  caja(carro, [2.4, 1, 1.5], [0, 0.9, 0], "#f4f3ee");
  caja(carro, [2.6, 0.12, 1.7], [0, 2.6, 0], "#5b8fc9");
  [[-0.9, -0.6], [-0.9, 0.6], [0.9, -0.6], [0.9, 0.6]].forEach(([x, z]) => {
    cilindro(carro, 0.4, 0.4, 0.3, [x, 0.4, z * 1.1], "#2e3138", { rot: [Math.PI / 2, 0, 0], lados: 16 });
  });
  [[-1.1, -0.7], [-1.1, 0.7], [1.1, -0.7], [1.1, 0.7]].forEach(([x, z]) => caja(carro, [0.1, 1.3, 0.1], [x, 1.95, z], "#7c8188"));
  carro.position.set(-7, 0, 4);
  carro.rotation.y = 0.6;
  golf.add(carro);
  golf.visible = false;
  raiz.add(golf);

  const amigo = alien(raiz);
  amigo.g.position.set(...ALIEN);
  amigo.g.rotation.y = 0.25;

  // ---------- la sala de Ehman (lejos, se llega con un corte)
  const sala = new THREE.Group();
  const suelos = new THREE.Mesh(new THREE.PlaneGeometry(16, 14), new THREE.MeshToonMaterial({ map: rejilla("#c9a47a", "#a9845c", [6, 5]) }));
  suelos.rotation.x = -Math.PI / 2;
  suelos.position.z = 2;
  sala.add(suelos);
  caja(sala, [16, 8, 0.3], [0, 4, -4.1], "#e9dcb9");
  caja(sala, [0.3, 8, 14], [-6.2, 4, 2], "#e3d3ac");
  caja(sala, [0.3, 8, 14], [6.2, 4, 2], "#e3d3ac");
  caja(sala, [16, 0.25, 0.1], [0, 1.0, -3.9], "#b99c6c");
  // ordenador de cintas (años 70)
  const ordenador = new THREE.Group();
  const carretes: THREE.Object3D[] = [];
  const luces: THREE.MeshBasicMaterial[] = [];
  [-4.6, -3.0].forEach((x) => {
    caja(ordenador, [1.5, 3.6, 0.9], [x, 1.8, -3.4], "#d9d4c6");
    caja(ordenador, [1.3, 1.5, 0.05], [x, 2.6, -2.93], "#8e98a3");
    [0.38, -0.38].forEach((dx) => {
      const c = cilindro(ordenador, 0.32, 0.32, 0.08, [x + dx, 2.75, -2.88], "#2e3138", { rot: [Math.PI / 2, 0, 0], lados: 18 });
      const hub = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.02), new THREE.MeshBasicMaterial({ color: "#f4f3ee" }));
      hub.position.z = 0.05;
      c.add(hub);
      carretes.push(c);
    });
    for (let i = 0; i < 6; i++) {
      const m = brillo(i % 2 ? "#ff6b5a" : "#ffd84a");
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.04), m);
      b.position.set(x - 0.45 + i * 0.18, 1.6, -2.93);
      ordenador.add(b);
      luces.push(m);
    }
  });
  sala.add(ordenador);
  // impresora con papel continuo
  caja(sala, [1.6, 1.1, 1.0], [-4.4, 0.55, -1.0], "#cfc9b8");
  caja(sala, [1.1, 0.5, 0.8], [-4.4, 0.25, 0.4], "#fbfbf3");
  // mesa con la hoja y una pila de papel
  caja(sala, [3.4, 0.14, 1.5], [0, 0.93, 0], "#a8794f");
  [[-1.55, -0.6], [-1.55, 0.6], [1.55, -0.6], [1.55, 0.6]].forEach(([x, z]) => caja(sala, [0.12, 0.88, 0.12], [x, 0.44, z], "#8a6040"));
  caja(sala, [0.9, 0.3, 0.7], [1.1, 1.15, -0.2], "#fbfbf3");
  // la hoja (atril inclinado hacia la cámara)
  const lienzoHoja = document.createElement("canvas");
  lienzoHoja.width = 600;
  lienzoHoja.height = 800;
  pintarHoja(lienzoHoja.getContext("2d")!, 0, 0, 0);
  const texHoja = new THREE.CanvasTexture(lienzoHoja);
  texHoja.colorSpace = THREE.SRGBColorSpace;
  texHoja.anisotropy = 8;
  const hojaGeo = new THREE.PlaneGeometry(1.2, 1.6);
  const hoja = new THREE.Group();
  hoja.add(new THREE.Mesh(hojaGeo, new THREE.MeshBasicMaterial({ map: texHoja, toneMapped: false })), aristas(hojaGeo, 1));
  hoja.position.set(-0.2, 1.42, 0.1);
  hoja.rotation.x = -0.61;
  sala.add(hoja);
  caja(sala, [1.3, 0.08, 0.12], [-0.2, 1.0, 0.55], "#7a5434");
  // lámpara
  cilindro(sala, 0.25, 0.3, 0.06, [-1.45, 1.03, -0.3], "#3d4a66");
  cilindro(sala, 0.03, 0.03, 0.8, [-1.45, 1.4, -0.3], "#3d4a66", { lados: 8 });
  pieza(sala, new THREE.ConeGeometry(0.3, 0.35, 16, 1, true), "#3d4a66", [-1.3, 1.8, -0.3], { rot: [0, 0, -0.6], esc: [0.7, 0.7, 0.7] });
  // pizarra con la gráfica
  caja(sala, [2.7, 3.5, 0.08], [3, 2.7, -3.9], "#35594a");
  caja(sala, [2.2, 0.04, 0.05], [3, 1.3, -3.82], "#f4f3ee");
  const barras = Array.from({ length: 15 }, (_, i) => {
    const d = (i - 7) / 2.1;
    const h = 0.07 + rnd(i, 61) * 0.1 + 2.3 * Math.exp(-d * d);
    const b = new THREE.Group();
    const geo = new THREE.BoxGeometry(0.11, 1, 0.06);
    geo.translate(0, 0.5, 0);
    b.add(new THREE.Mesh(geo, brillo(h > 1.5 ? "#ff6b5a" : h > 0.5 ? "#ffd84a" : "#7ee0c8")), aristas(geo, 20));
    b.position.set(3 - 1.05 + i * 0.15, 1.32, -3.8);
    b.userData.h = h;
    b.scale.y = 0.001;
    sala.add(b);
    return b;
  });
  // ventana con la noche
  const ventana = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.8), brillo("#2f3a70"));
  ventana.position.set(-1.6, 3.6, -3.94);
  sala.add(ventana);
  caja(sala, [2.6, 0.12, 0.12], [-1.6, 2.65, -3.9], "#f4f3ee");
  [[-0.8, 3.9], [-2.3, 4.1], [-1.2, 3.3]].forEach(([x, y]) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), brillo("#fff8dc"));
    e.position.set(x, y, -3.92);
    sala.add(e);
  });
  // Jerry Ehman con su bolígrafo rojo
  const ehman = crearHumano({ piel: "#f1c9a5", pelo: "#4a3526", torsoRopa: "#e8e2c8", mangas: "#e8e2c8", pantalon: "#5b4a3a", gafas: true });
  ehman.g.position.set(1.0, 0, -0.75);
  ehman.g.rotation.y = -0.45;
  ehman.g.scale.setScalar(1.02);
  const boli = cilindro(ehman.brazos[1].mano, 0.015, 0.015, 0.17, [0, -0.06, 0.03], "#d8262a", { lados: 8 });
  boli.rotation.x = 0.6;
  sala.add(ehman.g);
  sala.position.set(SX, 0, 0);
  raiz.add(sala);

  return {
    raiz, estrellas, telescopio, onda, respuesta, sobres, sag, estSag, lineasSag, nube, flash, atomo, electron, planeta, ondaPl, ext,
    haz, conoM, fuente, av, sa, co, polvo, golf, bandera, amigo, carretes, luces, hoja: { lienzo: lienzoHoja, tex: texHoja, clave: "" }, barras, ehman,
  };
};

// ---------------------------------------------------------------- cuándo está cada pieza
type Tramo = { ini: number; fin: number };
const tramos = (hechos: Hecho[], p: PiezaWow, finVideo: number): Tramo[] => {
  const out: Tramo[] = [];
  for (const h of hechos) {
    const q = Array.isArray(h.quita) ? h.quita : h.quita ? [h.quita] : [];
    if (q.includes(p) && out.length && out[out.length - 1].fin === Infinity) out[out.length - 1].fin = h.t;
    if (h.pon === p) out.push({ ini: h.t, fin: Infinity });
  }
  return out.map((x) => ({ ...x, fin: x.fin === Infinity ? finVideo + 10 : x.fin }));
};
const tramoEn = (ts: Tramo[], t: number, cola = 0.4) => ts.find((x) => t >= x.ini - 0.1 && t <= x.fin + cola);
const aparece = (t: number, tr: Tramo | undefined, dur = 0.5) =>
  !tr
    ? 0
    : Math.min(
        interpolate(t, [tr.ini - 0.1, tr.ini + dur], [0, 1], { ...clamp, easing: Easing.out(Easing.back(1.6)) }),
        interpolate(t, [tr.fin, tr.fin + 0.4], [1, 0], clamp),
      );

// posiciones de lo que cruza el cielo (también para poner la X roja encima)
const posAvion = (s: number): V3 => [-9 + s * 3.2, CIELO[1] + 1 + s * 0.3, CIELO[2]];
const posSatelite = (s: number): V3 => [-4 + s * 1.2, CIELO[1] + 1.5, CIELO[2] - 2];
const posCometa = (s: number): V3 => [3 - s * 1.6, CIELO[1] + 3 - s * 0.8, CIELO[2] - 4];

const colocarAnillos = (anillos: THREE.Mesh[], desde: V3, hasta: V3, t: number, k: number, r0: number, r1: number, vel = 0.32) => {
  const a = new THREE.Vector3(...desde);
  const b = new THREE.Vector3(...hasta);
  const dir = b.clone().sub(a).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
  anillos.forEach((m, i) => {
    const u = (t * vel + i / anillos.length) % 1;
    m.visible = k > 0.01;
    m.position.copy(a).lerp(b, u);
    m.quaternion.copy(q);
    const r = r0 + (r1 - r0) * u;
    m.scale.set(r * k, r * k, r * k);
    (m.material as THREE.MeshBasicMaterial).opacity = 1;
  });
};

const Escena: React.FC<{ hechos: Hecho[]; mundo: Mundo; lista: Paso[]; fin: number }> = ({ hechos, mundo, lista, fin }) => {
  const f = useCurrentFrame();
  const t = f / FPS;
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const c = posCam(lista, t);
  useLayoutEffect(() => {
    camera.fov = 38;
    camera.near = 0.1;
    camera.far = 500;
    camera.position.copy(c.pos);
    camera.lookAt(c.mira);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  });
  const T = useMemo(() => {
    const todas: PiezaWow[] = ["onda", "grafica", "circulo", "wow", "atomo", "planeta", "barrido", "sagitario", "avion", "satelite", "cometa", "respuesta", "nube", "destello", "golf", "alien"];
    return Object.fromEntries(todas.map((p) => [p, tramos(hechos, p, fin)])) as Record<PiezaWow, Tramo[]>;
  }, [hechos, fin]);
  const M = mundo;

  // ondas que bajan desde Sagitario hasta las bocinas
  const kO = aparece(t, tramoEn(T.onda, t, 0.4), 0.4);
  colocarAnillos(M.onda, SAG, BOCINAS, t, kO, 6, 1.4);
  // la respuesta de 2012: sube del telescopio hacia Sagitario, con sobres
  const trR = tramoEn(T.respuesta, t, 0.4);
  const kR = aparece(t, trR, 0.4);
  colocarAnillos(M.respuesta, BOCINAS, SAG, t, kR, 1.4, 5);
  M.sobres.forEach((s, i) => {
    s.visible = kR > 0.01;
    if (!s.visible) return;
    const u = (t * 0.22 + i / M.sobres.length) % 1;
    s.position.set(...BOCINAS).lerp(new THREE.Vector3(...SAG), u);
    s.position.x += Math.sin(i * 2.1) * 4;
    s.position.y += Math.cos(i * 1.7) * 2;
    s.rotation.set(0, Math.sin(t * 2 + i) * 0.4, Math.sin(t * 3 + i) * 0.2);
    s.scale.setScalar(kR * 1.3);
  });

  // Sagitario: las estrellas se encienden una a una
  const trS = tramoEn(T.sagitario, t, 0.4);
  M.sag.visible = !!trS;
  M.estSag.forEach((s, i) => s.scale.setScalar(Math.max(0.001, aparece(t - i * 0.12, trS, 0.4)) * (1 + Math.sin(t * 4 + i) * 0.08)));
  M.lineasSag.forEach((l, i) => (l.visible = !!trS && t > trS.ini + 0.9 + i * 0.07));

  // nube de hidrógeno y su destello
  const kN = aparece(t, tramoEn(T.nube, t, 0.4), 0.8);
  M.nube.visible = kN > 0.01;
  M.nube.scale.setScalar(Math.max(0.001, kN));
  M.nube.rotation.z = t * 0.05;
  const trF = tramoEn(T.destello, t, 0.4);
  const kF = trF ? Math.max(0, Math.sin(Math.min(1, (t - trF.ini) / 1.4) * Math.PI)) : 0;
  (M.flash.material as THREE.MeshBasicMaterial).opacity = kF * 0.55;
  M.flash.scale.setScalar(0.5 + kF * 2.2);

  // átomo de hidrógeno
  const kA = aparece(t, tramoEn(T.atomo, t, 0.4), 0.5);
  M.atomo.visible = kA > 0.01;
  M.atomo.scale.setScalar(Math.max(0.001, kA));
  M.atomo.rotation.y = t * 0.5;
  const ae = t * 3.2;
  M.electron.position.set(Math.cos(ae) * 3.4, Math.sin(ae) * 3.4 * Math.cos(1.2), Math.sin(ae) * 3.4 * Math.sin(1.2) * -1);

  // planeta con su antena emitiendo
  const kP = aparece(t, tramoEn(T.planeta, t, 0.4), 0.6);
  M.planeta.visible = kP > 0.01;
  M.planeta.scale.setScalar(Math.max(0.001, kP));
  M.planeta.rotation.y = Math.sin(t * 0.4) * 0.15;
  colocarAnillos(M.ondaPl, [-1.4, 8.2, 2.2], [-16, 14, 12], t, kP, 0.6, 4, 0.5);
  M.ext.brazo.rotation.z = -0.4 + Math.sin(t * 8) * 0.5;

  // el haz del telescopio y la fuente que cruza en 72 s (aquí, acelerado)
  const trB = tramoEn(T.barrido, t, 0.4);
  const kB = aparece(t, trB, 0.5);
  M.haz.visible = kB > 0.01;
  M.fuente.visible = kB > 0.01;
  if (trB) {
    const s = Math.min(1, Math.max(0, (t - trB.ini - 0.4) / 3.6));
    const x = -16 + s * 32;
    const p = new THREE.Vector3(0, 50, 0).applyEuler(M.haz.rotation).add(M.haz.position);
    M.fuente.position.set(x, p.y, p.z);
    const cerca = Math.exp(-(x * x) / (2 * 4.5 * 4.5));
    M.conoM.opacity = (0.06 + cerca * 0.3) * kB;
    M.fuente.scale.setScalar(Math.max(0.001, kB) * 1.3);
  }

  // avión, satélite y cometa
  const trAv = tramoEn(T.avion, t, 0.3);
  M.av.visible = !!trAv && aparece(t, trAv) > 0.01;
  if (trAv) {
    M.av.position.set(...posAvion(t - trAv.ini));
    M.av.scale.setScalar(Math.max(0.001, aparece(t, trAv)));
    M.av.rotation.set(0.45, 0, 0.05);
  }
  const trSa = tramoEn(T.satelite, t, 0.3);
  M.sa.visible = !!trSa && aparece(t, trSa) > 0.01;
  if (trSa) {
    M.sa.position.set(...posSatelite(t - trSa.ini));
    M.sa.scale.setScalar(Math.max(0.001, aparece(t, trSa)));
    M.sa.rotation.set(0.3, t * 0.6, 0.2);
  }
  const trCo = tramoEn(T.cometa, t, 0.3);
  M.co.visible = !!trCo && aparece(t, trCo) > 0.01;
  if (trCo) {
    M.co.position.set(...posCometa(t - trCo.ini));
    M.co.scale.setScalar(Math.max(0.001, aparece(t, trCo)));
  }

  // derribo del telescopio y campo de golf
  const trG = T.golf[0];
  const sG = trG ? t - trG.ini : -1;
  const baja = sG < 0 ? 1 : interpolate(sG, [0.1, 1.3], [1, 0.001], { ...clamp, easing: Easing.in(Easing.quad) });
  M.telescopio.visible = baja > 0.002;
  M.telescopio.scale.set(1, baja, 1);
  M.polvo.forEach((p, i) => {
    const s = sG - i * 0.04;
    p.visible = s > 0 && s < 1.8;
    if (!p.visible) return;
    p.scale.setScalar(1.5 + s * 3 + rnd(i, 53) * 2);
    p.position.y = 1 + s * 1.5;
    (p.material as THREE.MeshToonMaterial).opacity = interpolate(s, [0, 0.3, 1.8], [0, 0.85, 0], clamp);
  });
  const kG = sG < 0 ? 0 : interpolate(sG, [0.9, 1.7], [0, 1], { ...clamp, easing: Easing.out(Easing.back(1.4)) });
  M.golf.visible = kG > 0.01;
  M.golf.scale.set(Math.max(0.001, kG), 1, Math.max(0.001, kG));
  M.bandera.scale.set(1, 1 + Math.sin(t * 5) * 0.06, 1);
  M.bandera.rotation.y = Math.sin(t * 3) * 0.25;

  // el amigo extraterrestre del final
  const kAl = aparece(t, tramoEn(T.alien, t, 0.4), 0.5);
  M.amigo.g.visible = kAl > 0.01;
  M.amigo.g.scale.setScalar(Math.max(0.001, kAl) * 1.25);
  M.amigo.brazo.rotation.z = -0.4 + Math.sin(t * 8) * 0.5;
  M.amigo.g.position.y = Math.abs(Math.sin(t * 3)) * 0.08;

  // la sala: cintas que giran, lucecitas, la gráfica y la hoja
  M.carretes.forEach((r, i) => (r.rotation.y = t * (i % 2 ? 2.2 : -1.6)));
  M.luces.forEach((m, i) => m.color.set(Math.sin(t * 5 + i * 1.9) > 0 ? (i % 2 ? "#ff6b5a" : "#ffd84a") : "#6b6457"));
  const trGr = tramoEn(T.grafica, t, 0.5);
  M.barras.forEach((b, i) => {
    const k = trGr ? interpolate(t, [trGr.ini + i * 0.09, trGr.ini + i * 0.09 + 0.45], [0.001, 1], { ...clamp, easing: Easing.out(Easing.back(1.5)) }) : 0.001;
    b.scale.y = Math.max(0.001, (b.userData.h as number) * k);
  });
  const letras = hechos.filter((h) => h.letra && h.t <= t).length;
  const tC = T.circulo[0]?.ini;
  const tW = T.wow[0]?.ini;
  const pc = tC === undefined ? 0 : interpolate(t, [tC, tC + 1.0], [0, 1], clamp);
  const pw = tW === undefined ? 0 : interpolate(t, [tW, tW + 0.7], [0, 1], clamp);
  const clave = `${letras}|${Math.round(pc * 40)}|${Math.round(pw * 30)}`;
  if (clave !== M.hoja.clave) {
    pintarHoja(M.hoja.lienzo.getContext("2d")!, letras, pc, pw);
    M.hoja.tex.needsUpdate = true;
    M.hoja.clave = clave;
  }
  // Ehman: mira la hoja; al rodear y escribir, mueve la mano
  const escribe = (tC !== undefined && t > tC && t < tC + 1.1) || (tW !== undefined && t > tW && t < tW + 0.8);
  const e = M.ehman;
  e.cuerpo.rotation.x = 0.22;
  e.cabeza.rotation.set(0.35, 0.25, 0);
  e.brazos[1].hombro.rotation.set(-1.0 + (escribe ? Math.sin(t * 14) * 0.08 : 0), 0, 0.35 + (escribe ? Math.cos(t * 14) * 0.08 : 0));
  e.brazos[1].codo.rotation.set(-0.9, 0, 0);
  e.brazos[0].hombro.rotation.set(-0.7, 0, -0.25);
  e.brazos[0].codo.rotation.set(-0.9, 0, 0);

  const luzSala = c.sala;
  return (
    <>
      <ambientLight intensity={luzSala ? 1.9 : 1.45} color={luzSala ? "#fff1dc" : "#c9d3ff"} />
      <directionalLight position={[6, 12, 8]} intensity={luzSala ? 1.0 : 0.6} color={luzSala ? "#ffffff" : "#b8c6ff"} />
      <primitive object={M.raiz} />
    </>
  );
};

// ---------------------------------------------------------------- la nota del final (el canal)
export const NotaCanal: React.FC<{ t: number; desde: number; canal: { nombre: string; usuario: string } }> = ({ t, desde, canal }) => {
  if (t < desde) return null;
  const s = (d: number) => interpolate(t, [desde + d, desde + d + 0.35], [0.3, 1], { ...clamp, easing: Easing.out(Easing.back(2)) });
  const o = interpolate(t, [desde, desde + 0.4], [0, 1], clamp);
  const contorno = (px: number) => ({ WebkitTextStroke: `${px}px #222`, paintOrder: "stroke fill" as const });
  return (
    <AbsoluteFill style={{ background: `rgba(20,22,48,${0.72 * o})`, alignItems: "center", justifyContent: "center", fontFamily: FUENTE, fontWeight: 800, textAlign: "center" }}>
      <div style={{ transform: `scale(${s(0)})`, fontSize: 70, color: "white", ...contorno(8), marginBottom: 40 }}>¿Quieres saber más?</div>
      <div style={{ transform: `scale(${s(0.25)})`, display: "flex", alignItems: "center", gap: 28, marginBottom: 26 }}>
        <div style={{ width: 150, height: 106, borderRadius: 30, background: "#ff2d2d", border: "7px solid #222", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ width: 0, height: 0, borderTop: "26px solid transparent", borderBottom: "26px solid transparent", borderLeft: "44px solid white", marginLeft: 10 }} />
        </div>
        <div style={{ fontSize: 64, color: "white", ...contorno(8) }}>Sigue mi canal</div>
      </div>
      <div style={{ transform: `scale(${s(0.5)})`, fontSize: 96, color: "#ffc531", lineHeight: 1.0, ...contorno(11), marginBottom: 30, width: 980 }}>{canal.nombre}</div>
      <div style={{ transform: `scale(${s(0.75)})`, fontSize: 62, color: "white", ...contorno(8), background: "#ff2d2d", padding: "10px 34px", borderRadius: 24, border: "6px solid #222" }}>
        {canal.usuario}
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- el short
const MUSICAS = { alegre: "alegre.mp3", tranquilo: "tranquilo.mp3", curioso: "curioso.mp3" };
export const COLA_CANAL = 3.6; // segundos extra al final para la nota del canal

export const ShortWow: React.FC<{ idea: IdeaWow; tiempos: Tiempos; sinVoz?: boolean; voz?: string }> = ({ idea, tiempos, sinVoz, voz }) => {
  cargarFuente();
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const t = f / FPS;
  const fin = tiempos.duracion;
  const hechos = useMemo<Hecho[]>(
    () => idea.momentos.map((m, k) => ({ ...m, t: momentoEn(tiempos, m.en), k })).sort((a, b) => a.t - b.t || a.k - b.k),
    [idea, tiempos],
  );
  const mundo = useMemo(() => crearMundo(), []);
  const lista = useMemo(() => {
    const l: Paso[] = [{ t: 0, toma: PLANOS.general, corte: false }];
    for (const h of hechos) {
      if (!h.camara) continue;
      const tt = h.t - 0.25;
      while (l.length > 1 && tt - l[l.length - 1].t < 1.2) l.pop();
      const toma = PLANOS[h.camara];
      if (tt <= 0.05) l[0] = { t: 0, toma, corte: false };
      else l.push({ t: tt, toma, corte: enSala(toma) !== enSala(l[l.length - 1].toma) });
    }
    return l;
  }, [hechos]);
  const cam = camaraDe(posCam(lista, t));

  // fundido corto a negro en cada corte entre el campo y la sala
  const negro = lista.filter((p) => p.corte).reduce((m, p) => Math.max(m, interpolate(Math.abs(t - p.t), [0, 0.18], [1, 0], clamp)), 0);

  const siguiente = (h: Hecho) => {
    const s = hechos.find((x) => x.t > h.t + 0.4 && (x.nombre || x.pon || x.problema || x.marca || x.camara));
    return Math.min(h.t + 2.8, (s?.t ?? fin + 0.9) - 0.05);
  };
  const marcas = hechos.filter((h) => h.marca);
  const efectos: { t: number; archivo: string; vol: number }[] = [];
  hechos.forEach((h) => {
    if (h.pon) efectos.push({ t: h.t - 0.15, archivo: "whoosh.wav", vol: 0.3 });
    if (h.nombre || h.letra) efectos.push({ t: h.t, archivo: "pop.wav", vol: h.letra ? 0.3 : 0.45 });
    if (h.tacha) efectos.push({ t: h.t, archivo: "crack.wav", vol: 0.3 });
    if (h.pon === "golf") efectos.push({ t: h.t + 0.3, archivo: "crack.wav", vol: 0.45 });
  });
  if (idea.canal) efectos.push({ t: fin + 0.05, archivo: "pop.wav", vol: 0.5 });
  const musica = MUSICAS[idea.musica ?? "curioso"];

  // la X roja sobre lo que no fue
  const tachas = hechos
    .filter((h) => h.tacha)
    .map((h, k) => {
      const ini = hechos.find((x) => x.pon === h.tacha && x.t <= h.t)?.t ?? h.t;
      const s = t - ini;
      const p = h.tacha === "avion" ? posAvion(s) : h.tacha === "satelite" ? posSatelite(s) : posCometa(s);
      const hasta = siguiente(h) + 0.3;
      if (t < h.t || t > hasta) return null;
      const pr = proyectar(cam, p);
      const e = interpolate(t, [h.t, h.t + 0.25], [0.3, 1], { ...clamp, easing: Easing.out(Easing.back(2.4)) }) * interpolate(t, [hasta - 0.2, hasta], [1, 0], clamp);
      return (
        <div key={k} style={{ position: "absolute", left: pr.x, top: pr.y, transform: `translate(-50%,-50%) scale(${e})`, width: 260, height: 260 }}>
          {[45, -45].map((r) => (
            <div key={r} style={{ position: "absolute", left: 0, top: 105, width: 260, height: 50, background: "#ff3b30", border: "7px solid #222", borderRadius: 25, transform: `rotate(${r}deg)` }} />
          ))}
        </div>
      );
    });

  return (
    <AbsoluteFill style={{ background: "linear-gradient(180deg, #1c2452 0%, #3a4282 55%, #56558c 100%)" }}>
      <AbsoluteFill>
        <ThreeCanvas width={width} height={height} gl={{ antialias: true, alpha: true }}>
          <Escena hechos={hechos} mundo={mundo} lista={lista} fin={fin} />
        </ThreeCanvas>
      </AbsoluteFill>
      {negro > 0 && <AbsoluteFill style={{ background: `rgba(0,0,0,${negro})` }} />}

      {tachas}
      {hechos
        .filter((h) => h.problema)
        .map((h, k) => {
          const p = proyectar(cam, h.donde ?? BOCINAS);
          return <Icono key={k} tipo={h.problema!} t={t} desde={h.t} hasta={Math.min(h.t + 2.6, siguiente(h) + 0.6)} x={Math.max(150, Math.min(930, p.x))} y={Math.max(520, Math.min(1180, p.y))} />;
        })}
      {marcas.map((h, k) => {
        const hueco = marcas.filter((m) => m.t < h.t && siguiente(m) > h.t).length % 2;
        return <Marca key={k} texto={h.marca!} t={t} desde={h.t} hasta={siguiente(h)} hueco={hueco} />;
      })}
      {hechos
        .filter((h) => h.nombre)
        .map((h, k) => (
          <Nombre key={k} texto={h.nombre!} t={t} desde={h.t} hasta={siguiente(h)} />
        ))}
      {t < fin + 0.1 && <Subtitulo tiempos={tiempos} t={t} />}
      {idea.canal && <NotaCanal t={t} desde={fin + 0.05} canal={idea.canal} />}

      {!sinVoz && voz && <Audio src={staticFile(voz)} />}
      <Audio src={staticFile(`comun/musica/${musica}`)} volume={0.06} />
      {efectos.map((e, i) => (
        <Sequence key={i} from={Math.max(0, Math.round(e.t * FPS))} durationInFrames={Math.round((fin + COLA_CANAL) * FPS) + 30}>
          <Audio src={staticFile(`comun/${e.archivo}`)} volume={e.vol} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
