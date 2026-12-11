// MOTOR DE MISTERIO: el mismo estilo «dibujo 3D» de la plantilla (colores pastel, contorno negro, subtítulos
// palabra a palabra, rótulos amarillos, iconos, música y efectos), pero en un escenario de misterio:
// el desierto de Giza de noche, las pirámides, la gente grabando y lo que aparece en el cielo.
// Igual que en las ideas de animales, cada momento pasa cuando la voz dice una palabra.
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

type V3 = [number, number, number];
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const suave = Easing.inOut(Easing.cubic);

export type Pieza = "diamante" | "llamas" | "luces" | "estallido" | "drones" | "paracaidistas" | "papiro" | "circulos" | "alien";
export type Plano = "general" | "piramides" | "gente" | "cielo" | "diamante" | "drones" | "paracaidistas" | "banderas" | "papiro" | "circulos" | "final" | "alien";

export type MomentoMisterio = {
  en: string | [string, number];
  pon?: Pieza;
  quita?: Pieza | Pieza[];
  nombre?: string;
  marca?: string;
  problema?: Problema;
  donde?: V3;
  noche?: boolean;
  camara?: Plano;
};

export type IdeaMisterio = {
  titulo: string;
  subir?: string;
  tags?: string;
  musica?: "alegre" | "tranquilo" | "curioso";
  momentos: MomentoMisterio[];
};

type Hecho = MomentoMisterio & { t: number; k: number };

// ---------------------------------------------------------------- sitios
const CENTRO_DIAMANTE: V3 = [0, 21.5, -26];

// ---------------------------------------------------------------- cámara
export type Toma = { mira: V3; dist: number; elev: number; az: number };
const PLANOS: Record<Plano, Toma> = {
  general: { mira: [0, 10, -20], dist: 46, elev: 6, az: 8 },
  piramides: { mira: [-2, 7, -28], dist: 40, elev: 9, az: -14 },
  gente: { mira: [0, 4.5, 5], dist: 17, elev: 7, az: 16 },
  cielo: { mira: [0, 19, -26], dist: 30, elev: 1, az: -10 },
  diamante: { mira: [0, 21.5, -26], dist: 14, elev: 4, az: 12 },
  drones: { mira: [0, 21, -24], dist: 26, elev: 2, az: -12 },
  paracaidistas: { mira: [0, 16, -14], dist: 34, elev: 5, az: 6 },
  banderas: { mira: [-1, 12, -14], dist: 22, elev: 6, az: -12 },
  papiro: { mira: [-14, 3.4, 4], dist: 10.5, elev: 4, az: 2 },
  circulos: { mira: [0, 26, -36], dist: 36, elev: 0, az: 4 },
  final: { mira: [0, 10, -22], dist: 50, elev: 7, az: -8 },
  alien: { mira: [11, 1.5, 1], dist: 8.5, elev: 8, az: -18 },
};

export const posCamara = (lista: { t: number; toma: Toma }[], t: number) => {
  let k = 0;
  while (k + 1 < lista.length && lista[k + 1].t <= t) k++;
  const b = lista[k];
  const a = lista[Math.max(0, k - 1)];
  const p = k === 0 ? 1 : suave(Math.min(1, (t - b.t) / 1.1));
  const mez = (x: number, y: number) => x + (y - x) * p;
  const mira: V3 = [mez(a.toma.mira[0], b.toma.mira[0]), mez(a.toma.mira[1], b.toma.mira[1]), mez(a.toma.mira[2], b.toma.mira[2])];
  const deriva = Math.min((t - b.t) * 0.025, 0.1); // nunca quieta: se acerca despacio
  const dist = mez(a.toma.dist, b.toma.dist) * (1 - deriva);
  const el = (mez(a.toma.elev, b.toma.elev) * Math.PI) / 180;
  const az = (mez(a.toma.az, b.toma.az) * Math.PI) / 180;
  const pos = new THREE.Vector3(mira[0] + Math.sin(az) * Math.cos(el) * dist, mira[1] + Math.sin(el) * dist, mira[2] + Math.cos(az) * Math.cos(el) * dist);
  return { pos, mira: new THREE.Vector3(...mira) };
};

export const camaraThree = (c: { pos: THREE.Vector3; mira: THREE.Vector3 }) => {
  const cam = new THREE.PerspectiveCamera(38, W / H, 0.1, 500);
  cam.position.copy(c.pos);
  cam.lookAt(c.mira);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  return cam;
};

export const proyectar = (cam: THREE.PerspectiveCamera, p: V3) => {
  const v = new THREE.Vector3(...p).project(cam);
  return { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H };
};

// ---------------------------------------------------------------- piezas del escenario
const brillo = (color: string, opacidad = 1) =>
  new THREE.MeshBasicMaterial({ color, transparent: opacidad < 1, opacity: opacidad, depthWrite: opacidad >= 1, toneMapped: false });
const halo = (color: string, opacidad: number) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity: opacidad, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });

