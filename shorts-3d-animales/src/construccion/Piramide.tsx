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

// ---------------------------------------------------------------- personas
const egipcio = (padre: THREE.Object3D, i: number) => {
  const g = new THREE.Group();
  const piel = ["#b9835a", "#a87148", "#c48f63"][i % 3];
  const piernaI = new THREE.Group();
  cilindro(piernaI, 0.09, 0.09, 0.7, [0, -0.35, 0], piel, { lados: 10 });
  piernaI.position.set(-0.12, 0.72, 0);
  const piernaD = new THREE.Group();
  cilindro(piernaD, 0.09, 0.09, 0.7, [0, -0.35, 0], piel, { lados: 10 });
  piernaD.position.set(0.12, 0.72, 0);
  g.add(piernaI, piernaD);
  cilindro(g, 0.3, 0.36, 0.42, [0, 0.78, 0], "#f6f3ea", { lados: 18 }); // faldita
  cilindro(g, 0.24, 0.27, 0.55, [0, 1.25, 0], piel, { lados: 18 });
  esfera(g, 0.22, [0, 1.72, 0], piel);
  esfera(g, 0.23, [0, 1.78, -0.03], "#1f1d1c", [1, 0.75, 1]);
  const brazos = new THREE.Group();
  cilindro(brazos, 0.07, 0.07, 0.6, [-0.32, 1.2, 0.18], piel, { rot: [-0.9, 0, 0], lados: 8 });
  cilindro(brazos, 0.07, 0.07, 0.6, [0.32, 1.2, 0.18], piel, { rot: [-0.9, 0, 0], lados: 8 });
  g.add(brazos);
  padre.add(g);
  return { g, piernaI, piernaD };
};

const texturaNemes = () => {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const x = c.getContext("2d")!;
  for (let i = 0; i < 8; i++) {
    x.fillStyle = i % 2 ? "#3f6fb5" : "#f0c541";
    x.fillRect(0, i * 8, 64, 8);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

const faraon = (padre: THREE.Object3D) => {
  const g = new THREE.Group();
  const piel = "#b9835a";
  cilindro(g, 0.13, 0.13, 0.85, [-0.15, 0.42, 0], piel, { lados: 10 });
  cilindro(g, 0.13, 0.13, 0.85, [0.15, 0.42, 0], piel, { lados: 10 });
  cilindro(g, 0.38, 0.5, 0.6, [0, 0.95, 0], "#f6f3ea", { lados: 20 });
  caja(g, [0.25, 0.5, 0.05], [0, 0.95, 0.5], "#f0c541");
  cilindro(g, 0.34, 0.36, 0.8, [0, 1.6, 0], piel, { lados: 20 });
  cilindro(g, 0.42, 0.36, 0.14, [0, 1.95, 0], "#3f6fb5", { lados: 24 }); // collar
  cilindro(g, 0.42, 0.42, 0.06, [0, 1.88, 0], "#f0c541", { lados: 24 });
  esfera(g, 0.3, [0, 2.32, 0], piel);
  // nemes: tocado a rayas
  const nemes = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.52, 0.7, 4, 1), new THREE.MeshToonMaterial({ map: texturaNemes() }));
  nemes.rotation.y = Math.PI / 4;
  nemes.position.set(0, 2.32, -0.12);
  const bordeNemes = aristas(new THREE.CylinderGeometry(0.3, 0.52, 0.7, 4, 1));
  bordeNemes.position.copy(nemes.position);
  bordeNemes.rotation.copy(nemes.rotation);
  g.add(nemes, bordeNemes);
  esfera(g, 0.32, [0, 2.52, 0.02], "#f0c541", [1, 0.55, 1]);
  caja(g, [0.08, 0.25, 0.08], [0, 2.02, 0.26], "#3a2c22"); // barba
  [-1, 1].forEach((s) => esfera(g, 0.04, [s * 0.11, 2.36, 0.27], "#1d1d22"));
  // brazo que señala
  cilindro(g, 0.1, 0.1, 0.85, [0.55, 1.95, 0.2], piel, { rot: [-1.2, 0, -0.9], lados: 10 });
  cilindro(g, 0.1, 0.1, 0.7, [-0.42, 1.4, 0], piel, { rot: [0, 0, 0.15], lados: 10 });
  // bastón
  cilindro(g, 0.04, 0.04, 1.6, [-0.52, 1.2, 0.1], "#f0c541", { lados: 8 });
  g.scale.setScalar(1.25);
  g.position.set(-7, 0, 8);
  g.rotation.y = 0.5;
  padre.add(g);
  return g;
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
    o.g.position.set(-2.4 - i * 1.0, 0, (i % 2 ? 0.35 : -0.35));
    o.g.rotation.y = -Math.PI / 2;
    return o;
  });
  const aguador = egipcio(trineo, 3);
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

  return { raiz, sol, keops, monton, base, capas, rampa, trineo, obreros, aguador, mojado, gotas, camara, descarga, losas, flechas, barcaGranito, rev, corte, punta };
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
  m.keops.scale.setScalar(1.25 * Math.max(0.001, kK));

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
    [...m.obreros, m.aguador].forEach((o, i) => {
      const s = anda ? Math.sin(t * 7 + i * 1.3) * 0.5 : 0;
      o.piernaI.rotation.x = s;
      o.piernaD.rotation.x = -s;
      o.g.position.y = anda ? Math.abs(Math.sin(t * 7 + i * 1.3)) * 0.04 : 0;
    });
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
  if (trBa) m.barcaGranito.position.set(interpolate(t, [trBa.ini - 0.2, trBa.ini + 6], [-26, -4], clamp), Math.sin(t * 2) * 0.05, -21);

  // revestimiento de abajo arriba
  const trRe = tr("revestimiento");
  const subida = trRe ? interpolate(t, [trRe.ini, trRe.ini + 3.2], [0, 1], { ...clamp, easing: suave }) : 0;
  m.rev.visible = subida > 0.001;
  m.corte.constant = 0.2 + subida * (ALTO + 0.9);
  m.punta.visible = subida > 0.98;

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
