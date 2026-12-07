// MOTOR DE CONSTRUCCIÓN: la Gran Pirámide de Keops se construye pieza a pieza junto al Nilo, con el mismo estilo
// «dibujo 3D» de la plantilla (colores pastel, contorno negro, subtítulos, rótulos amarillos, iconos, música).
// Cada momento pasa cuando la voz dice una palabra, igual que en las ideas de animales.
import React, { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, Audio, Easing, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FPS, aristas, caja, cilindro, esfera, mat, pieza, rnd } from "../motor/estilo";
import { Tiempos, momentoEn } from "../motor/voz";
import { Icono } from "../motor/iconos";
import { Problema } from "../motor/idea";
import { cargarFuente } from "../motor/fuentes";
import { Marca, Nombre, Subtitulo, Toma, camaraThree, posCamara, proyectar } from "../misterio/Misterio";
import { andar, crearHumano, posturaSenalar, posturaSujetar, posturaTirar } from "./humano";

type V3 = [number, number, number];
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const suave = Easing.inOut(Easing.cubic);
const rebote = Easing.out(Easing.back(1.6));

export type PiezaPiramide = "keops" | "monton" | "base" | "trineo" | "agua" | "rampa" | "camara" | "barca" | "descarga" | "flechas" | "revestimiento";
export type PlanoPiramide = "general" | "keops" | "obra" | "nilo" | "trineo" | "obreros" | "rampa" | "corte" | "descarga" | "final";

export type MomentoPiramide = {
  en: string | [string, number];
  pon?: PiezaPiramide;
  quita?: PiezaPiramide | PiezaPiramide[];
  nombre?: string;
  marca?: string;
  problema?: Problema;
  donde?: V3;
  camara?: PlanoPiramide;
  capas?: number; // cuántas capas de bloques hay en este momento (la pirámide sube poco a poco hasta aquí)
  corte?: boolean; // quita la mitad de delante para ver por dentro
  hunde?: boolean; // el montón de piedras se hunde y se tuerce
  atardecer?: boolean;
};

export type IdeaPiramide = {
  titulo: string;
  subir?: string;
  tags?: string;
  musica?: "alegre" | "tranquilo" | "curioso";
  momentos: MomentoPiramide[];
};

type Hecho = MomentoPiramide & { t: number; k: number };

// ---------------------------------------------------------------- medidas
const S = 10; // lado de la base
const ALTO = 6.35; // alto (proporción real de Keops: 146 m de alto, 230 m de lado)
const N = 10; // capas de bloques
const H = ALTO / N;
const medio = (y: number) => (S / 2) * (1 - y / ALTO); // medio lado a la altura y
const PIEDRA = "#e3bf83";
const PIEDRA2 = "#d9b06f";
const GRANITO = "#c7655a";
const Z_CAMARA = 0.5;
const Y_CAMARA = 1.85;

// ---------------------------------------------------------------- cámara
const PLANOS: Record<PlanoPiramide, Toma> = {
  general: { mira: [0, 3, -4], dist: 38, elev: 12, az: 24 },
  keops: { mira: [-7, 2.2, 8], dist: 7, elev: 6, az: 18 },
  obra: { mira: [0, 2.2, 0], dist: 24, elev: 18, az: 30 },
  nilo: { mira: [-6, 0.8, -20], dist: 20, elev: 10, az: 12 },
  trineo: { mira: [13, 0.9, 7], dist: 12, elev: 13, az: 32 },
  obreros: { mira: [11.5, 1.1, 7], dist: 7.5, elev: 9, az: 38 },
  rampa: { mira: [9, 2.2, 0], dist: 22, elev: 12, az: 52 },
  corte: { mira: [0, 2.2, Z_CAMARA], dist: 10, elev: 7, az: 6 },
  descarga: { mira: [0, 3.0, Z_CAMARA], dist: 10, elev: 5, az: 8 },
  final: { mira: [0, 3, -2], dist: 32, elev: 9, az: -22 },
};

// ---------------------------------------------------------------- personas (proporciones humanas: ver humano.ts)
const PIELES = ["#b47a52", "#a56c45", "#c08a60", "#9c6440"];

const egipcio = (padre: THREE.Object3D, i: number) => {
  const h = crearHumano({ piel: PIELES[i % PIELES.length], pelo: "#1d1a18" });
  padre.add(h.g);
  return h;
};

const faraon = (padre: THREE.Object3D) => {
  const h = crearHumano({ piel: "#b47a52", faraon: true });
  posturaSenalar(h);
  // cayado dorado en la mano izquierda
  const cayado = new THREE.Group();
  cilindro(cayado, 0.025, 0.025, 0.9, [0, -0.1, 0], "#f0c541", { lados: 8 });
  const gancho = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.022, 8, 16, Math.PI * 1.2), mat("#f0c541"));
  gancho.position.set(0.08, 0.35, 0);
  cayado.add(gancho);
  cayado.position.set(0, -0.06, 0.03);
  cayado.rotation.x = 1.1;
  h.brazos[0].mano.add(cayado);
  h.g.scale.setScalar(1.45);
  h.g.position.set(-7, 0, 8);
  h.g.rotation.y = 0.5;
  padre.add(h.g);
  return h.g;
};