const piramide = (padre: THREE.Object3D, x: number, z: number, lado: number, alto: number) => {
  const geo = new THREE.ConeGeometry(lado / Math.SQRT2, alto, 4, 1);
  const g = pieza(padre, geo, mat("#e6bf7e", true), [x, alto / 2, z], { rot: [0, Math.PI / 4, 0], umbral: 20 });
  // hileras de piedra: líneas finas horizontales
  for (let i = 1; i < 7; i++) {
    const h = (alto * i) / 7;
    const r = (lado / Math.SQRT2) * (1 - h / alto);
    const anillo = new THREE.EdgesGeometry(new THREE.CylinderGeometry(r * 1.002, r * 1.002, 0.001, 4, 1, true), 1);
    const l = new THREE.LineSegments(anillo, new THREE.LineBasicMaterial({ color: "#b8935a" }));
    l.position.set(x, h, z);
    l.rotation.y = Math.PI / 4;
    padre.add(l);
  }
  return g;
};

const esfinge = (padre: THREE.Object3D) => {
  const g = new THREE.Group();
  const piedra = "#dcb478";
  caja(g, [1.6, 1.3, 5], [0, 0.65, 0], piedra, true);
  caja(g, [1.4, 0.5, 1.8], [0, 0.25, 3.3], piedra, true); // patas
  caja(g, [1.2, 1.6, 1.1], [0, 1.9, 2.0], piedra, true); // pecho
  caja(g, [1.0, 1.0, 1.0], [0, 3.0, 2.2], piedra, true); // cabeza
  caja(g, [1.5, 1.2, 0.5], [0, 2.8, 1.75], "#cfa565", true); // tocado
  g.position.set(9, 0, -10);
  g.rotation.y = 0.35;
  padre.add(g);
};

const persona = (padre: THREE.Object3D, i: number, x: number, z: number) => {
  const g = new THREE.Group();
  const camisas = ["#d9655a", "#8fb8d9", "#94c08c", "#f7d774", "#c9a0dc", "#f4a4a0", "#7fae7a", "#e9a06b"];
  const pieles = ["#f1c9a5", "#d9a77c", "#b9835a", "#f6d3b5"];
  const pelos = ["#3b2d26", "#6b4a2f", "#20201f", "#a8743f"];
  cilindro(g, 0.11, 0.11, 0.8, [-0.14, 0.4, 0], "#4a5878");
  cilindro(g, 0.11, 0.11, 0.8, [0.14, 0.4, 0], "#4a5878");
  cilindro(g, 0.3, 0.36, 0.85, [0, 1.22, 0], camisas[i % camisas.length]);
  esfera(g, 0.27, [0, 1.92, 0], pieles[i % pieles.length]);
  esfera(g, 0.285, [0, 1.98, 0.04], pelos[i % pelos.length], [1, 0.75, 1]);
  // brazo levantado con el móvil (mira hacia -z: hacia las pirámides)
  const brazo = new THREE.Group();
  cilindro(brazo, 0.08, 0.08, 0.75, [0, 0.37, 0], camisas[i % camisas.length]);
  brazo.position.set(0.3, 1.5, 0);
  brazo.rotation.set(-2.2, 0, -0.2);
  g.add(brazo);
  const movil = new THREE.Group();
  caja(movil, [0.2, 0.36, 0.04], [0, 0, 0], "#2e3138");
  const pantalla = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.31), brillo("#bfe8ff"));
  pantalla.position.set(0, 0, 0.025);
  movil.add(pantalla);
  movil.position.set(0.36, 2.35, -0.55);
  g.add(movil);
  g.position.set(x, 0, z);
  g.rotation.y = (rnd(i, 3) - 0.5) * 0.4;
  padre.add(g);
  return { g, pantalla: pantalla.material as THREE.MeshBasicMaterial };
};

const dron = (padre: THREE.Object3D) => {
  const g = new THREE.Group();
  caja(g, [0.7, 0.2, 0.7], [0, 0, 0], "#f4f3ee");
  const helices: THREE.Object3D[] = [];
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => {
    caja(g, [0.9, 0.08, 0.1], [a * 0.42, 0.02, b * 0.42], "#7c8188", false, [0, (a * b * Math.PI) / 4, 0]);
    const h = cilindro(g, 0.32, 0.32, 0.03, [a * 0.72, 0.14, b * 0.72], "#b9c3cc", { lados: 18 });
    helices.push(h);
  });
  const luz = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), brillo("#ff5a4f"));
  luz.position.set(0, -0.14, 0.36);
  const luz2 = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), brillo("#6dff8a"));
  luz2.position.set(0, -0.14, -0.36);
  g.add(luz, luz2);
  g.visible = false;
  padre.add(g);
  return { g, helices };
};

