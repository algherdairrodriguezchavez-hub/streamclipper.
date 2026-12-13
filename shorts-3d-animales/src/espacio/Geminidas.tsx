// MOTOR DEL ESPACIO — «Las Gemínidas»: mismo estilo «dibujo 3D» (pastel, contorno negro, subtítulos palabra a
// palabra, rótulos amarillos centrados arriba). Dos decorados unidos por cortes:
//  · la Tierra: un cerro de noche con amigos en una manta mirando la lluvia de estrellas (montañas, pinos,
//    cabaña, lago, la ciudad iluminada a lo lejos, reloj despertador y telescopio);
//  · el espacio: el Sol, la órbita de la Tierra, el asteroide Faetón que se calienta, se agrieta y suelta polvo,
//    el rastro de polvo y los granitos que se queman en la atmósfera.
import React, { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, Audio, Easing, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { FPS, aristas, casco, caja, cilindro, esfera, mat, pieza, rnd } from "../motor/estilo";
import { Tiempos, momentoEn } from "../motor/voz";
import { Icono } from "../motor/iconos";
import { Problema } from "../motor/idea";
import { cargarFuente } from "../motor/fuentes";
import { Marca, Nombre, Subtitulo, Toma } from "../misterio/Misterio";
import { crearHumano, Humano } from "../construccion/humano";
import { COLA_CANAL, NotaCanal, Paso, brillo, camaraDe, enSala, halo, lienzo, posCam, proyectar } from "./SenalWow";

type V3 = [number, number, number];
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export type PiezaGem =
  | "cometa" | "faeton" | "calor" | "termometro" | "grietas" | "polvo" | "rastro" | "granos" | "cien" | "uno" | "deseo";
export type PlanoGem =
  | "cielo" | "amigos" | "general" | "radiante" | "ciudad" | "oscuro" | "reloj" | "telescopio" | "final"
  | "sistema" | "cometa" | "faeton" | "calor" | "grietas" | "rastro" | "atmosfera" | "cien";
export type Tachable = "cometa" | "ciudad" | "telescopio";

export type MomentoGem = {
  en: string | [string, number];
  pon?: PiezaGem;
  quita?: PiezaGem | PiezaGem[];
  nombre?: string;
  marca?: string;
  problema?: Problema;
  donde?: V3;
  tacha?: Tachable;
  lluvia?: number; // cuántas estrellas fugaces (0-1)
  camara?: PlanoGem;
};

export type IdeaGem = {
  titulo: string;
  subir?: string;
  tags?: string;
  musica?: "alegre" | "tranquilo" | "curioso";
  canal?: { nombre: string; usuario: string };
  momentos: MomentoGem[];
};

type Hecho = MomentoGem & { t: number; k: number };

// ---------------------------------------------------------------- sitios
const SX = 1000; // el espacio está lejos: se llega con un corte
const SOL: V3 = [SX, 0, 0];
const R_TIERRA_ORB = 40;
// órbita de Faetón (elipse con el Sol en un foco): perihelio 8, afelio 95
const A_F = 51.5;
const E_F = 0.845;
const INCL = 0.12;
const orbF = (th: number): V3 => {
  const r = (A_F * (1 - E_F * E_F)) / (1 + E_F * Math.cos(th));
  const x = Math.cos(th) * r;
  const z = Math.sin(th) * r;
  return [SOL[0] + x, Math.sin(th) * r * Math.sin(INCL) * 0.6, SOL[2] + z];
};
const TH_CRUCE = (138 * Math.PI) / 180; // donde la órbita de Faetón corta la de la Tierra
const TH_LEJOS = (-125 * Math.PI) / 180;
const TIERRA_CRUCE: V3 = [SOL[0] + Math.cos(TH_CRUCE) * R_TIERRA_ORB, 0, SOL[2] + Math.sin(TH_CRUCE) * R_TIERRA_ORB];
const P_LEJOS = orbF(TH_LEJOS);
const P_PERI = orbF(0.32);
const COMETA: V3 = [SX - 70, 14, 75];
const CIEN: V3 = [SX + 30, 0, 260];
const CIUDAD: V3 = [-170, 0, -60];
const RELOJ: V3 = [0.95, 0, 0.9];
const TELE: V3 = [2.3, 0, -0.6];
const RAD = new THREE.Vector3(-0.1, 0.52, -0.85).normalize(); // radiante (Géminis)
const CUPULA = 190;

const PLANOS: Record<PlanoGem, Toma> = {
  cielo: { mira: [0, 30, -60], dist: 82, elev: -20, az: 4 },
  amigos: { mira: [0.2, 0.45, 0.1], dist: 7.2, elev: 34, az: 22 },
  general: { mira: [0, 10, -30], dist: 72, elev: 7, az: 28 },
  radiante: { mira: [RAD.x * 120, RAD.y * 120, RAD.z * 120], dist: 70, elev: -14, az: 0 },
  ciudad: { mira: [CIUDAD[0], 12, CIUDAD[2]], dist: 95, elev: 6, az: 62 },
  oscuro: { mira: [0, 5, -20], dist: 48, elev: 6, az: -24 },
  reloj: { mira: [RELOJ[0], 0.28, RELOJ[2]], dist: 1.7, elev: 16, az: 10 },
  telescopio: { mira: [TELE[0], 1.0, TELE[2]], dist: 4.6, elev: 10, az: 30 },
  final: { mira: [0, 3, 0], dist: 12, elev: 8, az: 168 },
  sistema: { mira: [SX - 15, 0, 5], dist: 175, elev: 52, az: 10 },
  cometa: { mira: [COMETA[0] - 7.5, COMETA[1] + 1.4, COMETA[2] + 8], dist: 72, elev: 12, az: 47 },
  faeton: { mira: P_LEJOS, dist: 11, elev: 8, az: -20 },
  calor: { mira: [SX + 5, 0, 3], dist: 52, elev: 30, az: 20 },
  grietas: { mira: P_PERI, dist: 12, elev: 20, az: -20 },
  rastro: { mira: [SX - 12, 0, 8], dist: 165, elev: 40, az: 40 },
  atmosfera: { mira: TIERRA_CRUCE, dist: 19, elev: 8, az: 60 },
  cien: { mira: [CIEN[0], CIEN[1] + 0.3, CIEN[2]], dist: 36, elev: 42, az: 0 },
};

// ---------------------------------------------------------------- texturas
const texturaTierra = () =>
  lienzo(512, 256, (x) => {
    x.fillStyle = "#3f7fd0";
    x.fillRect(0, 0, 512, 256);
    const blob = (cx: number, cy: number, r: number, color: string, k: number) => {
      x.fillStyle = color;
      for (let i = 0; i < 14; i++) {
        x.beginPath();
        x.arc(cx + (rnd(k, i) - 0.5) * r * 1.6, cy + (rnd(k, i + 40) - 0.5) * r, r * (0.35 + rnd(k, i + 80) * 0.4), 0, Math.PI * 2);
        x.fill();
      }
    };
    blob(110, 90, 50, "#6fbf5a", 1);
    blob(140, 170, 34, "#7fc865", 2);
    blob(270, 80, 55, "#8cc96a", 3);
    blob(290, 150, 40, "#d9c07a", 4);
    blob(410, 100, 45, "#6fbf5a", 5);
    blob(430, 190, 22, "#7fc865", 6);
    x.fillStyle = "#f4f8ff";
    x.fillRect(0, 0, 512, 14);
    x.fillRect(0, 242, 512, 14);
  });
const texturaNubes = () =>
  lienzo(512, 256, (x) => {
    x.clearRect(0, 0, 512, 256);
    x.fillStyle = "rgba(255,255,255,0.85)";
    for (let i = 0; i < 40; i++) {
      x.beginPath();
      x.ellipse(rnd(i, 91) * 512, 30 + rnd(i, 92) * 196, 18 + rnd(i, 93) * 26, 5 + rnd(i, 94) * 6, 0, 0, Math.PI * 2);
      x.fill();
    }
  });
const texturaVentanas = (encendidas: number) =>
  lienzo(
    64,
    128,
    (x) => {
      x.fillStyle = "#4a4f6e";
      x.fillRect(0, 0, 64, 128);
      for (let f = 0; f < 8; f++)
        for (let c = 0; c < 4; c++) {
          x.fillStyle = rnd(f * 7 + c, 5) < encendidas ? "#ffd77a" : "#323650";
          x.fillRect(6 + c * 15, 6 + f * 15, 9, 9);
        }
    },
    [1, 1],
  );
const texturaReloj = () =>
  lienzo(256, 256, (x) => {
    x.fillStyle = "#fbfaf2";
    x.fillRect(0, 0, 256, 256);
    x.fillStyle = "#2d2d33";
    x.font = "bold 34px Georgia, serif";
    x.textAlign = "center";
    x.textBaseline = "middle";
    for (let h = 1; h <= 12; h++) {
      const a = (h / 12) * Math.PI * 2;
      x.fillText(String(h), 128 + Math.sin(a) * 92, 128 - Math.cos(a) * 92);
    }
    for (let m = 0; m < 60; m++) {
      const a = (m / 60) * Math.PI * 2;
      x.fillRect(128 + Math.sin(a) * 116 - 1.5, 128 - Math.cos(a) * 116 - 1.5, 3, 3);
    }
  });

// ---------------------------------------------------------------- piezas
const pino = (padre: THREE.Object3D, x: number, z: number, s: number, i: number) => {
  const g = new THREE.Group();
  cilindro(g, 0.25, 0.35, 1.6, [0, 0.8, 0], "#6b4a33", { lados: 8 });
  const verdes = ["#3f6f55", "#4a7d5f", "#36614c"];
  [[2.2, 2.6, 1.6], [1.75, 2.2, 3.0], [1.2, 1.9, 4.3]].forEach(([r, h, y], k) =>
    pieza(g, new THREE.ConeGeometry(r, h, 9), verdes[(i + k) % 3], [0, y, 0], { umbral: 40 }),
  );
  g.position.set(x, 0, z);
  g.scale.setScalar(s);
  g.rotation.y = rnd(i, 3) * 6;
  padre.add(g);
};

const montana = (padre: THREE.Object3D, x: number, z: number, r: number, h: number, i: number) => {
  pieza(padre, new THREE.ConeGeometry(r, h, 7), i % 2 ? "#5b6a8f" : "#66749a", [x, h / 2 - 1, z], { rot: [0, rnd(i, 4), 0], umbral: 40 });
  pieza(padre, new THREE.ConeGeometry(r * 0.3, h * 0.3, 7), "#eef2fa", [x, h - 1 - h * 0.15 + 0.05, z], { rot: [0, rnd(i, 4), 0], umbral: 40 });
};

const sentado = (h: Humano) => {
  h.cuerpo.position.y = -0.47;
  h.piernas.forEach((p) => {
    p.cadera.rotation.x = -1.45;
    p.rodilla.rotation.x = 1.35;
  });
};

/** Un meteoro: cabeza brillante y estela. */
const meteoro = (padre: THREE.Object3D, ancho: number) => {
  const g = new THREE.Group();
  const geo = new THREE.CylinderGeometry(ancho, 0.02, 1, 8, 1, true);
  geo.translate(0, -0.5, 0);
  const estela = new THREE.Mesh(geo, halo("#bfefff", 0.85));
  const estela2 = new THREE.Mesh(geo, halo("#ffffff", 0.9));
  estela2.scale.set(0.45, 1, 0.45);
  const cabeza = new THREE.Mesh(new THREE.SphereGeometry(ancho * 1.5, 10, 8), brillo("#ffffff"));
  const resplandor = new THREE.Mesh(new THREE.SphereGeometry(ancho * 4, 10, 8), halo("#9fe6ff", 0.35));
  g.add(estela, estela2, cabeza, resplandor);
  g.visible = false;
  padre.add(g);
  return { g, estela, estela2 };
};

const colocarEntre = (g: THREE.Object3D, cola: THREE.Vector3, cabeza: THREE.Vector3) => {
  g.position.copy(cabeza);
  const d = cabeza.clone().sub(cola);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  return d.length();
};

/** Roca irregular (Faetón): icosaedro con bultos fijos. */
const rocaGeo = (r: number, semilla: number) => {
  const geo = new THREE.IcosahedronGeometry(r, 3);
  const p = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const cache = new Map<string, number>();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const key = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
    let k = cache.get(key);
    if (k === undefined) {
      const n = v.clone().normalize();
      k = 1 + Math.sin(n.x * 3.1 + semilla) * 0.09 + Math.sin(n.y * 4.3 + semilla * 2) * 0.08 + Math.sin(n.z * 5.7 + semilla * 3) * 0.06 + (rnd(i % 97, semilla) - 0.5) * 0.03;
      cache.set(key, k);
    }
    v.multiplyScalar(k);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
};

// ---------------------------------------------------------------- el mundo
type Mundo = ReturnType<typeof crearMundo>;

const crearMundo = () => {
  const raiz = new THREE.Group();

  // ================= LA TIERRA: cerro de noche
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), mat("#4f7d5a"));
  suelo.rotation.x = -Math.PI / 2;
  raiz.add(suelo);
  // el cerro donde están los amigos
  const cerro = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20), mat("#5f8f63"));
  cerro.scale.set(22, 2.2, 22);
  cerro.position.set(0, -2.2, 0);
  raiz.add(cerro);
  // colinas y montañas nevadas
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.2;
    const c = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), mat(i % 2 ? "#456f52" : "#4f7b5b"));
    c.scale.set(35 + rnd(i, 5) * 25, 8 + rnd(i, 6) * 8, 25);
    c.position.set(Math.cos(a) * 120, -2, Math.sin(a) * 120);
    c.rotation.y = -a;
    raiz.add(c);
  }
  for (let i = 0; i < 11; i++) {
    const a = -Math.PI / 2 - 1.2 + (i / 10) * 2.4;
    montana(raiz, Math.cos(a) * 165, Math.sin(a) * 165, 22 + rnd(i, 7) * 14, 34 + rnd(i, 8) * 26, i);
  }
  // pinos
  let k = 0;
  for (let i = 0; i < 110; i++) {
    const a = rnd(i, 11) * Math.PI * 2;
    const r = 14 + rnd(i, 12) * 95;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (Math.abs(x - 22) < 14 && Math.abs(z + 45) < 9) continue; // el lago
    if (Math.abs(x + 26) < 6 && Math.abs(z + 30) < 6) continue; // la cabaña
    pino(raiz, x, z, 0.8 + rnd(i, 13) * 0.9, k++);
  }
  // cabaña con ventana encendida y humo
  const cab = new THREE.Group();
  caja(cab, [5, 3.2, 4], [0, 1.6, 0], "#9a6b48");
  for (let f = 0; f < 5; f++) caja(cab, [5.1, 0.12, 4.1], [0, 0.4 + f * 0.62, 0], "#7d5538");
  pieza(cab, new THREE.ConeGeometry(4.2, 2.6, 4), "#5b3b2c", [0, 4.5, 0], { rot: [0, Math.PI / 4, 0], esc: [1, 1, 0.85] });
  caja(cab, [0.7, 1.8, 0.7], [1.4, 5, -0.6], "#8a8e99");
  const vent = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.0), brillo("#ffd77a"));
  vent.position.set(-1, 1.9, 2.02);
  const puerta = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.8), mat("#5b3b2c"));
  puerta.position.set(1.1, 0.9, 2.02);
  cab.add(vent, puerta);
  const humo = Array.from({ length: 6 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), new THREE.MeshToonMaterial({ color: "#aab1c4", transparent: true, opacity: 0.6 }));
    m.userData.i = i;
    cab.add(m);
    return m;
  });
  cab.position.set(-26, 0, -30);
  cab.rotation.y = 0.5;
  raiz.add(cab);
  // lago con reflejos
  const lago = new THREE.Mesh(new THREE.CircleGeometry(1, 40), brillo("#2c3a6e"));
  lago.rotation.x = -Math.PI / 2;
  lago.scale.set(13, 7, 1);
  lago.position.set(22, 0.05, -45);
  raiz.add(lago);
  const reflejos = Array.from({ length: 14 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.12), brillo("#c9d8ff"));
    m.rotation.x = -Math.PI / 2;
    m.position.set(22 + (rnd(i, 31) - 0.5) * 18, 0.08, -45 + (rnd(i, 32) - 0.5) * 9);
    raiz.add(m);
    return m;
  });
  // la ciudad a lo lejos (contaminación lumínica)
  const ciudad = new THREE.Group();
  const texs = [texturaVentanas(0.7), texturaVentanas(0.5), texturaVentanas(0.85)];
  for (let i = 0; i < 34; i++) {
    const h = 6 + rnd(i, 41) * 22;
    const w = 4 + rnd(i, 42) * 4;
    const m = new THREE.MeshBasicMaterial({ map: texs[i % 3], toneMapped: false });
    pieza(ciudad, new THREE.BoxGeometry(w, h, w), m, [(rnd(i, 43) - 0.5) * 70, h / 2, (rnd(i, 44) - 0.5) * 40]);
  }
  const brilloCiudad = new THREE.Mesh(new THREE.SphereGeometry(60, 30, 16, 0, Math.PI * 2, 0, Math.PI / 2), halo("#ffae5a", 0.16));
  brilloCiudad.scale.set(1, 0.6, 1);
  ciudad.add(brilloCiudad);
  ciudad.position.set(...CIUDAD);
  raiz.add(ciudad);

  // la manta con los amigos
  const manta = new THREE.Group();
  const texManta = lienzo(
    128,
    128,
    (x) => {
      x.fillStyle = "#d9655a";
      x.fillRect(0, 0, 128, 128);
      x.fillStyle = "#f4e3c1";
      for (let i = 0; i < 4; i++) {
        x.fillRect(i * 32 + 12, 0, 8, 128);
        x.fillRect(0, i * 32 + 12, 128, 8);
      }
    },
    [3, 2],
  );
  pieza(manta, new THREE.BoxGeometry(3.6, 0.06, 2.8), new THREE.MeshToonMaterial({ map: texManta }), [0, 0.03, 0]);
  raiz.add(manta);
  const tumbado = (o: Parameters<typeof crearHumano>[0], x: number, z: number, giro: number) => {
    const h = crearHumano(o);
    h.g.rotation.set(-Math.PI / 2, 0, giro);
    h.g.position.set(x, 0.17, z);
    h.brazos[0].hombro.rotation.set(0, 0, -0.35);
    h.brazos[1].hombro.rotation.set(0, 0, 0.35);
    raiz.add(h.g);
    return h;
  };
  const amigo1 = tumbado({ piel: "#f1c9a5", pelo: "#6b4a2f", torsoRopa: "#5b8fc9", mangas: "#5b8fc9", pantalon: "#3d4a66", gorro: "#f7d774" }, -0.65, 1.05, 0.12);
  const amigo2 = tumbado({ piel: "#b9835a", pelo: "#20201f", torsoRopa: "#94c08c", mangas: "#94c08c", pantalon: "#4a4a55", gorro: "#d9655a" }, 0.45, 1.0, -0.08);
  const amiga3 = crearHumano({ piel: "#d9a77c", pelo: "#3b2d26", torsoRopa: "#c9a0dc", mangas: "#c9a0dc", pantalon: "#3d4a66", gorro: "#8fb8d9" });
  sentado(amiga3);
  amiga3.g.position.set(1.35, 0.06, -0.7);
  amiga3.g.rotation.y = Math.PI + 0.25;
  raiz.add(amiga3.g);
  // farolillo, termo, mochila
  const farol = new THREE.Group();
  cilindro(farol, 0.12, 0.14, 0.05, [0, 0.03, 0], "#3d4a66");
  const vidrio = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.22, 12), brillo("#ffd77a"));
  vidrio.position.y = 0.17;
  farol.add(vidrio, new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 8), halo("#ffcf6a", 0.18)));
  cilindro(farol, 0.12, 0.12, 0.04, [0, 0.3, 0], "#3d4a66");
  farol.children[farol.children.length - 1].position.y = 0.3;
  farol.position.set(-1.55, 0.06, -1.0);
  raiz.add(farol);
  cilindro(raiz, 0.08, 0.08, 0.36, [-1.35, 0.24, 0.0], "#d9655a");
  caja(raiz, [0.6, 0.7, 0.35], [-1.95, 0.35, 0.5], "#7fae7a");
  // reloj despertador (las agujas se mueven hasta las 12)
  const reloj = new THREE.Group();
  const cuerpoR = cilindro(reloj, 0.2, 0.2, 0.12, [0, 0, 0], "#d9655a", { rot: [Math.PI / 2, 0, 0], lados: 28 });
  void cuerpoR;
  const cara = new THREE.Mesh(new THREE.CircleGeometry(0.17, 32), new THREE.MeshBasicMaterial({ map: texturaReloj(), toneMapped: false }));
  cara.position.z = 0.062;
  reloj.add(cara);
  [-1, 1].forEach((s) => {
    esfera(reloj, 0.075, [s * 0.13, 0.2, 0], "#f0c541", [1, 0.6, 1], 0.08);
    cilindro(reloj, 0.015, 0.015, 0.12, [s * 0.12, -0.2, 0], "#3d4a66", { rot: [0, 0, s * 0.4], lados: 6 });
  });
  const aguja = (largo: number, ancho: number) => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.BoxGeometry(ancho, largo, 0.01), new THREE.MeshBasicMaterial({ color: "#2d2d33" }));
    m.position.y = largo / 2;
    g.add(m);
    g.position.z = 0.068;
    reloj.add(g);
    return g;
  };
  const horaria = aguja(0.09, 0.02);
  const minutero = aguja(0.13, 0.013);
  reloj.position.set(RELOJ[0], 0.28, RELOJ[2]);
  reloj.rotation.x = -0.1;
  raiz.add(reloj);
  // telescopio (que no hace falta)
  const tele = new THREE.Group();
  [0, 2.1, 4.2].forEach((a) => {
    const pata = cilindro(tele, 0.03, 0.03, 1.3, [Math.sin(a) * 0.32, 0.6, Math.cos(a) * 0.32], "#3d4a66", { lados: 6 });
    pata.rotation.set(Math.cos(a) * 0.25, 0, -Math.sin(a) * 0.25);
  });
  const tubo = new THREE.Group();
  cilindro(tubo, 0.13, 0.13, 1.3, [0, 0, 0], "#f4f3ee");
  cilindro(tubo, 0.15, 0.15, 0.12, [0, 0.62, 0], "#3d4a66");
  cilindro(tubo, 0.04, 0.04, 0.2, [0, -0.7, 0], "#3d4a66", { lados: 8 });
  tubo.position.set(0, 1.35, 0);
  tubo.rotation.set(-0.8, 0, 0.2);
  tele.add(tubo);
  tele.position.set(...TELE);
  raiz.add(tele);

  // cielo de la Tierra: estrellas, Vía Láctea, Géminis
  const cielo = new THREE.Group();
  const geoE = new THREE.SphereGeometry(0.3, 6, 4);
  const estrellas = new THREE.InstancedMesh(geoE, brillo("#fff8dc"), 520);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 520; i++) {
    const a = rnd(i, 7) * Math.PI * 2;
    const e = 0.06 + Math.asin(rnd(i, 8)) * 1.0;
    const s = 0.5 + rnd(i, 9) * rnd(i, 10) * 2.4;
    m4.compose(new THREE.Vector3(Math.cos(a) * Math.cos(e) * 215, Math.sin(e) * 215, Math.sin(a) * Math.cos(e) * 215), new THREE.Quaternion(), new THREE.Vector3(s, s, s));
    estrellas.setMatrixAt(i, m4);
  }
  cielo.add(estrellas);
  const via = new THREE.InstancedMesh(geoE, halo("#c8d4ff", 0.45), 700);
  for (let i = 0; i < 700; i++) {
    const u = rnd(i, 61) * Math.PI;
    const desv = (rnd(i, 62) + rnd(i, 63) - 1) * 0.16;
    const d = new THREE.Vector3(Math.cos(u), Math.sin(u) * 0.75 + 0.15, -Math.sin(u) * 0.6 - 0.4 + desv).normalize().multiplyScalar(214);
    const s = 0.5 + rnd(i, 64) * 1.2;
    m4.compose(d, new THREE.Quaternion(), new THREE.Vector3(s, s, s));
    via.setMatrixAt(i, m4);
  }
  cielo.add(via);
  // Cástor y Pólux, con el dibujo de Géminis
  const gem: [number, number][] = [[0, 0], [1.2, 0.3], [-0.3, -1.5], [0.8, -1.4], [-0.6, -3.2], [0.7, -3.3], [-1.0, -4.4], [1.3, -4.6]];
  const ejeX = new THREE.Vector3().crossVectors(RAD, new THREE.Vector3(0, 1, 0)).normalize();
  const ejeY = new THREE.Vector3().crossVectors(ejeX, RAD).normalize();
  const pg = gem.map(([a, b]) => RAD.clone().multiplyScalar(205).addScaledVector(ejeX, a * 7).addScaledVector(ejeY, b * 7 + 10));
  pg.forEach((p, i) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(i < 2 ? 1.1 : 0.7, 10, 8), brillo(i < 2 ? "#fff1b8" : "#e8f0ff"));
    s.position.copy(p);
    const hs = new THREE.Mesh(new THREE.SphereGeometry(i < 2 ? 2.6 : 1.6, 10, 8), halo("#ffe9a8", 0.25));
    hs.position.copy(p);
    cielo.add(s, hs);
  });
  [[0, 2], [2, 4], [4, 6], [1, 3], [3, 5], [5, 7], [0, 1]].forEach(([a, b]) => {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, pg[a].distanceTo(pg[b]), 5), brillo("#8fb3ff", 0.5));
    l.position.copy(pg[a]).add(pg[b]).multiplyScalar(0.5);
    l.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pg[b].clone().sub(pg[a]).normalize());
    cielo.add(l);
  });
  raiz.add(cielo);
  const meteoros = Array.from({ length: 26 }, (_, i) => ({ ...meteoro(raiz, 0.5 + rnd(i, 71) * 0.4), i }));
  const bolido = meteoro(raiz, 1.4);

  // ================= EL ESPACIO
  const esp = new THREE.Group();
  const estE = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 6, 4), brillo("#fff8dc"), 700);
  for (let i = 0; i < 700; i++) {
    const v = new THREE.Vector3(rnd(i, 81) - 0.5, rnd(i, 82) - 0.5, rnd(i, 83) - 0.5).normalize().multiplyScalar(420);
    const s = 0.6 + rnd(i, 84) * rnd(i, 85) * 3;
    m4.compose(v.add(new THREE.Vector3(SX, 0, 100)), new THREE.Quaternion(), new THREE.Vector3(s, s, s));
    estE.setMatrixAt(i, m4);
  }
  esp.add(estE);
  // Sol con su corona
  const sol = new THREE.Group();
  sol.add(new THREE.Mesh(new THREE.SphereGeometry(5, 32, 24), brillo("#ffd54a")), casco(new THREE.SphereGeometry(5, 32, 24), 0.03));
  [7, 10, 15].forEach((r, i) => sol.add(new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), halo(i ? "#ff9a3c" : "#ffd27a", [0.28, 0.1, 0.035][i]))));
  const rayos = new THREE.Group();
  for (let i = 0; i < 16; i++) {
    const r = new THREE.Mesh(new THREE.ConeGeometry(0.9, 4, 6), brillo(i % 2 ? "#ffb347" : "#ffe08a"));
    const a = (i / 16) * Math.PI * 2;
    r.position.set(Math.cos(a) * 6.4, 0, Math.sin(a) * 6.4);
    r.rotation.set(Math.PI / 2, 0, -a + Math.PI / 2);
    r.rotation.order = "YXZ";
    r.lookAt(r.position.clone().multiplyScalar(2));
    r.rotateX(Math.PI / 2);
    rayos.add(r);
  }
  sol.add(rayos);
  sol.position.set(...SOL);
  esp.add(sol);
  // órbitas
  const linea = (pts: THREE.Vector3[], color: string, op: number) => {
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color, dashSize: 1.6, gapSize: 1.1, transparent: true, opacity: op }));
    l.computeLineDistances();
    esp.add(l);
    return l;
  };
  linea(Array.from({ length: 201 }, (_, i) => new THREE.Vector3(SOL[0] + Math.cos((i / 200) * Math.PI * 2) * R_TIERRA_ORB, 0, SOL[2] + Math.sin((i / 200) * Math.PI * 2) * R_TIERRA_ORB)), "#8fc7ff", 0.8);
  const orbFL = linea(Array.from({ length: 301 }, (_, i) => new THREE.Vector3(...orbF((i / 300) * Math.PI * 2))), "#ffb36b", 0.85);
  // la Tierra
  const tierra = new THREE.Group();
  const geoT = new THREE.SphereGeometry(3, 40, 28);
  const globo = new THREE.Mesh(geoT, new THREE.MeshToonMaterial({ map: texturaTierra() }));
  const nubes = new THREE.Mesh(new THREE.SphereGeometry(3.08, 40, 28), new THREE.MeshToonMaterial({ map: texturaNubes(), transparent: true }));
  tierra.add(globo, nubes, casco(geoT, 0.03), new THREE.Mesh(new THREE.SphereGeometry(3.5, 32, 20), halo("#7fc4ff", 0.22)));
  esp.add(tierra);
  // Faetón
  const faeton = new THREE.Group();
  const geoF = rocaGeo(1.6, 3);
  const roca = new THREE.Mesh(geoF, mat("#8d7d6e", true));
  faeton.add(roca, casco(geoF, 0.03));
  for (let i = 0; i < 9; i++) {
    const n = new THREE.Vector3(rnd(i, 21) - 0.5, rnd(i, 22) - 0.5, rnd(i, 23) - 0.5).normalize();
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.22 + rnd(i, 24) * 0.25, 12, 8), mat("#6e5f52"));
    c.position.copy(n.multiplyScalar(1.62));
    c.scale.set(1, 1, 0.35);
    c.lookAt(c.position.clone().multiplyScalar(2));
    faeton.add(c);
  }
  const calorMat = new THREE.MeshBasicMaterial({ color: "#ff5a2a", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const calorM = new THREE.Mesh(geoF, calorMat);
  calorM.scale.setScalar(1.03);
  const auraMat = halo("#ff8a3c", 0);
  faeton.add(calorM, new THREE.Mesh(new THREE.SphereGeometry(2.6, 18, 12), auraMat));
  // grietas brillantes
  const grietas = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    let d = new THREE.Vector3(rnd(i, 25) - 0.5, rnd(i, 26) - 0.5, rnd(i, 27) - 0.5).normalize();
    const pts: THREE.Vector3[] = [];
    for (let j = 0; j < 7; j++) {
      pts.push(d.clone().multiplyScalar(1.75));
      d = d.add(new THREE.Vector3(rnd(i * 9 + j, 28) - 0.5, rnd(i * 9 + j, 29) - 0.5, rnd(i * 9 + j, 30) - 0.5).multiplyScalar(0.45)).normalize();
    }
    const curva = new THREE.CatmullRomCurve3(pts);
    const tubo2 = new THREE.Mesh(new THREE.TubeGeometry(curva, 24, 0.07, 6), brillo("#fff4a0"));
    grietas.add(tubo2);
  }
  grietas.visible = false;
  faeton.add(grietas);
  // polvo que suelta
  const polvo = Array.from({ length: 40 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.09 + rnd(i, 33) * 0.1, 8, 6), brillo(i % 3 ? "#c9b49a" : "#ffcf8a"));
    m.userData.dir = new THREE.Vector3(rnd(i, 34) - 0.5, rnd(i, 35) - 0.5, rnd(i, 36) - 0.5).normalize();
    m.visible = false;
    faeton.add(m);
    return m;
  });
  // termómetro
  const termo = new THREE.Group();
  const vidrioT = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 5, 16), new THREE.MeshBasicMaterial({ color: "#eaf4ff", transparent: true, opacity: 0.45, depthWrite: false }));
  vidrioT.position.y = 2.6;
  const bordeT = aristas(new THREE.CylinderGeometry(0.32, 0.32, 5, 16), 30);
  bordeT.position.y = 2.6;
  termo.add(vidrioT, bordeT);
  esfera(termo, 0.6, [0, 0, 0], "#e0413a");
  const columnaGeo = new THREE.CylinderGeometry(0.17, 0.17, 1, 12);
  columnaGeo.translate(0, 0.5, 0);
  const columna = new THREE.Mesh(columnaGeo, brillo("#ff3b30"));
  columna.position.y = 0.3;
  termo.add(columna);
  for (let i = 0; i < 9; i++) caja(termo, [0.3, 0.05, 0.05], [0.45, 0.6 + i * 0.5, 0], "#2d2d33");
  termo.visible = false;
  esp.add(faeton, termo);
  // rastro de polvo a lo largo de la órbita
  const N_R = 900;
  const rastro = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 6, 4), halo("#ffcf8a", 0.55), N_R);
  const posR = Array.from({ length: N_R }, (_, i) => {
    const th = (i / N_R) * Math.PI * 2;
    const p = new THREE.Vector3(...orbF(th));
    const ancho = 1.2 + 2.2 * (1 - Math.abs(Math.cos(th / 2)));
    p.add(new THREE.Vector3(rnd(i, 51) - 0.5, (rnd(i, 52) - 0.5) * 0.5, rnd(i, 53) - 0.5).multiplyScalar(ancho * 2));
    return { p, th, s: 0.6 + rnd(i, 54) * 1.2 };
  });
  rastro.visible = false;
  esp.add(rastro);
  // granitos que se queman al entrar en la atmósfera
  const granos = Array.from({ length: 22 }, (_, i) => ({ ...meteoro(esp, 0.09), i }));
  // cometa (bola de hielo y polvo)
  const cometa = new THREE.Group();
  const geoC = rocaGeo(1.3, 7);
  cometa.add(new THREE.Mesh(geoC, mat("#dfeefb")), casco(geoC, 0.04));
  cometa.add(new THREE.Mesh(new THREE.SphereGeometry(3.4, 20, 14), halo("#9fe6ff", 0.22)), new THREE.Mesh(new THREE.SphereGeometry(5.5, 20, 14), halo("#9fe6ff", 0.08)));
  const dirCola = new THREE.Vector3(...COMETA).sub(new THREE.Vector3(...SOL)).normalize();
  [[3.2, 26, 0.26, "#9fe6ff"], [2.2, 20, 0.22, "#fff4d6"]].forEach(([r, h, o, c], j) => {
    const geo = new THREE.ConeGeometry(r as number, h as number, 24, 1, true);
    geo.translate(0, -(h as number) / 2, 0);
    const m = new THREE.Mesh(geo, halo(c as string, o as number));
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dirCola.clone().add(new THREE.Vector3(0, j * 0.15, 0)).normalize());
    cometa.add(m);
  });
  const hielo = Array.from({ length: 16 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), brillo(i % 2 ? "#ffffff" : "#bfe7ff"));
    m.userData.i = i;
    cometa.add(m);
    return m;
  });
  cometa.position.set(...COMETA);
  cometa.visible = false;
  esp.add(cometa);
  // 100 montoncitos: lo que hay en la lluvia… y lo poquito que suelta Faetón hoy
  const cien = new THREE.Group();
  const cubos = Array.from({ length: 100 }, (_, i) => {
    const c = pieza(cien, new THREE.BoxGeometry(0.8, 0.8, 0.8), i === 0 ? brillo("#ffb347") : mat("#a8957f"), [(i % 10) * 1.1 - 4.95, 0, Math.floor(i / 10) * 1.1 - 4.95]);
    c.visible = false;
    return c;
  });
  cien.position.set(...CIEN);
  esp.add(cien);
  raiz.add(esp);

  return {
    raiz, humo, reflejos, amigo1, amigo2, amiga3, horaria, minutero, meteoros, bolido, vidrio,
    sol, rayos, tierra, nubes, faeton, roca, calorMat, auraMat, grietas, polvo, termo, columna, rastro, posR, granos,
    cometa, hielo, cubos, orbFL,
  };
};