const palmera = (padre: THREE.Object3D, x: number, z: number, s: number) => {
  const g = new THREE.Group();
  cilindro(g, 0.12, 0.2, 3.4, [0, 1.7, 0], C.maderaOscura, { lados: 10, rot: [0, 0, 0.08] });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const h = new THREE.Group();
    esfera(h, 0.6, [0.6, 0, 0], i % 2 ? C.verde : C.verdeOscuro, [1.5, 0.12, 0.35], 0.05);
    h.position.set(0.15, 3.4, 0);
    h.rotation.set(0, a, -0.35);
    g.add(h);
  }
  g.position.set(x, 0, z);
  g.scale.setScalar(s);
  padre.add(g);
};

const barca = (padre: THREE.Object3D, carga: boolean) => {
  const g = new THREE.Group();
  const casco = new THREE.CylinderGeometry(0.7, 0.7, 4.2, 20, 1, false, 0, Math.PI);
  pieza(g, casco, "#b68457", [0, 0.6, 0], { rot: [0, 0, Math.PI / 2], esc: [1, 1, 0.8], umbral: 40 });
  caja(g, [4.0, 0.08, 1.0], [0, 0.6, 0], "#c99c6b", true);
  cilindro(g, 0.06, 0.06, 3.6, [0.3, 2.4, 0], C.maderaOscura, { lados: 8 });
  const vela = new THREE.BufferGeometry();
  vela.setAttribute("position", new THREE.Float32BufferAttribute([0.35, 4.1, 0, 0.35, 0.9, 0, 2.2, 0.9, 0], 3));
  vela.computeVertexNormals();
  const mv = new THREE.Mesh(vela, new THREE.MeshToonMaterial({ color: "#f6f3ea", side: THREE.DoubleSide }));
  g.add(mv, aristas(vela, 1));
  if (carga) caja(g, [1.4, 0.7, 0.8], [-0.9, 1.0, 0], GRANITO, true);
  padre.add(g);
  return g;
};


// ---------------------------------------------------------------- el ambiente: que el fondo no se vea vacío
type Paseante = { h: ReturnType<typeof crearHumano>; desde: V3; hasta: V3; vel: number; fase: number; tipo: "anda" | "pica" | "quieto" };

const casaAdobe = (padre: THREE.Object3D, x: number, z: number, an: number, fo: number, al: number, rot: number) => {
  const g = new THREE.Group();
  const adobe = rnd(x, z) > 0.5 ? "#c9a47a" : "#d4b087";
  caja(g, [an, al, fo], [0, al / 2, 0], adobe, true);
  caja(g, [an + 0.15, 0.14, fo + 0.15], [0, al + 0.07, 0], "#b48a5f", true); // tejado plano
  caja(g, [0.5, 0.9, 0.05], [an * 0.2, 0.45, fo / 2 + 0.01], "#5b4030"); // puerta
  caja(g, [0.35, 0.25, 0.05], [-an * 0.25, al * 0.65, fo / 2 + 0.01], "#5b4030"); // ventanita
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  padre.add(g);
};