const texturaBandera = () => {
  const c = document.createElement("canvas");
  c.width = 120;
  c.height = 80;
  const x = c.getContext("2d")!;
  x.fillStyle = "#ce1126";
  x.fillRect(0, 0, 120, 27);
  x.fillStyle = "#ffffff";
  x.fillRect(0, 27, 120, 26);
  x.fillStyle = "#222";
  x.fillRect(0, 53, 120, 27);
  x.fillStyle = "#c09300";
  x.beginPath();
  x.arc(60, 40, 8, 0, Math.PI * 2);
  x.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

const paracaidista = (padre: THREE.Object3D, i: number, bandera: THREE.Texture) => {
  const g = new THREE.Group();
  const colores = ["#d9655a", "#f7d774", "#8fb8d9", "#94c08c", "#f4a4a0"];
  const vela = new THREE.SphereGeometry(2.2, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2.4);
  pieza(g, vela, mat(colores[i % colores.length]), [0, 3.4, 0], { esc: [1.25, 0.6, 1], umbral: 50 });
  const cuerdas = new THREE.BufferGeometry().setFromPoints(
    [[-2.2, 0], [2.2, 0], [0, -1.6], [0, 1.6]].flatMap(([a, b]) => [new THREE.Vector3(a * 1.1, 3.6, b), new THREE.Vector3(0, 1.2, 0)]),
  );
  g.add(new THREE.LineSegments(cuerdas, new THREE.LineBasicMaterial({ color: "#2a2a2e" })));
  cilindro(g, 0.22, 0.26, 0.8, [0, 0.8, 0], "#3d4a66");
  esfera(g, 0.22, [0, 1.38, 0], "#f1c9a5");
  cilindro(g, 0.08, 0.08, 0.7, [-0.12, 0.1, 0], "#3d4a66");
  cilindro(g, 0.08, 0.08, 0.7, [0.12, 0.1, 0], "#3d4a66");
  const tela = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.2, 8, 1), new THREE.MeshBasicMaterial({ map: bandera, side: THREE.DoubleSide }));
  tela.position.set(0.95, -0.7, 0);
  const marco = aristas(new THREE.PlaneGeometry(1.8, 1.2), 1);
  marco.position.copy(tela.position);
  const banderaG = new THREE.Group();
  banderaG.add(tela, marco);
  g.add(banderaG);
  g.visible = false;
  padre.add(g);
  return { g, bandera: banderaG };
};

