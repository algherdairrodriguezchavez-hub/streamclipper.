// MOTOR DE CONSTRUCCIÓN: la refrigeradora se va construyendo pieza a pieza en la cocina de la plantilla,
// con el mismo estilo «dibujo 3D» (colores pastel, contorno negro, subtítulos, rótulos amarillos, iconos, música).
// Va encima de una plataforma que gira para enseñar la parte de atrás (compresor y condensador).
// Cada momento pasa cuando la voz dice una palabra, igual que en las ideas de animales.
import React, { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, Audio, Easing, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FPS, caja, cilindro, esfera, mat, pieza, rnd } from "../motor/estilo";
import { crearLugar } from "../motor/escenario";
import { Tiempos, momentoEn } from "../motor/voz";
import { Icono } from "../motor/iconos";
import { Problema } from "../motor/idea";
import { cargarFuente } from "../motor/fuentes";
import { Marca, Nombre, Subtitulo, Toma, camaraThree, posCamara, proyectar } from "../misterio/Misterio";

type V3 = [number, number, number];
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const suave = Easing.inOut(Easing.cubic);
const rebote = Easing.out(Easing.back(1.6));

export type PiezaRefri = "caja" | "aislante" | "evaporador" | "compresor" | "condensador" | "termostato" | "fuga" | "junta" | "comida";
export type PlanoRefri = "general" | "dentro" | "leche" | "evaporador" | "atras" | "abajo" | "arriba" | "puerta" | "final";

export type MomentoRefri = {
  en: string | [string, number];
  pon?: PiezaRefri;
  quita?: PiezaRefri;
  nombre?: string;
  marca?: string;
  problema?: Problema;
  donde?: V3;
  camara?: PlanoRefri;
  puerta?: "abre" | "cierra";
  gira?: number; // grados de la plataforma (0 = de frente, 180 = de espaldas)
  leche?: "bien" | "mala" | "congelada";
};

export type IdeaRefri = {
  titulo: string;
  subir?: string;
  tags?: string;
  musica?: "alegre" | "tranquilo" | "curioso";
  momentos: MomentoRefri[];
};

type Hecho = MomentoRefri & { t: number; k: number };

// ---------------------------------------------------------------- medidas de la refrigeradora
const W = 2.6; // ancho
const A = 4.8; // alto
const D = 2.2; // fondo
const E = 0.1; // chapa
const F = 0.22; // espuma
const BASE = 0.25; // alto de la plataforma
const BLANCO = "#f6f1e4";

// ---------------------------------------------------------------- cámara
const PLANOS: Record<PlanoRefri, Toma> = {
  general: { mira: [0, 2.7, 0], dist: 15, elev: 12, az: 24 },
  dentro: { mira: [0.15, 2.8, 0.4], dist: 9, elev: 8, az: 16 },
  leche: { mira: [0.35, 1.5, 0.6], dist: 5.2, elev: 12, az: 14 },
  evaporador: { mira: [0, 3.2, -0.2], dist: 6.8, elev: 6, az: 12 },
  atras: { mira: [0, 2.6, 0], dist: 10, elev: 8, az: 20 },
  abajo: { mira: [-0.3, 1.1, 0.6], dist: 6, elev: 14, az: 24 },
  arriba: { mira: [0, 4.2, 0.6], dist: 7, elev: 3, az: 12 },
  puerta: { mira: [0.2, 2.6, 1.0], dist: 10, elev: 8, az: 40 },
  final: { mira: [0, 2.7, 0], dist: 14, elev: 10, az: 18 },
};

// ---------------------------------------------------------------- piezas
const tubo = (puntos: V3[], r: number, color: string) => {
  const curva = new THREE.CatmullRomCurve3(puntos.map((p) => new THREE.Vector3(...p)), false, "catmullrom", 0.05);
  const geo = new THREE.TubeGeometry(curva, puntos.length * 16, r, 10, false);
  const g = new THREE.Group();
  const m = new THREE.Mesh(geo, mat(color));
  const gb = new THREE.TubeGeometry(curva, puntos.length * 16, r * 1.45, 10, false);
  g.add(m, new THREE.Mesh(gb, new THREE.MeshBasicMaterial({ color: "#2a2a2e", side: THREE.BackSide })));
  return { g, curva };
};