const crearAmbiente = (raiz: THREE.Group) => {
  // pirámides más antiguas a lo lejos (ya existían): la escalonada de Djoser y la acodada de Seneferu
  const lejos = new THREE.Group();
  for (let i = 0; i < 6; i++) caja(lejos, [16 - i * 2.4, 2.2, 13 - i * 2], [0, 1.1 + i * 2.2, 0], "#e0c08e", true);
  lejos.position.set(-95, 0, -125);
  raiz.add(lejos);
  const acodada = new THREE.Group();
  pieza(acodada, new THREE.CylinderGeometry(6, 13, 9, 4, 1), mat("#dcc39a", true), [0, 4.5, 0], { rot: [0, Math.PI / 4, 0], umbral: 20 });
  pieza(acodada, new THREE.ConeGeometry(6, 6.5, 4, 1), mat("#dcc39a", true), [0, 12.25, 0], { rot: [0, Math.PI / 4, 0], umbral: 20 });
  acodada.position.set(48, 0, -110);
  raiz.add(acodada);

  // campos de cultivo y juncos junto al Nilo
  for (let i = 0; i < 14; i++) {
    const c = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), new THREE.MeshToonMaterial({ color: i % 3 === 0 ? "#b9d98f" : i % 3 === 1 ? "#94c08c" : "#d8cf7f" }));
    c.rotation.x = -Math.PI / 2;
    c.position.set(-60 + i * 9.3, 0.02, -30.5 - (i % 2) * 6);
    raiz.add(c);
  }
  const geoJunco = new THREE.ConeGeometry(0.05, 1.3, 5);
  const matJunco = mat("#7fae7a");
  for (let i = 0; i < 260; i++) {
    const m = new THREE.Mesh(geoJunco, matJunco);
    m.position.set(-45 + rnd(i, 1) * 90, 0.6, (i % 2 ? -17.6 : -24.4) + (rnd(i, 2) - 0.5) * 0.6);
    m.rotation.z = (rnd(i, 3) - 0.5) * 0.4;
    raiz.add(m);
  }

  for (let i = 0; i < 12; i++) esfera(raiz, 0.35 + rnd(i, 21) * 0.2, [-14 + i * 1.6 + rnd(i, 22), 0.25, -15.6 + rnd(i, 23) * 0.6], i % 2 ? C.verde : C.verdeOscuro, [1.3, 0.8, 1], 0.06);
  for (const [x, z] of [[-9.5, -15], [-3.5, -15.3], [-12, -14.6]]) palmera(raiz, x, z, 0.85);

  // rocas y matorrales por el desierto
  for (let i = 0; i < 40; i++) {
    const a = rnd(i, 11) * Math.PI * 2;
    const r = 9 + rnd(i, 12) * 26;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r * 0.6 + 2;
    if (z < -14 || (Math.abs(x) < 4 && z > 2)) continue;
    if (i % 3) pieza(raiz, new THREE.DodecahedronGeometry(0.25 + rnd(i, 13) * 0.45, 0), mat("#c9b591"), [x, 0.15, z], { esc: [1.3, 0.7, 1], umbral: 30 });
    else for (let k = 0; k < 3; k++) esfera(raiz, 0.22, [x + k * 0.22, 0.18, z + (k % 2) * 0.15], k % 2 ? "#9aa86a" : "#8b9a5d", [1, 0.8, 1], 0.08);
  }

  // campamento de los obreros detrás de la obra: casas de adobe, hornos de pan, ropa tendida
  [[-13, -10, 3, 2.4, 1.8, 0.1], [-9, -12, 2.6, 2.2, 1.6, -0.1], [9, -11, 3.2, 2.4, 1.9, 0.15], [13.5, -9.5, 2.6, 2.6, 1.7, -0.2], [-17, -7, 2.4, 2.2, 1.6, 0.3], [17, -6, 2.8, 2.2, 1.8, -0.3], [4.5, -12.5, 2.4, 2, 1.5, 0]].forEach(([x, z, an, fo, al, r]) => casaAdobe(raiz, x, z, an, fo, al, r));
  const humos: THREE.Mesh[] = [];
  [[-11, -8.2], [11.5, -7.8]].forEach(([x, z]) => {
    pieza(raiz, new THREE.SphereGeometry(0.7, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat("#b77f55", true), [x, 0, z], { redondo: true, grueso: 0.04 });
    caja(raiz, [0.35, 0.3, 0.1], [x, 0.15, z + 0.65], "#3a2a20");
    for (let k = 0; k < 5; k++) {
      const h = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), new THREE.MeshBasicMaterial({ color: "#e9e6df", transparent: true, opacity: 0.5, depthWrite: false }));
      h.userData = { x, z, k };
      raiz.add(h);
      humos.push(h);
    }
  });
  // cuerda con ropa tendida
  cilindro(raiz, 0.04, 0.04, 2, [14.5, 1, -4], C.maderaOscura, { lados: 6 });
  cilindro(raiz, 0.04, 0.04, 2, [18.5, 1, -4], C.maderaOscura, { lados: 6 });
  caja(raiz, [4, 0.02, 0.02], [16.5, 1.95, -4], "#7a5a35");
  ["#f6f3ea", "#8fb8d9", "#f6f3ea", "#e9a06b"].forEach((col, i) => caja(raiz, [0.6, 0.7, 0.03], [15 + i * 0.95, 1.6, -4], col));
  // sacos y tinajas
  for (let i = 0; i < 6; i++) esfera(raiz, 0.28, [6.5 + (i % 3) * 0.5, 0.26, -8.5 + Math.floor(i / 3) * 0.5], i % 2 ? "#e3d4b8" : "#d8c9a6", [1, 1.2, 1], 0.06);
  for (let i = 0; i < 4; i++) {
    cilindro(raiz, 0.2, 0.28, 0.6, [-7.5 + i * 0.55, 0.3, -8], "#c98b57", { lados: 14 });
  }

  // pilas de bloques ya cortados y herramientas
  const pila = (x: number, z: number, filas: number) => {
    for (let f = 0; f < filas; f++) for (let k = 0; k < 3 - f; k++) caja(raiz, [1.0, 0.6, 0.65], [x + (k - (2 - f) / 2) * 1.05, 0.3 + f * 0.6, z], f % 2 ? PIEDRA : PIEDRA2, true);
  };
  pila(8.5, 3.5, 3);
  pila(-9.5, 2.5, 2);
  pila(9.5, -4.5, 3);
  pila(-8.5, -5, 2);
  for (let i = 0; i < 3; i++) cilindro(raiz, 0.07, 0.07, 2.2, [7 + i * 0.3, 0.07, 5.6], C.madera, { rot: [0, 0.3 * i, Math.PI / 2], lados: 8 }); // palancas

  // más gente trabajando (nunca delante de la cámara del corte)
  const gente: Paseante[] = [];
  const nueva = (i: number, desde: V3, hasta: V3, tipo: Paseante["tipo"], vel = 0.6) => {
    const h = crearHumano({ piel: PIELES[i % PIELES.length], pelo: "#1d1a18" });
    raiz.add(h.g);
    gente.push({ h, desde, hasta, vel, fase: i * 1.7, tipo });
    return h;
  };
  // cesteros que van y vienen con el cesto en la cabeza
  [[-12, 4, -6, 9], [7, 9, 12, 2], [-11, -3, -6, -6]].forEach(([x0, z0, x1, z1], i) => {
    const h = nueva(i, [x0, 0, z0], [x1, 0, z1], "anda", 0.5 + i * 0.1);
    h.brazos.forEach((b, k) => {
      b.hombro.rotation.set(-2.7, 0, (k ? 1 : -1) * 0.35);
      b.codo.rotation.set(-0.9, 0, 0);
    });
    cilindro(h.cabeza, 0.2, 0.15, 0.18, [0, 0.2, 0], "#c8a46a", { lados: 16 });
  });
  // canteros picando piedra junto a las pilas
  [[7.4, 2.4], [-8.6, 1.4], [8.3, -3.3]].forEach(([x, z], i) => nueva(i + 3, [x, 0, z], [x, 0, z], "pica"));
  // capataz con su vara
  const capataz = nueva(7, [6.5, 0, 6], [6.5, 0, 6], "quieto");
  capataz.brazos[1].hombro.rotation.set(-0.4, 0, 0.2);
  capataz.brazos[1].codo.rotation.set(-1.2, 0, 0);
  cilindro(capataz.brazos[1].mano, 0.02, 0.02, 1.4, [0, -0.1, 0.1], C.maderaOscura, { rot: [1.2, 0, 0], lados: 6 });
  // gente del campamento
  [[-6, -9.5, -2, -9.8], [2, -10, 7, -9.4]].forEach(([x0, z0, x1, z1], i) => nueva(i + 8, [x0, 0, z0], [x1, 0, z1], "anda", 0.35));

  // barcas navegando y bandadas de ibis
  const barcas = [barca(raiz, false), barca(raiz, false)];
  const pajaros = Array.from({ length: 7 }, (_, i) => {
    const g = new THREE.Group();
    const ala = new THREE.BoxGeometry(0.7, 0.05, 0.18);
    const a1 = new THREE.Mesh(ala, mat("#f4f3ee"));
    a1.position.x = -0.32;
    const a2 = new THREE.Mesh(ala, mat("#f4f3ee"));
    a2.position.x = 0.32;
    g.add(a1, a2);
    g.userData.i = i;
    raiz.add(g);
    return { g, a1, a2 };
  });

  return { gente, humos, barcas, pajaros };
};
type Ambiente = ReturnType<typeof crearAmbiente>;