const texturaPapiro = () => {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 330;
  const x = c.getContext("2d")!;
  x.fillStyle = "#ecd59e";
  x.fillRect(0, 0, 512, 330);
  let s = 11;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 90; i++) {
    x.strokeStyle = `rgba(150,110,60,${0.08 + r() * 0.12})`;
    x.lineWidth = 1 + r() * 2;
    const y = r() * 330;
    x.beginPath();
    x.moveTo(0, y);
    x.lineTo(512, y + (r() - 0.5) * 6);
    x.stroke();
  }
  // columnas de «jeroglíficos»
  x.strokeStyle = "#5a4630";
  x.fillStyle = "#5a4630";
  x.lineWidth = 4;
  for (let col = 0; col < 5; col++) {
    for (let fila = 0; fila < 6; fila++) {
      const cx = 40 + col * 42;
      const cy = 40 + fila * 46;
      const k = Math.floor(r() * 4);
      x.beginPath();
      if (k === 0) x.arc(cx, cy, 9, 0, Math.PI * 2);
      else if (k === 1) {
        x.moveTo(cx - 10, cy + 10);
        x.lineTo(cx, cy - 10);
        x.lineTo(cx + 10, cy + 10);
        x.closePath();
      } else if (k === 2) {
        x.moveTo(cx, cy - 12);
        x.lineTo(cx, cy + 12);
        x.moveTo(cx - 9, cy - 4);
        x.lineTo(cx + 9, cy - 4);
      } else {
        x.moveTo(cx - 10, cy + 6);
        x.quadraticCurveTo(cx, cy - 16, cx + 10, cy + 6);
      }
      x.stroke();
    }
  }
  // los círculos de fuego en el cielo
  [[340, 90, 34], [430, 150, 26], [360, 230, 30]].forEach(([cx, cy, rr]) => {
    x.strokeStyle = "#e0662e";
    x.lineWidth = 10;
    x.beginPath();
    x.arc(cx, cy, rr, 0, Math.PI * 2);
    x.stroke();
    x.strokeStyle = "#f7b733";
    x.lineWidth = 4;
    x.beginPath();
    x.arc(cx, cy, rr + 9, 0, Math.PI * 2);
    x.stroke();
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

const papiro = (padre: THREE.Object3D) => {
  const g = new THREE.Group();
  const hoja = new THREE.PlaneGeometry(4.4, 2.84);
  const m = new THREE.Mesh(hoja, new THREE.MeshBasicMaterial({ map: texturaPapiro(), side: THREE.DoubleSide, toneMapped: false }));
  g.add(m, aristas(hoja, 1));
  cilindro(g, 0.17, 0.17, 3.1, [-2.25, 0, 0], "#d7b977");
  cilindro(g, 0.17, 0.17, 3.1, [2.25, 0, 0], "#d7b977");
  g.position.set(-14, 3.1, 4);
  g.visible = false;
  padre.add(g);
  return g;
};

export const alien = (padre: THREE.Object3D) => {
  const g = new THREE.Group();
  const verde = "#9fdc7c";
  cilindro(g, 0.28, 0.38, 0.8, [0, 0.55, 0], verde);
  cilindro(g, 0.1, 0.1, 0.4, [-0.15, 0.1, 0], verde);
  cilindro(g, 0.1, 0.1, 0.4, [0.15, 0.1, 0], verde);
  esfera(g, 0.62, [0, 1.55, 0], verde, [1, 1.12, 0.95]);
  const ojo = new THREE.SphereGeometry(0.19, 18, 12);
  [-1, 1].forEach((s) => {
    const o = new THREE.Mesh(ojo, new THREE.MeshBasicMaterial({ color: "#1d1d22" }));
    o.scale.set(1, 1.5, 0.6);
    o.position.set(s * 0.24, 1.55, 0.5);
    o.rotation.z = s * 0.4;
    g.add(o);
    const brilloOjo = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
    brilloOjo.position.set(s * 0.21, 1.66, 0.6);
    g.add(brilloOjo);
  });
  cilindro(g, 0.03, 0.03, 0.5, [0, 2.4, 0], verde);
  esfera(g, 0.1, [0, 2.68, 0], "#f7d774");
  const brazoI = new THREE.Group();
  cilindro(brazoI, 0.08, 0.08, 0.6, [0, -0.3, 0], verde);
  brazoI.position.set(-0.34, 0.85, 0);
  brazoI.rotation.z = -0.5;
  const brazoD = new THREE.Group();
  cilindro(brazoD, 0.08, 0.08, 0.6, [0, 0.3, 0], verde);
  brazoD.position.set(0.34, 0.85, 0);
  g.add(brazoI, brazoD);
  g.position.set(11, 0, 1);
  g.rotation.y = -0.3;
  g.visible = false;
  padre.add(g);
  return { g, brazo: brazoD };
};

// ---------------------------------------------------------------- el mundo
type Mundo = ReturnType<typeof crearMundo>;

const crearMundo = () => {
  const raiz = new THREE.Group();
  // suelo de arena
  const sueloGeo = new THREE.PlaneGeometry(500, 500);
  const arena = mat("#ead19c", true);
  (arena.map as THREE.Texture).repeat.set(60, 60);
  const suelo = new THREE.Mesh(sueloGeo, arena);
  suelo.rotation.x = -Math.PI / 2;
  raiz.add(suelo);
  // dunas lejanas
  for (let i = 0; i < 7; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), mat("#e2c48c"));
    d.scale.set(18 + rnd(i, 1) * 16, 3 + rnd(i, 2) * 3, 10);
    d.position.set(-90 + i * 30, -0.5, -95 - rnd(i, 3) * 20);
    raiz.add(d);
  }
  piramide(raiz, 0, -30, 22, 14);
  piramide(raiz, -19, -40, 20, 13);
  piramide(raiz, 15, -24, 11, 7);
  esfinge(raiz);
  // estrellas
  const estrellas = new THREE.Group();
  const geoE = new THREE.SphereGeometry(0.35, 6, 4);
  const matE = brillo("#fff8dc");
  for (let i = 0; i < 220; i++) {
    const a = rnd(i, 7) * Math.PI * 2;
    const e = 0.08 + rnd(i, 8) * 1.3;
    const R = 200;
    const m = new THREE.Mesh(geoE, matE);
    m.position.set(Math.cos(a) * Math.cos(e) * R, Math.sin(e) * R, Math.sin(a) * Math.cos(e) * R - 20);
    m.scale.setScalar(0.6 + rnd(i, 9) * 1.2);
    estrellas.add(m);
  }
  const luna = new THREE.Mesh(new THREE.SphereGeometry(5, 24, 16), brillo("#fff3c4"));
  luna.position.set(-70, 85, -150);
  estrellas.add(luna);
  raiz.add(estrellas);
  // la gente grabando
  const gente = Array.from({ length: 9 }, (_, i) => {
    const x = (i - 4) * 1.25 + (rnd(i, 1) - 0.5) * 0.5;
    const z = 7 + (i % 3) * 1.1 + rnd(i, 2) * 0.6;
    return persona(raiz, i, x, z);
  });
  // el diamante de luz
  const diamante = new THREE.Group();
  const geoD = new THREE.OctahedronGeometry(1.6, 0);
  diamante.add(new THREE.Mesh(geoD, brillo("#fff3a6")), aristas(geoD, 1));
  const haloD = new THREE.Mesh(new THREE.SphereGeometry(2.5, 24, 16), halo("#ffc94a", 0.08));
  const haloD2 = new THREE.Mesh(new THREE.SphereGeometry(3.6, 24, 16), halo("#ffb13b", 0.0));
  diamante.add(haloD, haloD2);
  diamante.position.set(...CENTRO_DIAMANTE);
  diamante.visible = false;
  raiz.add(diamante);
  // llamas alrededor del diamante
  const llamas = new THREE.Group();
  const geoLl = new THREE.ConeGeometry(0.55, 2.2, 10);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const ll = new THREE.Group();
    const fuera = new THREE.Mesh(geoLl, brillo("#ff8a3d"));
    const dentroLl = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.4, 8), brillo("#ffd84d"));
    dentroLl.position.y = -0.3;
    ll.add(fuera, dentroLl, casco(geoLl, 0.05));
    ll.position.set(Math.cos(a) * 1.4, 0.3 + Math.sin(a * 3) * 0.4, Math.sin(a) * 1.4);
    ll.rotation.z = -Math.cos(a) * 0.6;
    ll.rotation.x = Math.sin(a) * 0.6;
    llamas.add(ll);
  }
  llamas.position.set(...CENTRO_DIAMANTE);
  llamas.visible = false;
  raiz.add(llamas);
  // luces pequeñas (salen del diamante y luego se van volando)
  const geoL = new THREE.SphereGeometry(0.28, 12, 8);
  const luces = Array.from({ length: 34 }, (_, i) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geoL, brillo(i % 3 === 0 ? "#ffd75e" : "#fff4b0")), casco(geoL, 0.12));
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 8), halo("#ffc94a", 0.28));
    g.add(h);
    g.visible = false;
    raiz.add(g);
    const a = rnd(i, 31) * Math.PI * 2;
    const b = (rnd(i, 32) - 0.5) * 1.6;
    const dir = new THREE.Vector3(Math.cos(a) * Math.cos(b), Math.sin(b) * 0.7, Math.sin(a) * Math.cos(b) * 0.6);
    return { g, dir, r: 2.6 + rnd(i, 33) * 4.5, sale: i < 24 };
  });
  const luzPunto = new THREE.PointLight("#ffe7a0", 0, 0, 0);
  luzPunto.position.set(...CENTRO_DIAMANTE);
  raiz.add(luzPunto);
  // drones
  const drones = Array.from({ length: 5 }, () => dron(raiz));
  // paracaidistas con banderas
  const tex = texturaBandera();
  const paracas = Array.from({ length: 4 }, (_, i) => paracaidista(raiz, i, tex));
  // círculos de fuego
  const circulos = [[-4.5, 23, -34], [4.5, 27.5, -36], [-1.5, 32.5, -40]].map(([x, y, z], i) => {
    const g = new THREE.Group();
    const geoT = new THREE.TorusGeometry(2.6, 0.42, 10, 40);
    g.add(new THREE.Mesh(geoT, brillo("#ff7a33")), casco(geoT, 0.06));
    const t2 = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.18, 8, 40), brillo("#ffd84d"));
    t2.position.z = 0.3;
    g.add(t2, new THREE.Mesh(new THREE.SphereGeometry(4, 16, 12), halo("#ff9a4a", 0.15)));
    g.position.set(x, y, z);
    g.visible = false;
    g.userData.i = i;
    raiz.add(g);
    return g;
  });
  const pap = papiro(raiz);
  const ext = alien(raiz);
  return { raiz, estrellas, gente, diamante, llamas, luces, luzPunto, drones, paracas, circulos, pap, ext };
};