const zigzag = (x0: number, x1: number, y0: number, y1: number, z: number, pasadas: number, vertical = false): V3[] => {
  const p: V3[] = [];
  for (let i = 0; i <= pasadas; i++) {
    const k = i / pasadas;
    if (vertical) {
      const x = x0 + (x1 - x0) * k;
      p.push(i % 2 ? [x, y1, z] : [x, y0, z], i % 2 ? [x, y0, z] : [x, y1, z]);
    } else {
      const y = y1 - (y1 - y0) * k;
      p.push(i % 2 ? [x1, y, z] : [x0, y, z], i % 2 ? [x0, y, z] : [x1, y, z]);
    }
  }
  return p;
};

const gotas = (padre: THREE.Object3D, n: number, color: string) =>
  Array.from({ length: n }, () => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color, toneMapped: false }));
    m.visible = false;
    padre.add(m);
    return m;
  });

const crearMundo = () => {
  const raiz = new THREE.Group();
  raiz.add(crearLugar("casa", 1));
  // plataforma giratoria
  const plato = new THREE.Group();
  pieza(plato, new THREE.CylinderGeometry(2.4, 2.5, BASE, 48), C.madera, [0, BASE / 2, 0], { umbral: 30 });
  raiz.add(plato);
  const nevera = new THREE.Group();
  nevera.position.y = BASE;
  raiz.add(nevera);

  // la caja (chapa blanca, abierta por delante)
  const cajaG = new THREE.Group();
  caja(cajaG, [W, A, E], [0, A / 2, -D / 2 + E / 2], BLANCO);
  caja(cajaG, [E, A, D], [-W / 2 + E / 2, A / 2, 0], BLANCO);
  caja(cajaG, [E, A, D], [W / 2 - E / 2, A / 2, 0], BLANCO);
  caja(cajaG, [W, E, D], [0, A - E / 2, 0], BLANCO);
  caja(cajaG, [W, E, D], [0, E / 2, 0], BLANCO);
  caja(cajaG, [W - 0.2, 0.22, 0.05], [0, 0.18, D / 2 + 0.02], "#d9d3c4"); // rejilla de abajo
  nevera.add(cajaG);

  // la puerta (bisagra a la izquierda)
  const bisagra = new THREE.Group();
  bisagra.position.set(-W / 2, 0, D / 2);
  const puerta = new THREE.Group();
  caja(puerta, [W, A, 0.2], [W / 2, A / 2, 0.1], BLANCO);
  caja(puerta, [0.12, 1.4, 0.12], [W - 0.25, A * 0.62, 0.3], "#b9c3cc"); // tirador
  caja(puerta, [0.06, 0.06, 0.14], [W - 0.25, A * 0.62 + 0.62, 0.22], "#b9c3cc");
  caja(puerta, [0.06, 0.06, 0.14], [W - 0.25, A * 0.62 - 0.62, 0.22], "#b9c3cc");
  // estantes de la puerta (por dentro)
  caja(puerta, [W - 0.6, 0.06, 0.3], [W / 2, 1.4, -0.15], "#cfe8f5");
  caja(puerta, [W - 0.6, 0.06, 0.3], [W / 2, 2.8, -0.15], "#cfe8f5");
  // junta magnética (gris con la tira de imán)
  const junta = new THREE.Group();
  const J = 0.12;
  caja(junta, [W - 0.1, J, J], [W / 2, 0.12, -0.06], "#8e959c");
  caja(junta, [W - 0.1, J, J], [W / 2, A - 0.12, -0.06], "#8e959c");
  caja(junta, [J, A - 0.2, J], [0.1, A / 2, -0.06], "#8e959c");
  caja(junta, [J, A - 0.2, J], [W - 0.1, A / 2, -0.06], "#8e959c");
  caja(junta, [W - 0.3, 0.04, 0.03], [W / 2, 0.12, -0.13], C.rojo);
  caja(junta, [W - 0.3, 0.04, 0.03], [W / 2, A - 0.12, -0.13], C.rojo);
  caja(junta, [0.04, A - 0.3, 0.03], [0.1, A / 2, -0.13], C.rojo);
  caja(junta, [0.04, A - 0.3, 0.03], [W - 0.1, A / 2, -0.13], C.rojo);
  junta.visible = false;
  puerta.add(junta);
  bisagra.add(puerta);
  nevera.add(bisagra);

  // la espuma (aislante) y el forro blanco de dentro
  const espuma = new THREE.Group();
  const amarillo = "#f3df8f";
  caja(espuma, [F, A - 2 * E, D - E], [-W / 2 + E + F / 2, A / 2, E / 2], amarillo, true);
  caja(espuma, [F, A - 2 * E, D - E], [W / 2 - E - F / 2, A / 2, E / 2], amarillo, true);
  caja(espuma, [W - 2 * E - 2 * F, A - 2 * E, F], [0, A / 2, -D / 2 + E + F / 2], amarillo, true);
  caja(espuma, [W - 2 * E - 2 * F, F, D - E - F], [0, A - E - F / 2, (E + F) / 2], amarillo, true);
  caja(espuma, [W - 2 * E - 2 * F, F, D - E - F], [0, E + F / 2, (E + F) / 2], amarillo, true);
  espuma.visible = false;
  nevera.add(espuma);
  const forro = new THREE.Group();
  const xi = W / 2 - E - F; // medio ancho de dentro
  const yb = E + F; // suelo de dentro
  const yt = A - E - F; // techo de dentro
  const zb = -D / 2 + E + F; // fondo de dentro
  caja(forro, [0.03, yt - yb, D / 2 - zb - 0.08], [-xi + 0.015, (yt + yb) / 2, (zb + D / 2 - 0.08) / 2], "#fbfaf6");
  caja(forro, [0.03, yt - yb, D / 2 - zb - 0.08], [xi - 0.015, (yt + yb) / 2, (zb + D / 2 - 0.08) / 2], "#fbfaf6");
  caja(forro, [2 * xi, yt - yb, 0.03], [0, (yt + yb) / 2, zb + 0.015], "#fbfaf6");
  // estantes de cristal
  const estantes = [1.9, 3.3].map((y) => pieza(forro, new THREE.BoxGeometry(2 * xi - 0.04, 0.05, D / 2 - zb - 0.2), mat("#cfe8f5", false, { transparent: true, opacity: 0.7 }), [0, y, (zb + D / 2) / 2 - 0.05]));
  forro.visible = false;
  nevera.add(forro);

  // la leche
  const leche = new THREE.Group();
  const cuerpo = cilindro(leche, 0.22, 0.24, 0.62, [0, 0.31, 0], "#ffffff", { lados: 20 });
  cilindro(leche, 0.1, 0.18, 0.16, [0, 0.7, 0], "#ffffff", { lados: 20 });
  cilindro(leche, 0.1, 0.1, 0.08, [0, 0.82, 0], C.azul, { lados: 16 });
  caja(leche, [0.3, 0.22, 0.02], [0, 0.32, 0.235], C.azul);
  const hielo = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const g = new THREE.OctahedronGeometry(0.08 + rnd(i, 1) * 0.05);
    pieza(hielo, g, mat("#e8f7ff"), [Math.cos(i) * 0.2, 0.45 + rnd(i, 2) * 0.4, Math.sin(i) * 0.12 + 0.14], { umbral: 1 });
  }
  leche.add(hielo);
  leche.position.set(0.45, E, 0.55);
  nevera.add(leche);
  const matLeche = (cuerpo.children[0] as THREE.Mesh).material as THREE.MeshToonMaterial;

  // evaporador: tubos en zigzag en la pared del fondo, por dentro
  const evap = new THREE.Group();
  const tEvap = tubo(zigzag(-0.75, 0.75, 2.4, 4.0, zb + 0.12, 5), 0.06, "#9fc3dc");
  evap.add(tEvap.g);
  const gotasEvap = gotas(evap, 14, "#d8f2ff");
  evap.visible = false;
  nevera.add(evap);

  // compresor: abajo, detrás
  const comp = new THREE.Group();
  cilindro(comp, 0.45, 0.45, 0.6, [0, 0.3, 0], "#4b5260");
  esfera(comp, 0.45, [0, 0.6, 0], "#4b5260", [1, 0.55, 1], 0.05);
  caja(comp, [1.1, 0.08, 0.7], [0, 0.04, 0], "#7c8188");
  cilindro(comp, 0.05, 0.05, 0.9, [0.25, 0.95, 0], "#c98b57");
  cilindro(comp, 0.05, 0.05, 0.9, [-0.2, 0.95, 0.1], "#9fc3dc");
  caja(comp, [0.3, 0.2, 0.05], [0, 0.35, 0.46], C.rojo);
  comp.position.set(-0.55, E, -D / 2 - 0.5);
  comp.visible = false;
  nevera.add(comp);

  // condensador: rejilla negra de tubos detrás
  const cond = new THREE.Group();
  const zc = -D / 2 - 0.2;
  const tCond = tubo(zigzag(-1.0, 1.0, 1.4, 4.4, zc, 9, true), 0.045, "#3d4148");
  cond.add(tCond.g);
  for (let i = 0; i < 12; i++) cilindro(cond, 0.015, 0.015, 2.1, [0, 1.45 + i * 0.26, zc - 0.07], "#3d4148", { rot: [0, 0, Math.PI / 2], lados: 6 });
  caja(cond, [0.08, 3.2, 0.08], [-1.08, 2.9, zc + 0.08], "#3d4148");
  caja(cond, [0.08, 3.2, 0.08], [1.08, 2.9, zc + 0.08], "#3d4148");
  const gotasCond = gotas(cond, 20, "#ff7a55");
  cond.visible = false;
  nevera.add(cond);

  // termostato: ruedita en el techo de dentro
  const termo = new THREE.Group();
  caja(termo, [0.9, 0.32, 0.4], [0, -0.16, 0], "#fbfaf6");
  const rueda = cilindro(termo, 0.13, 0.13, 0.08, [0.2, -0.16, 0.22], C.azul, { rot: [Math.PI / 2, 0, 0], lados: 20 });
  caja(rueda, [0.03, 0.1, 0.02], [0, 0.05, 0.05], "#2a2a2e");
  caja(termo, [0.22, 0.1, 0.03], [-0.2, -0.12, 0.21], "#9fd3e6");
  termo.position.set(0, yt, D / 2 - 0.6);
  termo.visible = false;
  nevera.add(termo);

  // el frío que se escapa
  const niebla = Array.from({ length: 16 }, () => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 8), new THREE.MeshBasicMaterial({ color: "#eaf7ff", transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false }));
    m.visible = false;
    nevera.add(m);
    return m;
  });

  // la comida del final
  const comida = new THREE.Group();
  const cosas: THREE.Object3D[] = [];
  const pon = (g: THREE.Object3D) => {
    comida.add(g);
    cosas.push(g);
  };
  [[-0.6, 1.95, 0.3, C.rojo], [-0.3, 1.95, 0.5, "#f0a043"], [-0.05, 1.95, 0.35, C.verde]].forEach(([x, y, z, col]) => {
    const g = new THREE.Group();
    esfera(g, 0.2, [0, 0.2, 0], col as string);
    g.position.set(x as number, y as number, z as number);
    pon(g);
  });
  {
    const g = new THREE.Group();
    caja(g, [0.7, 0.18, 0.5], [0, 0.09, 0], "#e3d4b8", true);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) esfera(g, 0.09, [-0.22 + i * 0.22, 0.24, -0.11 + j * 0.22], "#fbf3e2", [1, 1.25, 1], 0.08);
    g.position.set(-0.35, 3.35, 0.2);
    pon(g);
  }
  {
    const g = new THREE.Group();
    caja(g, [0.5, 0.35, 0.4], [0, 0.18, 0], "#f7d774");
    g.position.set(0.45, 3.35, 0.35);
    pon(g);
  }
  [[-0.55, "#94c08c"], [-0.2, "#d9655a"]].forEach(([x, col]) => {
    const g = new THREE.Group();
    cilindro(g, 0.14, 0.14, 0.7, [0, 0.35, 0], col as string, { lados: 16 });
    cilindro(g, 0.06, 0.1, 0.15, [0, 0.77, 0], col as string, { lados: 12 });
    g.position.set(x as number, yb, 0.3);
    pon(g);
  });
  comida.visible = false;
  nevera.add(comida);

  return { raiz, nevera, cajaG, bisagra, junta, espuma, forro, estantes, leche, matLeche, hielo, evap, tEvap, gotasEvap, comp, cond, tCond, gotasCond, termo, rueda, niebla, comida, cosas };
};
type Mundo = ReturnType<typeof crearMundo>;