const animarAmbiente = (a: Ambiente, t: number) => {
  a.gente.forEach((p) => {
    if (p.tipo === "anda") {
      const dx = p.hasta[0] - p.desde[0];
      const dz = p.hasta[2] - p.desde[2];
      const L = Math.hypot(dx, dz);
      const u = ((t * p.vel) / L + p.fase * 0.1) % 2;
      const ida = u < 1;
      const k = ida ? u : 2 - u;
      p.h.g.position.set(p.desde[0] + dx * k, 0, p.desde[2] + dz * k);
      p.h.g.rotation.y = Math.atan2(ida ? dx : -dx, ida ? dz : -dz);
      andar(p.h, t, p.fase, 1);
    } else if (p.tipo === "pica") {
      p.h.g.position.set(...p.desde);
      p.h.g.rotation.y = -Math.PI / 2 + (p.desde[0] < 0 ? Math.PI : 0);
      const golpe = Math.sin(t * 5 + p.fase);
      p.h.brazos[1].hombro.rotation.set(-1.2 - golpe * 0.6, 0, 0.1);
      p.h.brazos[1].codo.rotation.set(-0.6, 0, 0);
      p.h.brazos[0].hombro.rotation.set(-0.9, 0, -0.1);
      p.h.brazos[0].codo.rotation.set(-0.7, 0, 0);
      p.h.cuerpo.rotation.x = 0.25;
    } else {
      p.h.g.position.set(...p.desde);
      p.h.g.rotation.y = -0.9;
    }
  });
  a.humos.forEach((h) => {
    const { x, z, k } = h.userData as { x: number; z: number; k: number };
    const s = (t * 0.25 + k / 5) % 1;
    h.position.set(x + s * 0.8, 0.8 + s * 3, z - s * 0.4);
    h.scale.setScalar(0.6 + s * 1.6);
    (h.material as THREE.MeshBasicMaterial).opacity = 0.45 * (1 - s);
  });
  a.barcas[0].position.set(-40 + ((t * 0.9) % 80), Math.sin(t * 2) * 0.05, -22.2);
  a.barcas[1].position.set(40 - ((t * 0.7 + 30) % 80), Math.sin(t * 2 + 1) * 0.05, -19.6);
  a.barcas[1].rotation.y = Math.PI;
  a.pajaros.forEach((p, i) => {
    const bandada = i < 4 ? 0 : 1;
    const x = -60 + ((t * (3 + bandada) + bandada * 50) % 120) + (i % 4) * 1.4;
    p.g.position.set(x, 16 + bandada * 6 + (i % 4) * 0.6, -35 - bandada * 15 + (i % 2) * 1.2);
    const aleteo = Math.sin(t * 8 + i) * 0.5;
    p.a1.rotation.z = aleteo;
    p.a2.rotation.z = -aleteo;
  });
};