// ---------------------------------------------------------------- cuándo está cada pieza
type Tramo = { ini: number; fin: number };
const tramos = (hechos: Hecho[], pieza: Pieza, finVideo: number): Tramo[] => {
  const out: Tramo[] = [];
  for (const h of hechos) {
    const q = Array.isArray(h.quita) ? h.quita : h.quita ? [h.quita] : [];
    if (q.includes(pieza) && out.length && out[out.length - 1].fin === Infinity) out[out.length - 1].fin = h.t;
    if (h.pon === pieza) out.push({ ini: h.t, fin: Infinity });
  }
  return out.map((x) => ({ ...x, fin: x.fin === Infinity ? finVideo + 5 : x.fin }));
};
const tramoEn = (ts: Tramo[], t: number, cola = 0.4) => ts.find((x) => t >= x.ini - 0.1 && t <= x.fin + cola);

const nocheEn = (hechos: Hecho[], t: number) => {
  let v = 1;
  let desde = -99;
  let antes = 1;
  for (const h of hechos) {
    if (h.t > t) break;
    if (h.noche !== undefined) {
      antes = v;
      v = h.noche ? 1 : 0;
      desde = h.t;
    }
  }
  return antes + (v - antes) * interpolate(t, [desde - 0.15, desde + 0.5], [0, 1], clamp);
};