// ---------------------------------------------------------------- cuándo pasa cada cosa
const inicio = (hechos: Hecho[], pieza: PiezaRefri) => hechos.find((h) => h.pon === pieza)?.t;
const finDe = (hechos: Hecho[], pieza: PiezaRefri) => hechos.find((h) => h.quita === pieza)?.t;

const aparece = (t: number, t0: number | undefined, dur = 0.55) => (t0 === undefined ? 0 : interpolate(t, [t0 - 0.1, t0 + dur], [0, 1], { ...clamp, easing: rebote }));

/** Valor que cambia en ciertos momentos y pasa de uno a otro suavemente. */
const pasoA = (hechos: Hecho[], t: number, campo: (h: Hecho) => number | undefined, inicial: number, dur: number) => {
  let v = inicial;
  let antes = inicial;
  let desde = -99;
  for (const h of hechos) {
    if (h.t > t) break;
    const x = campo(h);
    if (x !== undefined) {
      antes = v;
      v = x;
      desde = h.t;
    }
  }
  return antes + (v - antes) * suave(Math.min(1, Math.max(0, (t - desde) / dur)));
};

const estadoLeche = (hechos: Hecho[], t: number) => {
  let e: MomentoRefri["leche"] = "bien";
  for (const h of hechos) {
    if (h.t > t) break;
    if (h.leche) e = h.leche;
  }
  return e;
};