// ---------------------------------------------------------------- el mundo
const crearMundo = () => {
  const raiz = new THREE.Group();
  // arena
  const arena = mat("#ead19c", true);
  (arena.map as THREE.Texture).repeat.set(50, 50);
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), arena);
  suelo.rotation.x = -Math.PI / 2;
  raiz.add(suelo);
  // el Nilo con sus orillas verdes y palmeras
  const rio = new THREE.Mesh(new THREE.PlaneGeometry(400, 7), new THREE.MeshToonMaterial({ color: "#8fc3dc" }));
  rio.rotation.x = -Math.PI / 2;
  rio.position.set(0, 0.03, -21);
  raiz.add(rio);
  for (const z of [-16.5, -25.5]) {
    const orilla = new THREE.Mesh(new THREE.PlaneGeometry(400, 2.2), new THREE.MeshToonMaterial({ color: C.cesped }));
    orilla.rotation.x = -Math.PI / 2;
    orilla.position.set(0, 0.025, z);
    raiz.add(orilla);
  }
  for (let i = 0; i < 16; i++) palmera(raiz, -40 + i * 5.3 + rnd(i, 1) * 2, (i % 2 ? -16.3 : -25.8) + rnd(i, 2), 0.8 + rnd(i, 3) * 0.4);
  const barcaQuieta = barca(raiz, false);
  barcaQuieta.position.set(14, 0, -20);
  // dunas lejanas
  for (let i = 0; i < 7; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), mat("#e2c48c"));
    d.scale.set(18 + rnd(i, 1) * 16, 3 + rnd(i, 2) * 3, 10);
    d.position.set(-90 + i * 30, -0.5, -70 - rnd(i, 3) * 20);
    raiz.add(d);
  }
  // sol
  const sol = new THREE.Mesh(new THREE.SphereGeometry(6, 24, 16), new THREE.MeshBasicMaterial({ color: "#fff1a8", toneMapped: false }));
  sol.position.set(60, 55, -150);
  raiz.add(sol);

  const keops = faraon(raiz);
  const ambiente = crearAmbiente(raiz);

  // el montón de piedras del principio
  const monton = new THREE.Group();
  for (let i = 0; i < 11; i++) {
    const a = rnd(i, 4) * Math.PI * 2;
    const r = rnd(i, 5) * 2.2;
    const b = caja(monton, [1, 0.6, 0.6], [Math.cos(a) * r, 0.3 + (i > 7 ? 0.6 : 0), Math.sin(a) * r], i % 2 ? PIEDRA : PIEDRA2, true, [0, rnd(i, 6) * 3, (rnd(i, 7) - 0.5) * 0.3]);
    b.userData.i = i;
  }
  raiz.add(monton);

  // la base de roca
  const base = new THREE.Group();
  pieza(base, new THREE.BoxGeometry(S + 1.4, 0.2, S + 1.4), mat("#cbbf9f", true), [0, 0.1, 0]);
  raiz.add(base);

  // capas de bloques: mitad de atrás y mitad de delante (para poder cortar)
  const capas = Array.from({ length: N }, (_, i) => {
    const y = 0.2 + i * H;
    const l = 2 * medio(i * H + H * 0.5) + 0.3;
    const atras = new THREE.Group();
    const delante = new THREE.Group();
    const color = i % 2 ? PIEDRA : PIEDRA2;
    pieza(atras, new THREE.BoxGeometry(l, H, l / 2), mat(color, true), [0, H / 2, -l / 4]);
    pieza(delante, new THREE.BoxGeometry(l, H, l / 2), mat(color, true), [0, H / 2, l / 4]);
    // juntas de los bloques (líneas verticales en la cara de delante y a los lados)
    const n = Math.max(2, Math.round(l / 1.1));
    for (let k = 1; k < n; k++) {
      const x = -l / 2 + (k * l) / n;
      const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, 0, l / 2 + 0.005), new THREE.Vector3(x, H, l / 2 + 0.005)]);
      delante.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: "#b48d55" })));
      const lg2 = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(l / 2 + 0.005, 0, x), new THREE.Vector3(l / 2 + 0.005, H, x)]);
      (x > 0 ? delante : atras).add(new THREE.LineSegments(lg2, new THREE.LineBasicMaterial({ color: "#b48d55" })));
    }
    const g = new THREE.Group();
    g.add(atras, delante);
    g.position.y = y;
    raiz.add(g);
    return { g, delante };
  });

  // la rampa de ladrillos de barro (cuña que se estira)
  const forma = new THREE.Shape();
  forma.moveTo(0, 0);
  forma.lineTo(1, 0);
  forma.lineTo(0, 1);
  forma.lineTo(0, 0);
  const cuna = new THREE.ExtrudeGeometry(forma, { depth: 1, bevelEnabled: false });
  cuna.translate(0, 0, -0.5);
  const rampa = new THREE.Group();
  rampa.add(new THREE.Mesh(cuna, mat("#a9774d", true)), aristas(cuna, 20));
  rampa.visible = false;
  raiz.add(rampa);

  // trineo con bloque, obreros y el que moja la arena
  const trineo = new THREE.Group();
  caja(trineo, [2.2, 0.12, 0.16], [0, 0.08, -0.4], C.madera);
  caja(trineo, [2.2, 0.12, 0.16], [0, 0.08, 0.4], C.madera);
  for (let i = 0; i < 5; i++) caja(trineo, [0.14, 0.08, 1.0], [-0.8 + i * 0.4, 0.18, 0], C.maderaOscura);
  caja(trineo, [1.5, 0.85, 0.85], [0, 0.64, 0], PIEDRA, true);
  const cuerda = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-1.1, 0.25, 0), new THREE.Vector3(-5.6, 1.1, 0)]);
  trineo.add(new THREE.Line(cuerda, new THREE.LineBasicMaterial({ color: "#7a5a35" })));
  const obreros = Array.from({ length: 4 }, (_, i) => {
    const o = egipcio(trineo, i);
    posturaTirar(o);
    o.g.position.set(-2.4 - i * 1.0, 0, (i % 2 ? 0.35 : -0.35));
    o.g.rotation.y = -Math.PI / 2;
    return o;
  });
  const aguador = egipcio(trineo, 3);
  posturaSujetar(aguador);
  aguador.g.position.set(-1.8, 0, 1.1);
  aguador.g.rotation.y = -Math.PI / 2 + 0.6;
  const jarra = new THREE.Group();
  esfera(jarra, 0.25, [0, 0, 0], "#c98b57", [1, 1.2, 1]);
  cilindro(jarra, 0.1, 0.14, 0.15, [0, 0.3, 0], "#c98b57", { lados: 12 });
  jarra.position.set(-2.1, 1.3, 0.75);
  jarra.rotation.z = 1.2;
  trineo.add(jarra);
  const mojado = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ color: "#b99a62", transparent: true, opacity: 0.6, depthWrite: false }));
  mojado.rotation.x = -Math.PI / 2;
  mojado.scale.set(1.6, 0.8, 1);
  mojado.position.set(-1.9, 0.04, 0.2);
  trineo.add(mojado);
  const gotas = Array.from({ length: 10 }, () => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: "#5fb6e6", toneMapped: false }));
    trineo.add(m);
    return m;
  });
  trineo.visible = false;
  raiz.add(trineo);

  // cámara del rey (granito rojo) con el sarcófago
  const camara = new THREE.Group();
  caja(camara, [1.9, 0.08, 1.0], [0, 0.04, 0], GRANITO, true);
  caja(camara, [1.9, 0.9, 0.08], [0, 0.49, -0.46], GRANITO, true);
  caja(camara, [0.08, 0.9, 1.0], [-0.91, 0.49, 0], GRANITO, true);
  caja(camara, [0.08, 0.9, 1.0], [0.91, 0.49, 0], GRANITO, true);
  caja(camara, [1.9, 0.12, 1.0], [0, 0.98, 0], GRANITO, true);
  caja(camara, [0.9, 0.36, 0.4], [0.3, 0.26, 0], "#9c4a43", true); // sarcófago
  camara.position.set(0, Y_CAMARA, Z_CAMARA);
  camara.visible = false;
  raiz.add(camara);

  // cámaras de descarga: 5 losas con huecos y el tejado a dos aguas
  const descarga = new THREE.Group();
  const losas = Array.from({ length: 5 }, (_, i) => {
    const g = new THREE.Group();
    caja(g, [1.9, 0.12, 1.0], [0, 0, 0], GRANITO, true);
    caja(g, [0.12, 0.2, 1.0], [-0.89, -0.14, 0], GRANITO, true);
    caja(g, [0.12, 0.2, 1.0], [0.89, -0.14, 0], GRANITO, true);
    g.position.y = 1.32 + i * 0.32;
    descarga.add(g);
    return g;
  });
  const tejado = new THREE.Group();
  caja(tejado, [1.4, 0.18, 1.1], [-0.55, 0, 0], "#efe3c4", true, [0, 0, 0.62]);
  caja(tejado, [1.4, 0.18, 1.1], [0.55, 0, 0], "#efe3c4", true, [0, 0, -0.62]);
  tejado.position.y = 3.1;
  descarga.add(tejado);
  descarga.position.set(0, Y_CAMARA - 1.0, Z_CAMARA);
  descarga.visible = false;
  raiz.add(descarga);

  // flechas del peso
  const flecha = (largo: number, color = "#d9655a") => {
    const g = new THREE.Group();
    cilindro(g, 0.07, 0.07, largo, [0, largo / 2 + 0.25, 0], color, { lados: 10 });
    pieza(g, new THREE.ConeGeometry(0.2, 0.4, 14), mat(color), [0, 0.2, 0], { rot: [Math.PI, 0, 0], umbral: 40 });
    return g;
  };
  const flechas = new THREE.Group();
  const fArriba = flecha(1.2);
  fArriba.position.set(0, Y_CAMARA + 2.35, Z_CAMARA + 0.7);
  const fIzq = flecha(1.0);
  fIzq.position.set(-1.0, Y_CAMARA + 1.6, Z_CAMARA + 0.7);
  fIzq.rotation.z = -0.9;
  const fDer = flecha(1.0);
  fDer.position.set(1.0, Y_CAMARA + 1.6, Z_CAMARA + 0.7);
  fDer.rotation.z = 0.9;
  flechas.add(fArriba, fIzq, fDer);
  flechas.visible = false;
  raiz.add(flechas);

  // barca con granito de Asuán
  const barcaGranito = barca(raiz, true);
  barcaGranito.visible = false;

  // revestimiento blanco (se descubre de abajo arriba)
  const corte = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  const REV_ALTO = ALTO + 0.75;
  const geoRev = new THREE.ConeGeometry((S / 2 + 0.45) * Math.SQRT2, REV_ALTO, 4, 1);
  const matRev = mat("#f6f1e2", false, { clippingPlanes: [corte] });
  const rev = new THREE.Group();
  const lineasRev = aristas(geoRev, 20);
  (lineasRev.material as THREE.Material).clippingPlanes = [corte];
  rev.add(new THREE.Mesh(geoRev, matRev), lineasRev);
  rev.position.y = 0.2 + REV_ALTO / 2;
  rev.rotation.y = Math.PI / 4;
  rev.visible = false;
  raiz.add(rev);
  const punta = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.42, 4), new THREE.MeshBasicMaterial({ color: "#ffe27a", toneMapped: false }));
  punta.position.y = 0.2 + REV_ALTO - 0.15;
  punta.rotation.y = Math.PI / 4;
  punta.visible = false;
  raiz.add(punta);

  return { raiz, sol, keops, ambiente, monton, base, capas, rampa, trineo, obreros, aguador, mojado, gotas, camara, descarga, losas, flechas, barcaGranito, rev, corte, punta };
};
type Mundo = ReturnType<typeof crearMundo>;