const aparece = (t: number, tr: Tramo, dur = 0.5) =>
  Math.min(
    interpolate(t, [tr.ini - 0.1, tr.ini + dur], [0, 1], { ...clamp, easing: Easing.out(Easing.back(1.6)) }),
    interpolate(t, [tr.fin, tr.fin + 0.4], [1, 0], clamp),
  );

const Escena: React.FC<{ hechos: Hecho[]; mundo: Mundo; lista: { t: number; toma: Toma }[]; fin: number }> = ({ hechos, mundo, lista, fin }) => {
  const f = useCurrentFrame();
  const t = f / FPS;
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const c = posCamara(lista, t);
  useLayoutEffect(() => {
    camera.fov = 38;
    camera.near = 0.1;
    camera.far = 500;
    camera.position.copy(c.pos);
    camera.lookAt(c.mira);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  });
  const noche = nocheEn(hechos, t);
  const T = useMemo(
    () => ({
      diamante: tramos(hechos, "diamante", fin),
      llamas: tramos(hechos, "llamas", fin),
      luces: tramos(hechos, "luces", fin),
      estallido: tramos(hechos, "estallido", fin),
      drones: tramos(hechos, "drones", fin),
      paracaidistas: tramos(hechos, "paracaidistas", fin),
      papiro: tramos(hechos, "papiro", fin),
      circulos: tramos(hechos, "circulos", fin),
      alien: tramos(hechos, "alien", fin),
    }),
    [hechos, fin],
  );
  const { estrellas, gente, diamante, llamas, luces, luzPunto, drones, paracas, circulos, pap, ext } = mundo;

  estrellas.visible = noche > 0.3;

  // el diamante: quieto, girando despacio y latiendo
  const trD = tramoEn(T.diamante, t, 0.35);
  const kD = trD ? aparece(t, trD, 0.6) : 0;
  diamante.visible = kD > 0.001;
  const late = 1 + Math.sin(t * 5) * 0.04;
  diamante.scale.set(kD * late, kD * 1.35 * late, kD * late);
  diamante.rotation.y = t * 0.6;
  luzPunto.intensity = kD * 1.4;
  gente.forEach((p, i) => p.pantalla.color.set(kD > 0.5 ? (Math.sin(t * 6 + i) > -0.2 ? "#fff3b8" : "#ffe08a") : "#9fc7e6"));

  // llamas
  const trL = tramoEn(T.llamas, t, 0.3);
  const kL = trL ? aparece(t, trL, 0.4) : 0;
  llamas.visible = kL > 0.001;
  llamas.scale.setScalar(kL);
  llamas.rotation.y = t * 1.3;
  llamas.children.forEach((ll, i) => ll.scale.set(1, 0.75 + Math.abs(Math.sin(t * 9 + i * 1.7)) * 0.6, 1));

  // luces: salen del diamante, flotan alrededor y, con el estallido, se van volando
  const trLu = T.luces[0];
  const trE = T.estallido[0];
  luces.forEach((l, i) => {
    const sale = l.sale && trLu ? Math.min(1, Math.max(0, (t - trLu.ini - i * 0.09) / 1.2)) : 0;
    const vuela = trE ? Math.max(0, t - trE.ini - rnd(i, 40) * 0.25) : 0;
    const enEstallido = trE && t >= trE.ini - 0.05;
    let visible = sale > 0 || (enEstallido && !l.sale);
    if (!l.sale && enEstallido) visible = true;
    const p = new THREE.Vector3(...CENTRO_DIAMANTE);
    const r = l.sale ? l.r * suave(sale) : 0;
    p.addScaledVector(l.dir, r);
    p.y += Math.sin(t * 1.6 + i) * 0.25 * sale;
    if (enEstallido) {
      // se reparten hacia fuera y se alejan hacia la derecha y hacia arriba
      p.addScaledVector(l.dir, vuela * (3.5 + rnd(i, 41) * 3));
      p.x += vuela * vuela * (1.2 + rnd(i, 42));
      p.y += vuela * (0.8 + rnd(i, 43) * 1.4);
      p.z -= vuela * vuela * 1.5;
    }
    const desvanece = enEstallido ? interpolate(vuela, [3.5, 5.5], [1, 0], clamp) : 1;
    const nace = !l.sale && enEstallido ? interpolate(t, [trE!.ini - 0.05, trE!.ini + 0.15], [0, 1], clamp) : 1;
    const k = (l.sale ? Math.min(1, sale * 3) : nace) * desvanece;
    l.g.visible = visible && k > 0.01;
    l.g.position.copy(p);
    l.g.scale.setScalar(Math.max(0.001, k) * (0.85 + Math.sin(t * 7 + i * 2.3) * 0.15));
  });

  // drones: en formación junto al sitio del diamante, con un pequeño balanceo
  const trDr = tramoEn(T.drones, t, 0.35);
  const kDr = trDr ? aparece(t, trDr, 0.5) : 0;
  drones.forEach((d, i) => {
    d.g.visible = kDr > 0.001;
    if (!d.g.visible) return;
    const a = (i / drones.length) * Math.PI * 2 + t * 0.4;
    d.g.position.set(CENTRO_DIAMANTE[0] + Math.cos(a) * 4.2, CENTRO_DIAMANTE[1] - 1 + Math.sin(t * 2 + i) * 0.4, CENTRO_DIAMANTE[2] + 2 + Math.sin(a) * 2.2);
    d.g.scale.setScalar(2.0 * kDr);
    d.g.rotation.set(Math.sin(t * 2.3 + i) * 0.12, a, Math.cos(t * 2 + i) * 0.12);
    d.helices.forEach((h, k) => (h.rotation.y = t * 40 + k));
  });

  // paracaidistas: bajan despacio con la bandera ondeando
  const trP = tramoEn(T.paracaidistas, t, 0.35);
  const kP = trP ? aparece(t, trP, 0.5) : 0;
  paracas.forEach((p, i) => {
    p.g.visible = kP > 0.001;
    if (!p.g.visible || !trP) return;
    const s = t - trP.ini;
    p.g.position.set(-7.5 + i * 5 + Math.sin(s * 0.8 + i) * 0.6, 21 - s * 1.6 - i * 1.3, -14 - (i % 2) * 4);
    p.g.rotation.z = Math.sin(s * 1.4 + i) * 0.12;
    p.g.rotation.y = Math.sin(s * 0.5 + i) * 0.3;
    p.g.scale.setScalar(kP);
    p.bandera.rotation.y = Math.sin(s * 4 + i) * 0.35;
  });

  // papiro
  const trPa = tramoEn(T.papiro, t, 0.45);
  const kPa = trPa ? aparece(t, trPa, 0.55) : 0;
  pap.visible = kPa > 0.001;
  pap.scale.setScalar(Math.max(0.001, kPa));
  pap.position.y = 3.1 + Math.sin(t * 1.5) * 0.08;
  pap.rotation.y = Math.sin(t * 0.7) * 0.08;

  // círculos de fuego
  const trC = tramoEn(T.circulos, t, 0.4);
  circulos.forEach((g, i) => {
    const k = trC ? aparece(t - i * 0.35, trC, 0.5) : 0;
    g.visible = k > 0.001;
    g.scale.setScalar(Math.max(0.001, k) * (1 + Math.sin(t * 6 + i) * 0.05));
    g.rotation.z = t * (0.8 + i * 0.3);
  });

  // extraterrestre saludando
  const trA = tramoEn(T.alien, t, 0.4);
  const kA = trA ? aparece(t, trA, 0.5) : 0;
  ext.g.visible = kA > 0.001;
  ext.g.scale.setScalar(Math.max(0.001, kA));
  ext.brazo.rotation.z = -0.4 + Math.sin(t * 8) * 0.5;
  ext.g.position.y = Math.abs(Math.sin(t * 3)) * 0.08;

  return (
    <>
      <ambientLight intensity={2.0 - noche * 0.55} color={noche > 0.5 ? "#c9d3ff" : "#ffffff"} />
      <directionalLight position={[6, 12, 8]} intensity={1.1 - noche * 0.5} color={noche > 0.5 ? "#b8c6ff" : "#ffffff"} />
      <primitive object={mundo.raiz} />
    </>
  );
};