const Escena: React.FC<{ hechos: Hecho[]; mundo: Mundo; lista: { t: number; toma: Toma }[] }> = ({ hechos, mundo, lista }) => {
  const f = useCurrentFrame();
  const t = f / FPS;
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const c = posCamara(lista, t);
  useLayoutEffect(() => {
    camera.fov = 38;
    camera.near = 0.1;
    camera.far = 300;
    camera.position.copy(c.pos);
    camera.lookAt(c.mira);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  });
  const m = mundo;

  // plataforma
  const giro = pasoA(hechos, t, (h) => h.gira, 0, 1.4);
  m.nevera.rotation.y = (giro * Math.PI) / 180;

  // la caja aparece
  const kCaja = aparece(t, inicio(hechos, "caja"), 0.6);
  m.nevera.visible = kCaja > 0.001;
  m.nevera.scale.set(1, Math.max(0.001, kCaja), 1);

  // puerta
  const abierta = pasoA(hechos, t, (h) => (h.puerta === "abre" ? 1 : h.puerta === "cierra" ? 0 : undefined), 0, 0.8);
  m.bisagra.rotation.y = -abierta * 1.95;

  // espuma y forro
  const tA = inicio(hechos, "aislante");
  const kEsp = aparece(t, tA, 0.7);
  m.espuma.visible = kEsp > 0.001;
  m.espuma.scale.setScalar(Math.max(0.001, kEsp));
  const kForro = tA === undefined ? 0 : interpolate(t, [tA + 3.6, tA + 4.2], [0, 1], { ...clamp, easing: rebote });
  m.forro.visible = kForro > 0.001;
  m.forro.scale.set(1, Math.max(0.001, kForro), 1);

  // leche: sube encima de la espuma y cambia de aspecto
  m.leche.position.y = E + kEsp * F;
  const el = estadoLeche(hechos, t);
  m.matLeche.color.set(el === "mala" ? "#e6e8c4" : el === "congelada" ? "#d6effa" : "#ffffff");
  m.hielo.visible = el === "congelada";
  m.leche.rotation.z = el === "mala" ? Math.sin(t * 9) * 0.04 : 0;

  // evaporador con el líquido frío corriendo
  const tE = inicio(hechos, "evaporador");
  const kE = aparece(t, tE, 0.6);
  m.evap.visible = kE > 0.001;
  m.evap.scale.setScalar(Math.max(0.001, kE));
  m.gotasEvap.forEach((g, i) => {
    g.visible = tE !== undefined && t > tE + 0.8;
    const u = (t * 0.12 + i / m.gotasEvap.length) % 1;
    g.position.copy(m.tEvap.curva.getPointAt(u));
  });

  // compresor (late cuando aprieta)
  const tC = inicio(hechos, "compresor");
  const kC = aparece(t, tC, 0.6);
  m.comp.visible = kC > 0.001;
  const late = tC !== undefined && t > tC + 0.8 ? 1 + Math.max(0, Math.sin(t * 10)) * 0.05 : 1;
  m.comp.scale.setScalar(Math.max(0.001, kC) * late);

  // condensador con el gas caliente corriendo
  const tK = inicio(hechos, "condensador");
  const kK = aparece(t, tK, 0.7);
  m.cond.visible = kK > 0.001;
  m.cond.scale.set(1, Math.max(0.001, kK), 1);
  m.gotasCond.forEach((g, i) => {
    g.visible = tK !== undefined && t > tK + 0.8;
    const u = (t * 0.08 + i / m.gotasCond.length) % 1;
    g.position.copy(m.tCond.curva.getPointAt(u));
  });

  // termostato: la ruedita gira hacia el 4
  const tT = inicio(hechos, "termostato");
  const kT = aparece(t, tT, 0.5);
  m.termo.visible = kT > 0.001;
  m.termo.scale.setScalar(Math.max(0.001, kT));
  const tCuatro = hechos.find((h) => h.marca)?.t;
  m.rueda.rotation.y = tCuatro !== undefined ? interpolate(t, [tCuatro - 0.4, tCuatro + 0.4], [0, -2.2], { ...clamp, easing: suave }) : 0;

  // el frío que se escapa por la puerta abierta
  const tF = inicio(hechos, "fuga");
  const tFin = finDe(hechos, "fuga");
  const kF = tF === undefined ? 0 : interpolate(t, [tF - 0.1, tF + 0.4], [0, 1], clamp) * (tFin !== undefined ? interpolate(t, [tFin, tFin + 0.5], [1, 0], clamp) : 1);
  m.niebla.forEach((n, i) => {
    n.visible = kF > 0.01;
    if (!n.visible) return;
    const s = ((t - (tF ?? 0)) * 0.55 + i / m.niebla.length) % 1;
    n.position.set(-0.6 + rnd(i, 1) * 1.6 + s * 0.4, 1.2 + rnd(i, 2) * 2.6 - s * 1.3, D / 2 + s * 2.4);
    n.scale.setScalar(0.5 + s * 1.3);
    (n.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - s) * kF;
  });

  // junta magnética
  const kJ = aparece(t, inicio(hechos, "junta"), 0.5);
  m.junta.visible = kJ > 0.001;
  m.junta.scale.setScalar(Math.max(0.001, kJ));

  // comida del final, cada cosa a su tiempo
  const tCo = inicio(hechos, "comida");
  m.comida.visible = tCo !== undefined && t > tCo - 0.1;
  m.cosas.forEach((g, i) => {
    const k = tCo === undefined ? 0 : interpolate(t, [tCo + 0.3 + i * 0.18, tCo + 0.8 + i * 0.18], [0, 1], { ...clamp, easing: rebote });
    g.scale.setScalar(Math.max(0.001, k));
  });

  return (
    <>
      <ambientLight intensity={2.0} />
      <directionalLight position={[6, 12, 8]} intensity={1.1} />
      <primitive object={mundo.raiz} />
    </>
  );
};