// ---------------------------------------------------------------- tiempos
type Tramo = { ini: number; fin: number };
const tramo = (hechos: Hecho[], pieza: PiezaPiramide, fin: number): Tramo | undefined => {
  const p = hechos.find((h) => h.pon === pieza);
  if (!p) return undefined;
  const q = hechos.find((h) => h.t >= p.t && (Array.isArray(h.quita) ? h.quita.includes(pieza) : h.quita === pieza));
  return { ini: p.t, fin: q ? q.t : fin + 5 };
};
const kDe = (t: number, tr: Tramo | undefined, dur = 0.55) =>
  !tr ? 0 : Math.min(interpolate(t, [tr.ini - 0.1, tr.ini + dur], [0, 1], { ...clamp, easing: rebote }), interpolate(t, [tr.fin, tr.fin + 0.45], [1, 0], clamp));

const bandera = (hechos: Hecho[], t: number, campo: (h: Hecho) => boolean | undefined, dur: number) => {
  let v = 0;
  let antes = 0;
  let desde = -99;
  for (const h of hechos) {
    if (h.t > t) break;
    const x = campo(h);
    if (x !== undefined) {
      antes = v;
      v = x ? 1 : 0;
      desde = h.t;
    }
  }
  return antes + (v - antes) * suave(Math.min(1, Math.max(0, (t - desde) / dur)));
};