// ---------------------------------------------------------------- textos (los mismos que en los shorts de animales)
const contorno = (px: number) => ({ WebkitTextStroke: `${px}px #222`, paintOrder: "stroke fill" as const });

export const Subtitulo: React.FC<{ tiempos: Tiempos; t: number }> = ({ tiempos, t }) => {
  const ps = tiempos.palabras;
  let k = -1;
  for (let i = 0; i < ps.length; i++) if (ps[i].ini <= t) k = i;
  if (k < 0 || t > ps[k].fin + 0.6) return null;
  const txt = ps[k].p.replace(/[,;:¿?¡!…"«»]/g, "").replace(/\.$/, "").toLowerCase();
  const s = interpolate(t - ps[k].ini, [0, 0.08], [0.85, 1], clamp);
  return (
    <div style={{ position: "absolute", top: 1360, width: "100%", textAlign: "center", fontFamily: FUENTE, fontWeight: 600, fontSize: 66, color: "white", ...contorno(7), transform: `scale(${s})` }}>
      {txt}
    </div>
  );
};

const ARTICULOS = ["el", "la", "los", "las", "un", "una", "unos", "unas"];

export const Nombre: React.FC<{ texto: string; t: number; desde: number; hasta: number }> = ({ texto, t, desde, hasta }) => {
  if (t < desde || t > hasta) return null;
  const palabras = texto.trim().split(/\s+/);
  const art = ARTICULOS.includes(palabras[0].toLowerCase()) ? palabras.shift()! : "";
  const resto = palabras.join(" ");
  const s = interpolate(t, [desde, desde + 0.3], [0.3, 1], { ...clamp, easing: Easing.out(Easing.back(2.2)) }) * interpolate(t, [hasta - 0.2, hasta], [1, 0], clamp);
  const tam = resto.length > 16 ? 76 : 92;
  return (
    <div style={{ position: "absolute", left: 540, top: 420, width: 980, transform: `translate(-50%,-50%) scale(${s})`, textAlign: "center", fontFamily: FUENTE, fontWeight: 800, lineHeight: 0.95, ...contorno(10) }}>
      {art && <div style={{ fontSize: 46, color: "white" }}>{art}</div>}
      <div style={{ fontSize: tam, color: "#ffc531" }}>{resto}</div>
    </div>
  );
};

export const Marca: React.FC<{ texto: string; t: number; desde: number; hasta: number; hueco: number }> = ({ texto, t, desde, hasta, hueco }) => {
  if (t < desde || t > hasta) return null;
  const s = interpolate(t, [desde, desde + 0.27], [0.3, 1], { ...clamp, easing: Easing.out(Easing.back(2)) }) * interpolate(t, [hasta - 0.2, hasta], [1, 0], clamp);
  const y = hueco === 0 ? 235 : 320; // centrado arriba; si coinciden dos datos, uno debajo del otro
  return (
    <div style={{ position: "absolute", left: 540, top: y, transform: `translate(-50%,-50%) scale(${s})`, textAlign: "center", fontFamily: FUENTE, fontWeight: 800, fontSize: 74, color: "#ffc531", whiteSpace: "nowrap", ...contorno(9) }}>
      {texto}
    </div>
  );
};

// ---------------------------------------------------------------- el short
const MUSICAS = { alegre: "alegre.mp3", tranquilo: "tranquilo.mp3", curioso: "curioso.mp3" };

export const ShortMisterio: React.FC<{ idea: IdeaMisterio; tiempos: Tiempos; sinVoz?: boolean; voz?: string }> = ({ idea, tiempos, sinVoz, voz }) => {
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
    const l: { t: number; toma: Toma }[] = [{ t: 0, toma: PLANOS.general }];
    for (const h of hechos) {
      if (!h.camara) continue;
      const tt = h.t - 0.25;
      while (l.length > 1 && tt - l[l.length - 1].t < 1.2) l.pop();
      if (tt <= 0.05) l[0] = { t: 0, toma: PLANOS[h.camara] };
      else l.push({ t: tt, toma: PLANOS[h.camara] });
    }
    return l;
  }, [hechos]);
  const cam = camaraThree(posCamara(lista, t));
  const noche = nocheEn(hechos, t);

  const siguiente = (h: Hecho) => {
    const s = hechos.find((x) => x.t > h.t + 0.4 && (x.nombre || x.pon || x.problema || x.marca || x.camara));
    return Math.min(h.t + 2.8, (s?.t ?? fin + 0.9) - 0.05);
  };
  const marcas = hechos.filter((h) => h.marca);
  const efectos: { t: number; archivo: string; vol: number }[] = [];
  hechos.forEach((h) => {
    if (h.pon) efectos.push({ t: h.t - 0.15, archivo: "whoosh.wav", vol: 0.3 });
    if (h.nombre) efectos.push({ t: h.t, archivo: "pop.wav", vol: 0.45 });
    if (h.pon === "estallido") efectos.push({ t: h.t, archivo: "crack.wav", vol: 0.4 });
  });
  const musica = MUSICAS[idea.musica ?? "curioso"];

  // el cielo: noche azul con degradado, o tarde clara
  const mezcla = (a: string, b: string, k: number) => {
    const A = new THREE.Color(a);
    const B = new THREE.Color(b);
    return "#" + A.lerp(B, k).getHexString();
  };
  const arriba = mezcla("#9ed2ec", "#26305e", noche);
  const abajo = mezcla("#f6dfb0", "#56558c", noche);

  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, ${arriba} 0%, ${abajo} 62%, ${abajo} 100%)` }}>
      <AbsoluteFill style={{ filter: "saturate(0.95)" }}>
        <ThreeCanvas width={width} height={height} gl={{ antialias: true, alpha: true }}>
          <Escena hechos={hechos} mundo={mundo} lista={lista} fin={fin} />
        </ThreeCanvas>
      </AbsoluteFill>

      {hechos
        .filter((h) => h.problema)
        .map((h, k) => {
          const p = proyectar(cam, h.donde ?? CENTRO_DIAMANTE);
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
      <Subtitulo tiempos={tiempos} t={t} />

      {!sinVoz && voz && <Audio src={staticFile(voz)} />}
      <Audio src={staticFile(`comun/musica/${musica}`)} volume={0.06} />
      {efectos.map((e, i) => (
        <Sequence key={i} from={Math.max(0, Math.round(e.t * FPS))} durationInFrames={Math.round(fin * FPS) + 30}>
          <Audio src={staticFile(`comun/${e.archivo}`)} volume={e.vol} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