// ---------------------------------------------------------------- el short
const MUSICAS = { alegre: "alegre.mp3", tranquilo: "tranquilo.mp3", curioso: "curioso.mp3" };

export const ShortRefrigeradora: React.FC<{ idea: IdeaRefri; tiempos: Tiempos; sinVoz?: boolean; voz?: string }> = ({ idea, tiempos, sinVoz, voz }) => {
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
    if (h.pon && h.pon !== "fuga") efectos.push({ t: h.t - 0.15, archivo: "whoosh.wav", vol: 0.3 });
    if (h.nombre) efectos.push({ t: h.t, archivo: "pop.wav", vol: 0.45 });
    if (h.puerta === "cierra") efectos.push({ t: h.t + 0.6, archivo: "crack.wav", vol: 0.25 });
  });
  const musica = MUSICAS[idea.musica ?? "alegre"];

  return (
    <AbsoluteFill style={{ background: C.pared }}>
      <AbsoluteFill style={{ filter: "saturate(0.92)" }}>
        <ThreeCanvas width={width} height={height} gl={{ antialias: true }}>
          <Escena hechos={hechos} mundo={mundo} lista={lista} />
        </ThreeCanvas>
      </AbsoluteFill>

      {hechos
        .filter((h) => h.problema)
        .map((h, k) => {
          const d = h.donde ?? [0, 2.5, 0];
          const p = proyectar(cam, [d[0], d[1] + BASE, d[2]]);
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