const capasEn = (hechos: Hecho[], t: number) => {
  const ks = hechos.filter((h) => h.capas !== undefined);
  if (!ks.length || t < ks[0].t) return 0;
  for (let i = 0; i + 1 < ks.length; i++) {
    if (t < ks[i + 1].t) return interpolate(t, [ks[i].t, ks[i + 1].t], [ks[i].capas!, ks[i + 1].capas!], clamp);
  }
  return ks[ks.length - 1].capas!;
};

const Escena: React.FC<{ hechos: Hecho[]; mundo: Mundo; lista: { t: number; toma: Toma }[]; fin: number }> = ({ hechos, mundo, lista, fin }) => {
  const f = useCurrentFrame();
  const t = f / FPS;
  const { camera, gl } = useThree();
  gl.localClippingEnabled = true;
  const c = posCamara(lista, t);
  useLayoutEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.fov = 38;
    cam.near = 0.1;
    cam.far = 500;
    cam.position.copy(c.pos);
    cam.lookAt(c.mira);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  });
  const m = mundo;
  const tr = (p: PiezaPiramide) => tramo(hechos, p, fin);

  // Keops
  const kK = kDe(t, tr("keops"));
  m.keops.visible = kK > 0.001;
  m.keops.scale.setScalar(1.45 * Math.max(0.001, kK));

  // montón de piedras (se hunde y se tuerce)
  const kM = kDe(t, tr("monton"), 0.6);
  m.monton.visible = kM > 0.001;
  m.monton.scale.setScalar(Math.max(0.001, kM));
  const hunde = bandera(hechos, t, (h) => h.hunde, 1.2);
  m.monton.position.y = -0.45 * hunde;
  m.monton.rotation.z = 0.16 * hunde;
  m.monton.rotation.x = -0.08 * hunde;

  // base
  const kB = kDe(t, tr("base"), 0.6);
  m.base.visible = kB > 0.001;
  m.base.scale.set(Math.max(0.001, kB), 1, Math.max(0.001, kB));

  // capas
  const n = capasEn(hechos, t);
  const cortado = bandera(hechos, t, (h) => h.corte, 0.7);
  m.capas.forEach((capa, i) => {
    const k = interpolate(n - i, [0, 1], [0, 1], { ...clamp, easing: rebote });
    capa.g.visible = k > 0.001;
    capa.g.scale.set(1, Math.max(0.001, k), 1);
    capa.delante.visible = cortado < 0.98;
    capa.delante.scale.set(1, 1, Math.max(0.001, 1 - cortado));
  });

  // rampa: llega hasta la capa de arriba
  const kR = kDe(t, tr("rampa"), 0.6);
  const yTop = Math.max(0.4, Math.min(N, n) * H);
  m.rampa.visible = kR > 0.001;
  const largo = yTop * 2.3;
  m.rampa.position.set(medio(yTop) + 0.05, 0.2, 0);
  m.rampa.scale.set(largo * Math.max(0.001, kR), (yTop + 0.02) * Math.max(0.001, kR), 1.8);

  // trineo: avanza hacia la obra; los obreros caminan; el aguador moja la arena
  const trT = tr("trineo");
  const kT = kDe(t, trT, 0.5);
  m.trineo.visible = kT > 0.001;
  if (trT) {
    const p = interpolate(t, [trT.ini, trT.ini + 15], [0, 1], clamp);
    const anda = p > 0 && p < 1;
    m.trineo.position.set(19 - p * 9, 0, 7);
    m.trineo.scale.setScalar(Math.max(0.001, kT));
    [...m.obreros, m.aguador].forEach((o, i) => andar(o, t, i * 1.3, anda ? 1 : 0));
    const trA = tr("agua");
    const kA = trA ? interpolate(t, [trA.ini, trA.ini + 0.5], [0, 1], clamp) : 0;
    m.mojado.visible = kA > 0;
    m.mojado.scale.set(1.6 * kA + 0.001, 0.8 * kA + 0.001, 1);
    m.gotas.forEach((g, i) => {
      g.visible = kA > 0;
      const s = (t * 1.6 + i / m.gotas.length) % 1;
      g.position.set(-2.25 - s * 0.15, 1.15 - s * 1.1, 0.75 - s * 0.3);
    });
  }

  // cámara del rey, cámaras de descarga y flechas
  const kC = kDe(t, tr("camara"), 0.55);
  m.camara.visible = kC > 0.001;
  m.camara.scale.setScalar(Math.max(0.001, kC));
  const trD = tr("descarga");
  m.descarga.visible = !!trD && t > trD.ini - 0.1 && t < trD.fin + 0.5;
  m.losas.forEach((l, i) => {
    const k = trD ? interpolate(t, [trD.ini + i * 0.18, trD.ini + 0.4 + i * 0.18], [0, 1], { ...clamp, easing: rebote }) : 0;
    l.scale.setScalar(Math.max(0.001, k));
  });
  const kTe = trD ? interpolate(t, [trD.ini + 1.0, trD.ini + 1.5], [0, 1], { ...clamp, easing: rebote }) : 0;
  m.descarga.children[5].scale.setScalar(Math.max(0.001, kTe));
  const kF = kDe(t, tr("flechas"), 0.4);
  m.flechas.visible = kF > 0.001;
  m.flechas.scale.setScalar(Math.max(0.001, kF));
  m.flechas.children.forEach((fl, i) => (fl.position.z = Z_CAMARA + 0.7 + Math.sin(t * 6 + i) * 0.02));

  // barca de granito bajando por el Nilo
  const trBa = tr("barca");
  m.barcaGranito.visible = !!trBa && t > trBa.ini - 0.2;
  if (trBa) m.barcaGranito.position.set(interpolate(t, [trBa.ini - 0.2, trBa.ini + 6], [-13, -2], clamp), Math.sin(t * 2) * 0.05, -21);

  // revestimiento de abajo arriba
  const trRe = tr("revestimiento");
  const subida = trRe ? interpolate(t, [trRe.ini, trRe.ini + 3.2], [0, 1], { ...clamp, easing: suave }) : 0;
  m.rev.visible = subida > 0.001;
  m.corte.constant = 0.2 + subida * (ALTO + 0.9);
  m.punta.visible = subida > 0.98;

  animarAmbiente(m.ambiente, t);

  // atardecer
  const tarde = bandera(hechos, t, (h) => h.atardecer, 2.5);
  m.sol.position.set(60, 55 - tarde * 38, -150);
  (m.sol.material as THREE.MeshBasicMaterial).color.set(tarde > 0.5 ? "#ffb35c" : "#fff1a8");

  return (
    <>
      <ambientLight intensity={2.0 - tarde * 0.3} color={tarde > 0.5 ? "#ffe2c4" : "#ffffff"} />
      <directionalLight position={[6, 12, 8]} intensity={1.1} color={tarde > 0.5 ? "#ffc98f" : "#ffffff"} />
      <primitive object={mundo.raiz} />
    </>
  );
};