// ---------------------------------------------------------------- cuándo está cada pieza
type Tramo = { ini: number; fin: number };
const tramos = (hechos: Hecho[], p: PiezaGem, finVideo: number): Tramo[] => {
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

const lluviaEn = (hechos: Hecho[], t: number) => {
  let v = 0.35;
  let antes = 0.35;
  let desde = -99;
  for (const h of hechos) {
    if (h.t > t) break;
    if (h.lluvia !== undefined) {
      antes = v;
      v = h.lluvia;
      desde = h.t;
    }
  }
  return antes + (v - antes) * interpolate(t, [desde, desde + 0.8], [0, 1], clamp);
};

// Faetón recorre su órbita: lejos → perihelio (cuando la voz dice «Sol»)
const thFaeton = (hechos: Hecho[], t: number) => {
  const tc = hechos.find((h) => h.pon === "calor")?.t;
  if (tc === undefined || t < tc) return TH_LEJOS;
  return interpolate(t, [tc, tc + 2.0], [TH_LEJOS, 0.32], { ...clamp, easing: Easing.inOut(Easing.cubic) });
};

const posTacha = (q: Tachable): V3 => (q === "cometa" ? COMETA : q === "ciudad" ? [CIUDAD[0], 12, CIUDAD[2]] : [TELE[0], 1.4, TELE[2]]);

const Escena: React.FC<{ hechos: Hecho[]; mundo: Mundo; lista: Paso[]; fin: number }> = ({ hechos, mundo, lista, fin }) => {
  const f = useCurrentFrame();
  const t = f / FPS;
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const c = posCam(lista, t);
  useLayoutEffect(() => {
    camera.fov = 38;
    camera.near = 0.1;
    camera.far = 900;
    camera.position.copy(c.pos);
    camera.lookAt(c.mira);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  });
  const T = useMemo(() => {
    const todas: PiezaGem[] = ["cometa", "faeton", "calor", "termometro", "grietas", "polvo", "rastro", "granos", "cien", "uno", "deseo"];
    return Object.fromEntries(todas.map((p) => [p, tramos(hechos, p, fin)])) as Record<PiezaGem, Tramo[]>;
  }, [hechos, fin]);
  const M = mundo;
  const espacio = c.sala;

  // ---------- la Tierra
  M.humo.forEach((m, i) => {
    const u = (t * 0.25 + i / M.humo.length) % 1;
    m.position.set(1.4 + Math.sin(u * 6 + i) * 0.3, 6 + u * 5, -0.6);
    m.scale.setScalar(0.5 + u * 1.3);
    (m.material as THREE.MeshToonMaterial).opacity = 0.6 * (1 - u);
  });
  M.reflejos.forEach((m, i) => (m.scale.x = 0.6 + Math.abs(Math.sin(t * 1.5 + i * 1.7)) * 0.8));
  (M.vidrio.material as THREE.MeshBasicMaterial).color.set(Math.sin(t * 13) > -0.8 ? "#ffd77a" : "#ffc15a");
  // la amiga sentada señala el cielo; los demás miran arriba
  const a3 = M.amiga3;
  a3.brazos[1].hombro.rotation.set(-2.5 + Math.sin(t * 1.3) * 0.1, 0, 0.3);
  a3.brazos[1].codo.rotation.set(-0.1, 0, 0);
  a3.brazos[0].hombro.rotation.set(-0.3, 0, -0.5);
  a3.brazos[0].codo.rotation.set(-0.6, 0, 0);
  a3.cabeza.rotation.set(-0.55, Math.sin(t * 0.7) * 0.2, 0);
  M.amigo1.cabeza.rotation.y = Math.sin(t * 0.5) * 0.25;
  M.amigo2.cabeza.rotation.y = Math.sin(t * 0.6 + 1) * 0.25;
  // el reloj: de las 11:40 a las 12:00 cuando la voz dice «medianoche»
  const tm = hechos.find((h) => h.camara === "reloj")?.t ?? 999;
  const min = interpolate(t, [tm, tm + 1.3], [40, 60], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  M.minutero.rotation.z = -(min / 60) * Math.PI * 2;
  M.horaria.rotation.z = -((11 + min / 60) / 12) * Math.PI * 2;

  // estrellas fugaces desde el radiante
  const lluvia = lluviaEn(hechos, t);
  const nAct = Math.round(4 + lluvia * 22);
  M.meteoros.forEach((m) => {
    const i = m.i;
    const periodo = 1.4 + rnd(i, 72) * 1.8;
    const fase = rnd(i, 73) * periodo;
    const u = ((t + fase) % periodo) / 0.75; // vive 0,75 s
    const ronda = Math.floor((t + fase) / periodo);
    m.g.visible = !espacio && i < nAct && u < 1;
    if (!m.g.visible) return;
    const ang = rnd(i * 31 + ronda, 74) * Math.PI * 2;
    const ejeX = new THREE.Vector3().crossVectors(RAD, new THREE.Vector3(0, 1, 0)).normalize();
    const ejeY = new THREE.Vector3().crossVectors(ejeX, RAD).normalize();
    const lado = ejeX.clone().multiplyScalar(Math.cos(ang)).addScaledVector(ejeY, Math.sin(ang));
    const a0 = 0.06 + rnd(i * 17 + ronda, 75) * 0.35;
    const largo = 0.12 + rnd(i * 13 + ronda, 76) * 0.14;
    const dir = (aa: number) => RAD.clone().addScaledVector(lado, aa).normalize().multiplyScalar(CUPULA);
    const cab = dir(a0 + largo * u);
    const cola = dir(a0 + largo * Math.max(0, u - 0.55));
    const L = colocarEntre(m.g, cola, cab);
    const fade = Math.sin(Math.min(1, u) * Math.PI);
    m.estela.scale.set(fade, L, fade);
    m.estela2.scale.set(0.45 * fade, L, 0.45 * fade);
    m.g.children[2].scale.setScalar(fade);
    m.g.children[3].scale.setScalar(fade);
  });
  // el gran meteoro del deseo
  const trD = T.deseo[0];
  const uD = trD ? (t - trD.ini - 0.3) / 1.6 : -1;
  M.bolido.g.visible = !espacio && uD > 0 && uD < 1;
  if (M.bolido.g.visible) {
    const ini = new THREE.Vector3(-35, 16, 32);
    const finB = new THREE.Vector3(35, 9, 30);
    const cab = ini.clone().lerp(finB, uD);
    const cola = ini.clone().lerp(finB, Math.max(0, uD - 0.4));
    const L = colocarEntre(M.bolido.g, cola, cab);
    const fade = Math.sin(uD * Math.PI);
    M.bolido.estela.scale.set(fade, L, fade);
    M.bolido.estela2.scale.set(0.45 * fade, L, 0.45 * fade);
  }

  // ---------- el espacio
  M.rayos.rotation.y = t * 0.15;
  M.sol.scale.setScalar(1 + Math.sin(t * 2) * 0.02);
  // la Tierra va por su órbita y llega al cruce cuando la voz dice «atraviesa»
  const tR = T.rastro[0]?.ini ?? 999;
  const thT = interpolate(t, [tR - 1, tR + 2.6], [TH_CRUCE - 0.5, TH_CRUCE], clamp);
  M.tierra.position.set(SOL[0] + Math.cos(thT) * R_TIERRA_ORB, 0, SOL[2] + Math.sin(thT) * R_TIERRA_ORB);
  M.tierra.rotation.y = t * 0.4;
  M.nubes.rotation.y = t * 0.08;
  // Faetón
  const kF = aparece(t, tramoEn(T.faeton, t, 0.4), 0.6);
  M.faeton.visible = kF > 0.01 || t > (T.faeton[0]?.ini ?? 999);
  M.faeton.position.set(...orbF(thFaeton(hechos, t)));
  M.faeton.rotation.set(t * 0.2, t * 0.35, 0);
  const sF = T.faeton[0] && t < T.faeton[0].ini + 0.7 ? Math.max(0.001, kF) : 1;
  M.faeton.scale.setScalar(sF);
  const trC = T.calor[0];
  const calor = trC ? interpolate(t, [trC.ini + 0.8, trC.ini + 3.5], [0, 1], clamp) : 0;
  M.calorMat.opacity = calor * (0.22 + Math.sin(t * 6) * 0.05);
  M.auraMat.opacity = calor * 0.12;
  const trG = T.grietas[0];
  M.grietas.visible = !!trG && t > trG.ini;
  if (trG) M.grietas.children.forEach((g, i) => (g.visible = t > trG.ini + i * 0.06));
  const trP = T.polvo[0];
  M.polvo.forEach((p, i) => {
    const u = trP ? ((t - trP.ini) * 0.5 + rnd(i, 37)) % 1 : 0;
    p.visible = !!trP && t > trP.ini + rnd(i, 38) * 0.3;
    p.position.copy(p.userData.dir as THREE.Vector3).multiplyScalar(1.7 + u * 4.5);
    p.scale.setScalar(1 - u * 0.6);
  });
  // termómetro junto a Faetón
  const trTe = tramoEn(T.termometro, t, 0.4);
  const kTe = aparece(t, trTe, 0.5);
  M.termo.visible = kTe > 0.01;
  M.termo.scale.setScalar(Math.max(0.001, kTe) * 1.6);
  const pf = M.faeton.position;
  M.termo.position.set(pf.x - 6, pf.y - 2.5, pf.z + 3);
  M.columna.scale.y = trTe ? interpolate(t, [trTe.ini + 0.2, trTe.ini + 1.4], [0.3, 4.7], { ...clamp, easing: Easing.out(Easing.cubic) }) : 0.3;
  // rastro de polvo: se extiende desde Faetón hacia atrás por la órbita
  const trR = tramoEn(T.rastro, t, 0.4);
  M.rastro.visible = !!trR;
  if (trR) {
    const ext = interpolate(t, [trR.ini, trR.ini + 2.2], [0, 1], clamp);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    M.posR.forEach((r, i) => {
      let d = 0.32 - r.th;
      while (d < 0) d += Math.PI * 2;
      const vis = d / (Math.PI * 2) < ext;
      const s = vis ? r.s * (0.85 + Math.sin(t * 3 + i) * 0.15) : 0.0001;
      m4.compose(r.p, q, new THREE.Vector3(s, s, s));
      M.rastro.setMatrixAt(i, m4);
    });
    M.rastro.instanceMatrix.needsUpdate = true;
  }
  // granitos ardiendo en la atmósfera
  const trGr = tramoEn(T.granos, t, 0.4);
  M.granos.forEach((g) => {
    const i = g.i;
    const periodo = 0.9 + rnd(i, 77) * 0.8;
    const u = (((t + rnd(i, 78) * periodo) % periodo) / periodo) * 1.0;
    g.g.visible = !!trGr && espacio;
    if (!g.g.visible) return;
    const ang = rnd(i, 79) * Math.PI * 2;
    const centro = M.tierra.position;
    const cd = new THREE.Vector3(0.87, 0.14, 0.5).normalize();
    const ux = new THREE.Vector3().crossVectors(cd, new THREE.Vector3(0, 1, 0)).normalize();
    const uy = new THREE.Vector3().crossVectors(ux, cd).normalize();
    const llegada = ux.clone().multiplyScalar(Math.cos(ang) * 0.93).addScaledVector(uy, Math.sin(ang) * 0.93).addScaledVector(cd, 0.36).normalize().multiplyScalar(3.45);
    const desde = llegada.clone().multiplyScalar(2.4).addScaledVector(ux, 1.2);
    const cab = desde.clone().lerp(llegada, u).add(centro);
    const cola = desde.clone().lerp(llegada, Math.max(0, u - 0.35)).add(centro);
    const L = colocarEntre(g.g, cola, cab);
    const arde = interpolate(u, [0.5, 0.85, 1], [0.3, 1.4, 0], clamp);
    g.estela.scale.set(arde, L, arde);
    g.estela2.scale.set(arde * 0.45, L, arde * 0.45);
    (g.g.children[2] as THREE.Mesh).scale.setScalar(0.5 + arde);
    (g.g.children[3] as THREE.Mesh).scale.setScalar(arde);
  });
  // cometa
  const kC = aparece(t, tramoEn(T.cometa, t, 0.4), 0.6);
  M.cometa.visible = kC > 0.01;
  M.cometa.scale.setScalar(Math.max(0.001, kC));
  M.cometa.rotation.y = 0;
  M.hielo.forEach((h, i) => {
    const u = (t * 0.4 + i / M.hielo.length) % 1;
    const a = i * 2.4;
    h.position.set(Math.cos(a) * (1.6 + u * 3), Math.sin(a * 1.3) * (1.4 + u * 2), Math.sin(a) * (1.6 + u * 3));
    h.rotation.set(t * 2 + i, t * 3, 0);
    h.scale.setScalar(1 - u);
  });
  // los 100 montoncitos y el 1 %
  const trCi = tramoEn(T.cien, t, 0.4);
  M.cubos.forEach((cb, i) => {
    const k = trCi ? interpolate(t, [trCi.ini + (i % 10) * 0.04 + Math.floor(i / 10) * 0.04, trCi.ini + 0.4 + (i % 10) * 0.04 + Math.floor(i / 10) * 0.04], [0.001, 1], { ...clamp, easing: Easing.out(Easing.back(1.8)) }) : 0;
    cb.visible = k > 0.01;
    cb.scale.setScalar(Math.max(0.001, k));
    if (i === 0) {
      const trU = T.uno[0];
      const brilla = trU && t > trU.ini ? 1 + Math.abs(Math.sin((t - trU.ini) * 5)) * 0.35 : 1;
      cb.scale.setScalar(Math.max(0.001, k) * brilla);
      cb.position.y = trU && t > trU.ini ? interpolate(t, [trU.ini, trU.ini + 0.5], [0, 1.2], clamp) : 0;
    }
  });

  return (
    <>
      <ambientLight intensity={espacio ? 1.25 : 1.35} color={espacio ? "#ffffff" : "#c3ccff"} />
      <directionalLight position={espacio ? [-1, 0.6, 0.3] : [6, 12, 8]} intensity={espacio ? 1.3 : 0.55} color={espacio ? "#fff1d6" : "#b8c6ff"} />
      <primitive object={M.raiz} />
    </>
  );
};

// ---------------------------------------------------------------- el short
const MUSICAS = { alegre: "alegre.mp3", tranquilo: "tranquilo.mp3", curioso: "curioso.mp3" };

export const ShortGeminidas: React.FC<{ idea: IdeaGem; tiempos: Tiempos; sinVoz?: boolean; voz?: string }> = ({ idea, tiempos, sinVoz, voz }) => {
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
    const l: Paso[] = [{ t: 0, toma: PLANOS.cielo, corte: false }];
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
  const pc = posCam(lista, t);
  const cam = camaraDe(pc);
  cam.far = 900;
  cam.updateProjectionMatrix();
  const negro = lista.filter((p) => p.corte).reduce((m, p) => Math.max(m, interpolate(Math.abs(t - p.t), [0, 0.18], [1, 0], clamp)), 0);

  const siguiente = (h: Hecho) => {
    const s = hechos.find((x) => x.t > h.t + 0.4 && (x.nombre || x.pon || x.problema || x.marca || x.camara || x.tacha));
    return Math.min(h.t + 2.8, (s?.t ?? fin + 0.9) - 0.05);
  };
  const marcas = hechos.filter((h) => h.marca);
  const efectos: { t: number; archivo: string; vol: number }[] = [];
  hechos.forEach((h) => {
    if (h.pon) efectos.push({ t: h.t - 0.15, archivo: "whoosh.wav", vol: 0.3 });
    if (h.nombre) efectos.push({ t: h.t, archivo: "pop.wav", vol: 0.45 });
    if (h.tacha) efectos.push({ t: h.t, archivo: "crack.wav", vol: 0.3 });
    if (h.pon === "grietas") efectos.push({ t: h.t, archivo: "crack.wav", vol: 0.4 });
  });
  if (idea.canal) efectos.push({ t: fin + 0.05, archivo: "pop.wav", vol: 0.5 });
  const musica = MUSICAS[idea.musica ?? "curioso"];

  const tachas = hechos
    .filter((h) => h.tacha)
    .map((h, k) => {
      const hasta = siguiente(h);
      if (t < h.t || t > hasta) return null;
      const pr = proyectar(cam, posTacha(h.tacha!));
      const e = interpolate(t, [h.t, h.t + 0.25], [0.3, 1], { ...clamp, easing: Easing.out(Easing.back(2.4)) }) * interpolate(t, [hasta - 0.2, hasta], [1, 0], clamp);
      return (
        <div key={k} style={{ position: "absolute", left: Math.max(170, Math.min(910, pr.x)), top: Math.max(500, Math.min(1200, pr.y)), transform: `translate(-50%,-50%) scale(${e})`, width: 280, height: 280 }}>
          {[45, -45].map((r) => (
            <div key={r} style={{ position: "absolute", left: 0, top: 112, width: 280, height: 54, background: "#ff3b30", border: "7px solid #222", borderRadius: 27, transform: `rotate(${r}deg)` }} />
          ))}
        </div>
      );
    });

  const fondo = pc.sala ? "linear-gradient(180deg, #05060f 0%, #0b1030 60%, #120f2a 100%)" : "linear-gradient(180deg, #0d1233 0%, #1c2452 50%, #343c78 85%, #4a4f86 100%)";

  return (
    <AbsoluteFill style={{ background: fondo }}>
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
          const p = proyectar(cam, h.donde ?? [0, 2, 0]);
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