// ---------------------------------------------------------------- el short
const MUSICAS = { alegre: "alegre.mp3", tranquilo: "tranquilo.mp3", curioso: "curioso.mp3" };

export const ShortPiramide: React.FC<{ idea: IdeaPiramide; tiempos: Tiempos; sinVoz?: boolean; voz?: string }> = ({ idea, tiempos, sinVoz, voz }) => {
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

  const siguiente = (h: Hecho) => {
    const s = hechos.find((x) => x.t > h.t + 0.4 && (x.nombre || x.pon || x.problema || x.marca || x.camara));
    return Math.min(h.t + 2.8, (s?.t ?? fin + 0.9) - 0.05);
  };
  const marcas = hechos.filter((h) => h.marca);
  const efectos: { t: number; archivo: string; vol: number }[] = [];
  hechos.forEach((h) => {
    if (h.pon && h.pon !== "agua") efectos.push({ t: h.t - 0.15, archivo: "whoosh.wav", vol: 0.3 });
    if (h.nombre) efectos.push({ t: h.t, archivo: "pop.wav", vol: 0.45 });
    if (h.hunde) efectos.push({ t: h.t, archivo: "crack.wav", vol: 0.35 });
  });
  const musica = MUSICAS[idea.musica ?? "curioso"];

  // cielo: azul de día, naranja al atardecer
  let tarde = 0;
  {
    const a = hechos.find((h) => h.atardecer);
    if (a) tarde = interpolate(t, [a.t, a.t + 2.5], [0, 1], { ...clamp, easing: suave });
  }
  const mezcla = (x: string, y: string) => "#" + new THREE.Color(x).lerp(new THREE.Color(y), tarde).getHexString();
  const arriba = mezcla("#8fcdea", "#f29a6b");
  const abajo = mezcla("#f6e6bd", "#ffd59a");

  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, ${arriba} 0%, ${abajo} 60%, ${abajo} 100%)` }}>
      <AbsoluteFill style={{ filter: "saturate(0.95)" }}>
        <ThreeCanvas width={width} height={height} gl={{ antialias: true, alpha: true }}>
          <Escena hechos={hechos} mundo={mundo} lista={lista} fin={fin} />
        </ThreeCanvas>
      </AbsoluteFill>

      {hechos
        .filter((h) => h.problema)
        .map((h, k) => {
          const p = proyectar(cam, h.donde ?? [0, 3, 0]);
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
