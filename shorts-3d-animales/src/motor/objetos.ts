// Biblioteca de OBJETOS en estilo dibujo 3D: lo que se va poniendo en la casa del animal («así que pones…»).
// Cada objeto tiene su origen en el centro de su base (en el suelo) y mide lo que mediría al lado de un pollito
// (un pollito ≈ 0,75 de alto; un cachorro ≈ 1; una gallina ≈ 1,3; el recinto normal mide 5 × 3,6).
//
//   const o = crearObjeto("lampara-calor")
//
// Para añadir uno nuevo: escribe su función (mira «bebedero» como ejemplo) y añádelo a CREAR con su nombre.
import * as THREE from "three";
import { Objeto } from "./tipos";
import { aristas, C, caja, casco, cilindro, esfera, mat, pieza, plano, rnd } from "./estilo";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";

type V3 = [number, number, number];

/** Cilindro tumbado a lo largo de x (palos, barras). */
const palo = (padre: THREE.Object3D, r: number, largo: number, pos: V3, color: string, rot: V3 = [0, 0, Math.PI / 2]) =>
  cilindro(padre, r, r, largo, pos, color, { rot, lados: 14 });

/** Muchas piezas pequeñas (piedras, pienso, conchas) repartidas en un óvalo. */
const monton = (padre: THREE.Object3D, geo: THREE.BufferGeometry, colores: string[], n: number, rx: number, rz: number, y: number, semilla: number, alto = 0) => {
  const inst = new THREE.InstancedMesh(geo, mat("#ffffff"), n);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    inst.setColorAt(i, new THREE.Color(colores[i % colores.length]));
    const a = rnd(i, semilla) * Math.PI * 2;
    const r = Math.sqrt(rnd(i, semilla + 1));
    const e = 0.7 + rnd(i, semilla + 2) * 0.6;
    const h = alto * (1 - r * r);
    m4.compose(
      new THREE.Vector3(Math.cos(a) * r * rx, y + h * rnd(i, semilla + 3), Math.sin(a) * r * rz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(i, semilla + 4) * 3, rnd(i, semilla + 5) * 6, 0)),
      new THREE.Vector3(e, e * 0.8, e),
    );
    inst.setMatrixAt(i, m4);
  }
  padre.add(inst);
  return inst;
};

const texturaTexto = (texto: string, fondo: string, color = "#2a2a2e") => {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  x.fillStyle = fondo;
  x.fillRect(0, 0, 128, 128);
  x.fillStyle = color;
  x.font = "bold 96px sans-serif";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.fillText(texto, 64, 70);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

// ================================================================ POLLITOS
const lamparaCalor = (): Objeto => {
  const g = new THREE.Group();
  const cuelga = new THREE.Group();
  cuelga.position.y = 2.4; // la campana queda a esta altura sobre el suelo
  g.add(cuelga);
  const perfil = [0, 0.12, 0.45, 0.75, 0.9].map((r, i) => new THREE.Vector2(Math.max(r, 0.001), -i * 0.2));
  const campana = new THREE.LatheGeometry(perfil, 40);
  cuelga.add(new THREE.Mesh(campana, mat("#eef0ec", false, { side: THREE.DoubleSide })), aristas(campana));
  const aro = aristas(new THREE.CylinderGeometry(0.9, 0.9, 0.001, 64, 1, true), 1) as LineSegments2;
  aro.position.y = -0.8;
  cuelga.add(aro);
  cilindro(cuelga, 0.14, 0.14, 0.3, [0, 0.12, 0], C.metal);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 10, 8), mat("#2e2e30"));
  cable.position.y = 5.2;
  cuelga.add(cable);
  const bombilla = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 14), plano("#fff1c9"));
  bombilla.position.y = -0.55;
  cuelga.add(bombilla);
  const cono = new THREE.Mesh(new THREE.ConeGeometry(1.25, 2.4, 40, 1, true), new THREE.MeshBasicMaterial({ color: "#ffb35c", transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }));
  cono.position.y = 1.2;
  g.add(cono);
  const mancha = new THREE.Mesh(new THREE.CircleGeometry(1.15, 48), new THREE.MeshBasicMaterial({ color: "#ff9a3d", transparent: true, opacity: 0.3, depthWrite: false }));
  mancha.rotation.x = -Math.PI / 2;
  mancha.position.y = 0.02;
  g.add(mancha);
  return { g, radio: 1.1, alto: 3.2, colgante: true };
};

const bebedero = (conPiedras: boolean) => (): Objeto => {
  const g = new THREE.Group();
  cilindro(g, 0.48, 0.42, 0.14, [0, 0.07, 0], C.rojo, { lados: 40 });
  // agua de dentro del bote (opaca: tapa el plato rojo) hasta media altura
  const dentro = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.42, 32), mat("#8fcfe8"));
  dentro.position.y = 0.35;
  const tapaAgua = new THREE.Mesh(new THREE.CircleGeometry(0.245, 32), plano("#b8e2f2"));
  tapaAgua.rotation.x = -Math.PI / 2;
  tapaAgua.position.y = 0.561;
  g.add(dentro, tapaAgua);
  const bote = new THREE.CylinderGeometry(0.26, 0.26, 0.85, 32);
  const b = new THREE.Mesh(bote, new THREE.MeshToonMaterial({ color: "#e4f3f9", transparent: true, opacity: 0.45, depthWrite: false }));
  b.position.y = 0.57;
  const bl = aristas(bote, 30);
  bl.position.y = 0.57;
  g.add(b, bl);
  cilindro(g, 0.27, 0.27, 0.06, [0, 1.0, 0], "#e9e6df");
  const agua = new THREE.Mesh(new THREE.RingGeometry(0.27, 0.43, 40), plano("#7cc6ec"));
  agua.rotation.x = -Math.PI / 2;
  agua.position.y = 0.145;
  g.add(agua);
  if (conPiedras)
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      esfera(g, 0.06, [Math.cos(a) * 0.35, 0.16, Math.sin(a) * 0.35], ["#9a9da3", "#b9b4aa", "#7f848b"][i % 3], [1.1, 0.8, 1], 0.25);
    }
  return { g, radio: 0.5, alto: 1.03 };
};

const corralRedondo = (): Objeto => {
  const g = new THREE.Group();
  const aro = new THREE.CylinderGeometry(1.75, 1.75, 0.55, 72, 1, true);
  const m = new THREE.Mesh(aro, mat(C.carton, true, { side: THREE.DoubleSide }));
  m.position.y = 0.275;
  const l = aristas(aro, 1);
  l.position.y = 0.275;
  g.add(m, l);
  return { g, radio: 1.75, alto: 0.55 };
};

const virutas = (colores: string[], cuantas = 420, radio = 1.68) => (): Objeto => {
  const g = new THREE.Group();
  const v = new THREE.CircleGeometry(0.09, 7);
  v.rotateX(-Math.PI / 2);
  const inst = new THREE.InstancedMesh(v, mat("#ffffff"), cuantas);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < cuantas; i++) {
    inst.setColorAt(i, new THREE.Color(colores[i % colores.length]));
    const a = rnd(i, 7) * Math.PI * 2;
    const r = Math.sqrt(rnd(i, 8)) * radio;
    const e = 0.7 + rnd(i, 10) * 0.9;
    m4.compose(new THREE.Vector3(Math.cos(a) * r, 0.01 + i * 0.00002, Math.sin(a) * r), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd(i, 9) * 6), new THREE.Vector3(e * 1.4, 1, e * 0.7));
    inst.setMatrixAt(i, m4);
  }
  g.add(inst);
  return { g, radio, alto: 0.05 };
};

// ================================================================ CONEJOS
const alfombrilla = (): Objeto => {
  const g = new THREE.Group();
  const geo = new THREE.BoxGeometry(4.6, 0.08, 3, 1, 1, 1);
  pieza(g, geo, "#c9b8d9", [0, 0.04, 0]);
  // ribete y cuadritos acolchados
  for (let i = -3; i <= 3; i++) caja(g, [0.04, 0.005, 2.7], [i * 0.62, 0.083, 0], "#b7a5c9");
  for (let j = -2; j <= 2; j++) caja(g, [4.3, 0.005, 0.04], [0, 0.083, j * 0.62], "#b7a5c9");
  return { g, radio: 2.3, alto: 0.08 };
};

const casita = (): Objeto => {
  const g = new THREE.Group();
  const an = 1.5, fo = 1.0, al = 0.85;
  const madera = "#d3ad80";
  caja(g, [an, al, 0.08], [0, al / 2, -fo / 2], madera, true);
  caja(g, [0.08, al, fo], [-an / 2, al / 2, 0], madera, true);
  caja(g, [0.08, al, fo], [an / 2, al / 2, 0], madera, true);
  // frente con dos agujeros (puertas): dos paneles laterales + dintel
  caja(g, [0.25, al, 0.08], [-an / 2 + 0.125, al / 2, fo / 2], madera, true);
  caja(g, [0.3, al, 0.08], [0, al / 2, fo / 2], madera, true);
  caja(g, [0.25, al, 0.08], [an / 2 - 0.125, al / 2, fo / 2], madera, true);
  caja(g, [an, 0.3, 0.08], [0, al - 0.15, fo / 2], madera, true);
  // sombras de las puertas
  for (const s of [-1, 1]) {
    const hueco = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.55), plano("#5a4632"));
    hueco.position.set(s * 0.33, 0.28, fo / 2 - 0.05);
    g.add(hueco);
  }
  // tejado a dos aguas
  for (const s of [-1, 1]) caja(g, [an + 0.2, 0.08, 0.68], [0, al + 0.2, s * 0.27], C.maderaOscura, true, [s * 0.6, 0, 0]);
  return { g, radio: 0.85, alto: 1.25 };
};

const henil = (): Objeto => {
  const g = new THREE.Group();
  const madera = "#c9a47c";
  // marco
  caja(g, [1.3, 0.1, 0.5], [0, 0.6, 0.1], madera, true);
  caja(g, [0.08, 0.9, 0.08], [-0.65, 1.0, 0.33], madera);
  caja(g, [0.08, 0.9, 0.08], [0.65, 1.0, 0.33], madera);
  caja(g, [1.38, 0.08, 0.08], [0, 1.45, 0.33], madera);
  caja(g, [1.3, 1.0, 0.06], [0, 1.05, -0.12], madera, true);
  for (let i = 1; i < 7; i++) palo(g, 0.018, 0.9, [-0.65 + i * 0.186, 1.0, 0.33], madera, [0, 0, 0]);
  // heno asomando
  const brizna = new THREE.CylinderGeometry(0.012, 0.012, 0.42, 4);
  const inst = new THREE.InstancedMesh(brizna, mat("#e6cf7a"), 110);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 110; i++) {
    inst.setColorAt(i, new THREE.Color(["#e6cf7a", "#d8bd62", "#c9ae58", "#a9b86a"][i % 4]));
    m4.compose(
      new THREE.Vector3(-0.6 + rnd(i, 1) * 1.2, 0.9 + rnd(i, 2) * 0.55, -0.05 + rnd(i, 3) * 0.35),
      new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd(i, 4) - 0.5) * 1.6, 0, (rnd(i, 5) - 0.5) * 1.6)),
      new THREE.Vector3(1, 1, 1),
    );
    inst.setMatrixAt(i, m4);
  }
  g.add(inst);
  return { g, radio: 0.7, alto: 1.5, pared: true };
};

const mordedor = (): Objeto => {
  const g = new THREE.Group();
  const p = palo(g, 0.07, 1.1, [0, 0.08, 0], "#9c7350", [0, 0.4, Math.PI / 2]);
  p.rotation.set(0, 0.4, Math.PI / 2);
  // nudos y corte claro en las puntas
  for (const s of [-1, 1]) {
    const tapa = new THREE.Mesh(new THREE.CircleGeometry(0.068, 14), plano("#e8cfa2"));
    tapa.position.set(s * 0.552 * Math.cos(0.4), 0.08, -s * 0.552 * Math.sin(0.4));
    tapa.rotation.y = Math.PI / 2 + 0.4 + (s < 0 ? Math.PI : 0);
    g.add(tapa);
  }
  palo(g, 0.035, 0.3, [0.12, 0.17, 0.08], "#9c7350", [0, 1.4, 1.0]);
  esfera(g, 0.045, [0.24, 0.26, 0.15], C.verde, [1.4, 0.6, 1], 0.12);
  return { g, radio: 0.55, alto: 0.3 };
};

const comedero = (): Objeto => {
  const g = new THREE.Group();
  const perfil = [new THREE.Vector2(0.001, 0), new THREE.Vector2(0.36, 0), new THREE.Vector2(0.42, 0.2), new THREE.Vector2(0.4, 0.22), new THREE.Vector2(0.3, 0.06), new THREE.Vector2(0.001, 0.06)];
  const geo = new THREE.LatheGeometry(perfil, 36);
  g.add(new THREE.Mesh(geo, mat("#e98f7c")), aristas(geo, 30));
  monton(g, new THREE.IcosahedronGeometry(0.04, 0), ["#b5895e", "#9e7550", "#c79b6a"], 70, 0.3, 0.3, 0.1, 21, 0.1);
  return { g, radio: 0.42, alto: 0.24 };
};

// ================================================================ PECES
const calentador = (): Objeto => {
  const g = new THREE.Group();
  const tubo = new THREE.CylinderGeometry(0.09, 0.09, 1.2, 20);
  const t = new THREE.Mesh(tubo, new THREE.MeshToonMaterial({ color: "#e8f4f8", transparent: true, opacity: 0.55, depthWrite: false }));
  t.position.y = 0.9;
  const tl = aristas(tubo, 30);
  tl.position.y = 0.9;
  g.add(t, tl);
  const res = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.9, 12), plano("#ff8a3d"));
  res.position.y = 0.85;
  g.add(res);
  cilindro(g, 0.1, 0.1, 0.22, [0, 1.6, 0], "#3d4a5a");
  esfera(g, 0.04, [0, 1.76, 0], C.rojo, [1, 1, 1], 0.15);
  // ventosas
  for (const y of [0.5, 1.2]) esfera(g, 0.07, [0, y, -0.12], "#cfe6d8", [1, 1, 0.5], 0.1);
  // termometrito marcando
  const term = new THREE.Group();
  term.position.set(0.32, 0.9, 0);
  g.add(term);
  caja(term, [0.14, 0.55, 0.03], [0, 0, 0], C.blanco);
  cilindro(term, 0.025, 0.025, 0.3, [0, 0.03, 0.02], C.rojo, { lados: 8 });
  esfera(term, 0.04, [0, -0.17, 0.02], C.rojo, [1, 1, 1], 0.12);
  return {
    g,
    radio: 0.3,
    alto: 1.8,
    pared: true,
    animar: (s) => {
      (res.material as THREE.MeshBasicMaterial).color.setHSL(0.06, 1, 0.58 + Math.sin(s * 3) * 0.04);
    },
  };
};

const burbujas = (padre: THREE.Object3D, n: number, x: number, z: number, y0: number, y1: number) => {
  const geo = new THREE.SphereGeometry(0.045, 10, 8);
  const lista = Array.from({ length: n }, (_, i) => {
    const b = new THREE.Group();
    b.add(new THREE.Mesh(geo, plano("#eaf8ff")), casco(geo, 0.18));
    padre.add(b);
    return b;
  });
  return (t: number) =>
    lista.forEach((b, i) => {
      const p = (t * 0.45 + i / n) % 1;
      b.position.set(x + Math.sin(t * 3 + i) * 0.05, y0 + p * (y1 - y0), z + Math.cos(t * 2 + i) * 0.04);
      b.scale.setScalar(0.6 + p * 0.8);
    });
};

const filtro = (): Objeto => {
  const g = new THREE.Group();
  cilindro(g, 0.24, 0.27, 0.12, [0, 0.06, 0], "#5d6b7a");
  const esponja = new THREE.CylinderGeometry(0.22, 0.22, 0.7, 24);
  const e = pieza(g, esponja, "#4f86b8", [0, 0.47, 0], { umbral: 35 });
  e.children[0].scale.set(1, 1, 1);
  for (let i = 0; i < 5; i++) caja(g, [0.45, 0.012, 0.45], [0, 0.2 + i * 0.13, 0], "#3f739f");
  cilindro(g, 0.05, 0.05, 1.2, [0, 1.2, 0], "#dfe7ec");
  const animar = burbujas(g, 8, 0, 0, 1.8, 3.0);
  return { g, radio: 0.3, alto: 1.8, animar };
};

const plantas = (): Objeto => {
  const g = new THREE.Group();
  const tallos: { m: THREE.Group; fase: number }[] = [];
  const hoja = new THREE.SphereGeometry(0.16, 12, 8);
  for (let k = 0; k < 7; k++) {
    const tallo = new THREE.Group();
    const a = (k / 7) * Math.PI * 2;
    tallo.position.set(Math.cos(a) * 0.35 * rnd(k, 1), 0, Math.sin(a) * 0.25 * rnd(k, 2));
    const alto = 0.8 + rnd(k, 3) * 0.9;
    const col = ["#7fae7a", "#94c08c", "#6f9f73", "#a6c98d"][k % 4];
    for (let j = 0; j < 4; j++) {
      const h = new THREE.Group();
      const m = new THREE.Mesh(hoja, mat(col));
      const c = casco(hoja, 0.08);
      h.add(m, c);
      h.scale.set(0.45, 1.6, 0.25);
      h.position.y = (j + 0.6) * (alto / 4);
      h.rotation.z = (j % 2 ? 1 : -1) * 0.35;
      tallo.add(h);
    }
    g.add(tallo);
    tallos.push({ m: tallo, fase: rnd(k, 4) * 6 });
  }
  return {
    g,
    radio: 0.5,
    alto: 1.7,
    animar: (t) => tallos.forEach((s) => (s.m.rotation.z = Math.sin(t * 1.2 + s.fase) * 0.12)),
  };
};

const grava = (): Objeto => {
  const g = new THREE.Group();
  caja(g, [4.6, 0.12, 2.6], [0, 0.06, 0], "#e5d6b6", true);
  const piedra = new THREE.DodecahedronGeometry(0.06, 0);
  const inst = new THREE.InstancedMesh(piedra, mat("#ffffff"), 420);
  const m4 = new THREE.Matrix4();
  const cols = ["#d9b48a", "#e98f7c", "#8fb8d9", "#f0d27a", "#b9b4aa", "#f4f3ee"];
  for (let i = 0; i < 420; i++) {
    inst.setColorAt(i, new THREE.Color(cols[i % cols.length]));
    const e = 0.7 + rnd(i, 3) * 0.7;
    m4.compose(new THREE.Vector3(-2.25 + rnd(i, 1) * 4.5, 0.13, -1.25 + rnd(i, 2) * 2.5), new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(i, 4) * 3, rnd(i, 5) * 3, 0)), new THREE.Vector3(e, e * 0.7, e));
    inst.setMatrixAt(i, m4);
  }
  g.add(inst);
  return { g, radio: 2.3, alto: 0.16 };
};

const cueva = (): Objeto => {
  const g = new THREE.Group();
  // tronco hueco tumbado
  const tronco = new THREE.CylinderGeometry(0.4, 0.42, 1.2, 24, 1, true);
  const t = new THREE.Mesh(tronco, mat("#a9825c", true, { side: THREE.DoubleSide }));
  t.rotation.z = Math.PI / 2;
  t.position.y = 0.38;
  const tl = aristas(tronco, 30);
  tl.rotation.z = Math.PI / 2;
  tl.position.y = 0.38;
  g.add(t, tl);
  for (const s of [-1, 1]) {
    const anillo = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.41, 24), plano("#e2c497"));
    anillo.position.set(s * 0.6, 0.38, 0);
    anillo.rotation.y = s * Math.PI / 2;
    g.add(anillo);
    const hueco = new THREE.Mesh(new THREE.CircleGeometry(0.28, 24), plano("#4a3a2a"));
    hueco.position.set(s * 0.595, 0.38, 0);
    hueco.rotation.y = s * Math.PI / 2;
    g.add(hueco);
  }
  esfera(g, 0.12, [0.2, 0.75, 0.1], C.verde, [1.6, 0.5, 1.2], 0.1);
  return { g, radio: 0.65, alto: 0.8 };
};

const tapa = (): Objeto => {
  const g = new THREE.Group();
  const cuelga = new THREE.Group();
  cuelga.position.y = 2.2;
  g.add(cuelga);
  const placa = new THREE.BoxGeometry(5, 0.05, 3);
  const p = new THREE.Mesh(placa, new THREE.MeshToonMaterial({ color: "#e6f4fa", transparent: true, opacity: 0.35, depthWrite: false }));
  cuelga.add(p, aristas(placa));
  // marco negro y asa
  for (const s of [-1, 1]) {
    caja(cuelga, [5.06, 0.08, 0.08], [0, 0.02, s * 1.5], "#3d4a5a");
    caja(cuelga, [0.08, 0.08, 3.06], [s * 2.5, 0.02, 0], "#3d4a5a");
  }
  caja(cuelga, [0.6, 0.06, 0.12], [0, 0.09, 1.2], "#3d4a5a");
  return { g, radio: 2.5, alto: 2.3, colgante: true };
};

// ================================================================ GALLINAS
const aseladero = (): Objeto => {
  const g = new THREE.Group();
  const madera = "#b48a62";
  for (const s of [-1, 1]) {
    caja(g, [0.14, 1.6, 0.14], [s * 1.4, 0.8, 0], madera, true);
    caja(g, [0.14, 0.1, 0.7], [s * 1.4, 0.05, 0], madera, true);
    caja(g, [0.1, 0.7, 0.1], [s * 1.4, 0.45, 0.22], madera, false, [0.6, 0, 0]);
  }
  palo(g, 0.07, 3.1, [0, 1.55, 0], "#c9a47c");
  palo(g, 0.06, 2.9, [0, 0.95, 0.15], "#c9a47c");
  return { g, radio: 1.55, alto: 1.62 };
};

const nidal = (): Objeto => {
  const g = new THREE.Group();
  const madera = "#c9a47c";
  const n = 3, an = 0.8;
  const total = n * an;
  caja(g, [total, 0.1, 0.8], [0, 0.45, 0], madera, true);
  caja(g, [total, 0.8, 0.08], [0, 0.85, -0.4], madera, true);
  for (let i = 0; i <= n; i++) caja(g, [0.08, 0.8, 0.8], [-total / 2 + i * an, 0.85, 0], madera, true);
  caja(g, [total, 0.18, 0.06], [0, 0.59, 0.4], madera, true);
  // patas
  for (const s of [-1, 1]) for (const z of [-0.3, 0.3]) caja(g, [0.1, 0.45, 0.1], [s * (total / 2 - 0.08), 0.22, z], C.maderaOscura);
  // techito inclinado
  caja(g, [total + 0.25, 0.08, 1.05], [0, 1.37, 0.05], C.rojo, false, [0.35, 0, 0]);
  // paja y huevo
  for (let i = 0; i < n; i++) {
    const x = -total / 2 + an / 2 + i * an;
    const paja = new THREE.Group();
    paja.position.set(x, 0.52, 0.02);
    g.add(paja);
    monton(paja, new THREE.BoxGeometry(0.12, 0.02, 0.03), ["#f0d98a", "#e6c96e", "#f6e6a8"], 40, 0.3, 0.3, 0.02, 30 + i, 0.08);
    // hueco oscuro detrás
    const fondo = new THREE.Mesh(new THREE.PlaneGeometry(an - 0.1, 0.7), plano("#8a6a4a"));
    fondo.position.set(x, 0.85, -0.35);
    g.add(fondo);
  }
  esfera(g, 0.09, [0, 0.62, 0.05], "#f6ead6", [1, 1.3, 1], 0.12);
  return { g, radio: 1.3, alto: 1.55 };
};

const valla = (): Objeto => {
  const g = new THREE.Group();
  const largo = 6;
  // franja de tierra (la parte enterrada)
  caja(g, [largo + 0.2, 0.1, 0.5], [0, 0.03, 0], "#a77d58", true);
  const enterrada = new THREE.Mesh(new THREE.PlaneGeometry(largo, 0.4), plano("#8a8f96", 0.6));
  enterrada.position.set(0, -0.05, 0.26);
  g.add(enterrada);
  for (let i = 0; i <= 4; i++) caja(g, [0.14, 1.8, 0.14], [-largo / 2 + i * (largo / 4), 0.9, 0], "#b48a62", true);
  caja(g, [largo, 0.08, 0.08], [0, 1.75, 0], "#b48a62");
  // malla: rejilla de líneas
  const pts: number[] = [];
  const paso = 0.22;
  for (let x = -largo / 2; x <= largo / 2 + 0.001; x += paso) pts.push(x, 0.05, 0.08, x, 1.7, 0.08);
  for (let y = 0.05; y <= 1.7; y += paso) pts.push(-largo / 2, y, 0.08, largo / 2, y, 0.08);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  g.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: "#7c8188" })));
  return { g, radio: 3.05, alto: 1.8 };
};

const comederoTolva = (): Objeto => {
  const g = new THREE.Group();
  cilindro(g, 0.55, 0.55, 0.12, [0, 0.06, 0], "#9aa7b0", { lados: 32 });
  const plato = new THREE.Mesh(new THREE.CircleGeometry(0.5, 32), plano("#c79b6a"));
  plato.rotation.x = -Math.PI / 2;
  plato.position.y = 0.125;
  g.add(plato);
  monton(g, new THREE.IcosahedronGeometry(0.035, 0), ["#e6c96e", "#c79b6a", "#d9b48a"], 60, 0.45, 0.45, 0.13, 41);
  cilindro(g, 0.32, 0.32, 0.9, [0, 0.6, 0], "#b9c4cc", { lados: 28 });
  pieza(g, new THREE.ConeGeometry(0.4, 0.3, 28), "#9aa7b0", [0, 1.2, 0], { umbral: 35 });
  cilindro(g, 0.03, 0.03, 0.2, [0, 1.42, 0], C.metal, { lados: 8 });
  return { g, radio: 0.56, alto: 1.5 };
};

const conchas = (): Objeto => {
  const g = new THREE.Group();
  const perfil = [new THREE.Vector2(0.001, 0), new THREE.Vector2(0.34, 0), new THREE.Vector2(0.4, 0.2), new THREE.Vector2(0.37, 0.22), new THREE.Vector2(0.28, 0.06), new THREE.Vector2(0.001, 0.06)];
  const geo = new THREE.LatheGeometry(perfil, 32);
  g.add(new THREE.Mesh(geo, mat(C.azul)), aristas(geo, 30));
  monton(g, new THREE.TetrahedronGeometry(0.05, 0), ["#f8f5ee", "#efe7da", "#e6dccb", "#fbf6f0"], 80, 0.3, 0.3, 0.1, 51, 0.12);
  return { g, radio: 0.4, alto: 0.25 };
};

// ================================================================ PERROS
const camaPerro = (): Objeto => {
  const g = new THREE.Group();
  const borde = new THREE.TorusGeometry(0.85, 0.28, 16, 40);
  pieza(g, borde, "#8fb8d9", [0, 0.28, 0], { rot: [Math.PI / 2, 0, 0], redondo: true, grueso: 0.04 });
  cilindro(g, 0.85, 0.85, 0.2, [0, 0.12, 0], "#f2e6d0", { lados: 40 });
  return { g, radio: 1.13, alto: 0.56 };
};

const manta = (): Objeto => {
  const g = new THREE.Group();
  // manta doblada: dos capas con el pliegue redondo delante
  caja(g, [1.3, 0.1, 0.9], [0, 0.05, 0], "#e8a99b");
  caja(g, [1.26, 0.1, 0.86], [0, 0.16, -0.02], "#f2c3b6", false, [0, 0.04, 0]);
  cilindro(g, 0.1, 0.1, 1.28, [0, 0.105, 0.43], "#e8a99b", { rot: [0, 0, Math.PI / 2], lados: 16 });
  // cuadros escoceses
  for (let k = -2; k <= 2; k++) {
    caja(g, [0.05, 0.004, 0.8], [k * 0.24, 0.212, -0.02], "#d98b7c");
    if (Math.abs(k) <= 1) caja(g, [1.2, 0.004, 0.05], [0, 0.213, k * 0.26 - 0.02], "#d98b7c");
  }
  // botella de agua caliente asomando por un lado
  const bot = new THREE.Group();
  bot.position.set(0.62, 0.12, 0.1);
  bot.rotation.y = -0.35;
  g.add(bot);
  caja(bot, [0.34, 0.09, 0.26], [0.02, 0, 0], "#d9655a");
  cilindro(bot, 0.045, 0.045, 0.1, [0.23, 0, 0], "#d9655a", { rot: [0, 0, Math.PI / 2], lados: 12 });
  cilindro(bot, 0.055, 0.055, 0.05, [0.3, 0, 0], "#f6f2e6", { rot: [0, 0, Math.PI / 2], lados: 12 });
  return { g, radio: 0.8, alto: 0.22 };
};

const empapador = (): Objeto => {
  const g = new THREE.Group();
  caja(g, [1.3, 0.03, 1.3], [0, 0.015, 0], "#8fb8d9");
  caja(g, [1.12, 0.035, 1.12], [0, 0.02, 0], "#fbfaf5");
  for (let i = -2; i <= 2; i++) caja(g, [1.0, 0.002, 0.02], [0, 0.04, i * 0.2], "#d8e6ef");
  return { g, radio: 0.66, alto: 0.04 };
};

const mordedorPerro = (): Objeto => {
  const g = new THREE.Group();
  const azul = "#7fc2c9";
  palo(g, 0.08, 0.6, [0, 0.12, 0], azul);
  for (const s of [-1, 1]) for (const z of [-0.09, 0.09]) esfera(g, 0.12, [s * 0.32, 0.12, z], azul, [1, 1, 1], 0.06);
  return { g, radio: 0.45, alto: 0.24 };
};

const parque = (): Objeto => {
  const g = new THREE.Group();
  const r = 2.2, al = 0.9, lados = 8;
  for (let k = 0; k < lados; k++) {
    const a0 = (k / lados) * Math.PI * 2;
    const a1 = ((k + 1) / lados) * Math.PI * 2;
    const x0 = Math.cos(a0) * r, z0 = Math.sin(a0) * r, x1 = Math.cos(a1) * r, z1 = Math.sin(a1) * r;
    const panel = new THREE.Group();
    panel.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
    panel.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    g.add(panel);
    const largo = Math.hypot(x1 - x0, z1 - z0);
    palo(panel, 0.04, largo, [0, al, 0], C.blanco);
    palo(panel, 0.04, largo, [0, 0.08, 0], C.blanco);
    for (let i = 0; i <= 6; i++) cilindro(panel, 0.025, 0.025, al - 0.08, [-largo / 2 + (i / 6) * largo, al / 2 + 0.04, 0], C.blanco, { lados: 8 });
    esfera(g, 0.06, [x0, al + 0.03, z0], C.blanco, [1, 1, 1], 0.1);
  }
  return { g, radio: r, alto: al + 0.1 };
};

const pelota = (): Objeto => {
  const g = new THREE.Group();
  esfera(g, 0.22, [0, 0.22, 0], "#f0d27a");
  const raya = new THREE.Mesh(new THREE.TorusGeometry(0.222, 0.018, 8, 32), plano("#f4f3ee"));
  raya.position.y = 0.22;
  raya.rotation.set(0.5, 0, 0.4);
  g.add(raya);
  return { g, radio: 0.23, alto: 0.45 };
};

const cuencoAgua = (): Objeto => {
  const g = new THREE.Group();
  const perfil = [new THREE.Vector2(0.001, 0), new THREE.Vector2(0.4, 0), new THREE.Vector2(0.48, 0.24), new THREE.Vector2(0.45, 0.26), new THREE.Vector2(0.36, 0.06), new THREE.Vector2(0.001, 0.06)];
  const geo = new THREE.LatheGeometry(perfil, 36);
  g.add(new THREE.Mesh(geo, mat("#a9b5c9")), aristas(geo, 30));
  const agua = new THREE.Mesh(new THREE.CircleGeometry(0.43, 32), plano("#8fd0ea"));
  agua.rotation.x = -Math.PI / 2;
  agua.position.y = 0.2;
  g.add(agua);
  return { g, radio: 0.48, alto: 0.27 };
};

// ================================================================ GENÉRICOS
const termometro = (): Objeto => {
  const g = new THREE.Group();
  caja(g, [0.3, 1.0, 0.05], [0, 1.4, 0], C.blanco);
  cilindro(g, 0.035, 0.035, 0.7, [0, 1.45, 0.04], "#e9e6df", { lados: 10 });
  cilindro(g, 0.03, 0.03, 0.45, [0, 1.32, 0.06], C.rojo, { lados: 10 });
  esfera(g, 0.07, [0, 1.03, 0.05], C.rojo, [1, 1, 1], 0.1);
  for (let i = 0; i < 6; i++) caja(g, [0.08, 0.012, 0.01], [-0.08, 1.15 + i * 0.11, 0.035], "#7c8188");
  return { g, radio: 0.18, alto: 1.9, pared: true };
};

const ventilador = (): Objeto => {
  const g = new THREE.Group();
  cilindro(g, 0.35, 0.4, 0.08, [0, 0.04, 0], "#dfe7ec", { lados: 28 });
  cilindro(g, 0.05, 0.05, 1.0, [0, 0.55, 0], "#dfe7ec", { lados: 10 });
  const cabeza = new THREE.Group();
  cabeza.position.set(0, 1.15, 0.05);
  g.add(cabeza);
  const aro = new THREE.TorusGeometry(0.42, 0.025, 8, 40);
  pieza(cabeza, aro, "#dfe7ec", [0, 0, 0.05], { redondo: true, grueso: 0.3 });
  const aspas = new THREE.Group();
  aspas.position.z = 0.05;
  cabeza.add(aspas);
  for (let k = 0; k < 3; k++) {
    const a = new THREE.Group();
    a.rotation.z = (k / 3) * Math.PI * 2;
    esfera(a, 0.16, [0, 0.2, 0], "#8fb8d9", [0.7, 1.2, 0.15], 0.08);
    aspas.add(a);
  }
  esfera(cabeza, 0.08, [0, 0, 0.08], "#7c8188");
  return { g, radio: 0.45, alto: 1.6, animar: (t) => (aspas.rotation.z = t * 9) };
};

const toldo = (): Objeto => {
  const g = new THREE.Group();
  for (const s of [-1, 1]) for (const z of [-0.8, 0.8]) cilindro(g, 0.04, 0.04, 1.6, [s * 1.2, 0.8, z], "#b48a62", { lados: 8 });
  const tela = new THREE.Group();
  tela.position.y = 1.62;
  g.add(tela);
  for (let k = 0; k < 6; k++) caja(tela, [2.6 / 6, 0.04, 1.8], [-1.3 + (k + 0.5) * (2.6 / 6), 0, 0], k % 2 ? "#f4f3ee" : "#e98f7c");
  const sombra = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.6), plano("#2a2a2e", 0.12));
  sombra.rotation.x = -Math.PI / 2;
  sombra.position.y = 0.015;
  g.add(sombra);
  return { g, radio: 1.4, alto: 1.66 };
};

const rampa = (): Objeto => {
  const g = new THREE.Group();
  const ang = Math.atan2(0.7, 1.6);
  const largo = Math.hypot(0.7, 1.6);
  const tabla = new THREE.Group();
  tabla.position.set(0, 0.35, 0);
  tabla.rotation.x = ang;
  g.add(tabla);
  caja(tabla, [0.6, 0.06, largo], [0, 0, 0], "#d3ad80", true);
  for (let i = 0; i < 6; i++) caja(tabla, [0.6, 0.05, 0.05], [0, 0.05, -largo / 2 + 0.15 + (i * (largo - 0.3)) / 5], C.maderaOscura);
  caja(g, [0.6, 0.7, 0.08], [0, 0.35, -0.8], C.maderaOscura, true);
  return { g, radio: 0.85, alto: 0.75 };
};

const tunel = (): Objeto => {
  const g = new THREE.Group();
  const geo = new THREE.CylinderGeometry(0.4, 0.4, 1.6, 28, 1, true);
  const m = new THREE.Mesh(geo, mat("#8fb8d9", false, { side: THREE.DoubleSide }));
  m.rotation.z = Math.PI / 2;
  m.position.y = 0.4;
  const l = aristas(geo, 30);
  l.rotation.z = Math.PI / 2;
  l.position.y = 0.4;
  g.add(m, l);
  for (let k = -3; k <= 3; k++) {
    const aro = new THREE.Mesh(new THREE.TorusGeometry(0.405, 0.015, 6, 28), plano("#6f9cc2"));
    aro.position.set(k * 0.22, 0.4, 0);
    aro.rotation.y = Math.PI / 2;
    g.add(aro);
  }
  for (const s of [-1, 1]) {
    const hueco = new THREE.Mesh(new THREE.CircleGeometry(0.39, 24), plano("#3d4a5a"));
    hueco.position.set(s * 0.6, 0.4, 0);
    hueco.rotation.y = s * Math.PI / 2;
    g.add(hueco);
  }
  return { g, radio: 0.85, alto: 0.8 };
};

const rueda = (): Objeto => {
  const g = new THREE.Group();
  caja(g, [0.7, 0.06, 0.5], [0, 0.03, 0], "#e98f7c");
  caja(g, [0.08, 0.6, 0.08], [0, 0.33, -0.2], "#e98f7c");
  const gira = new THREE.Group();
  gira.position.set(0, 0.65, 0.05);
  g.add(gira);
  const llanta = new THREE.CylinderGeometry(0.55, 0.55, 0.3, 40, 1, true);
  const ll = pieza(gira, llanta, "#f0d27a", [0, 0, 0], { rot: [Math.PI / 2, 0, 0], umbral: 1 });
  ((ll.children[0] as THREE.Mesh).material as THREE.MeshToonMaterial).side = THREE.DoubleSide;
  const radios = new THREE.Group();
  radios.position.z = -0.14;
  gira.add(radios);
  for (let k = 0; k < 6; k++) caja(radios, [0.04, 1.05, 0.02], [0, 0, 0], "#e6c45a", false, [0, 0, (k / 6) * Math.PI]);
  return { g, radio: 0.6, alto: 1.2, animar: (t) => (gira.rotation.z = -t * 1.5) };
};

const arenero = (): Objeto => {
  const g = new THREE.Group();
  caja(g, [1.2, 0.22, 0.85], [0, 0.11, 0], "#8fb8d9");
  caja(g, [1.08, 0.02, 0.73], [0, 0.225, 0], "#e7d3a6", true);
  for (let i = 0; i < 4; i++) esfera(g, 0.05, [-0.3 + i * 0.2, 0.24, (i % 2) * 0.15 - 0.05], "#d6bd8b", [1, 0.5, 1], 0.1);
  return { g, radio: 0.73, alto: 0.24 };
};

const planta = (): Objeto => {
  const g = new THREE.Group();
  cilindro(g, 0.45, 0.35, 0.8, [0, 0.4, 0], "#d98b6a");
  caja(g, [0.01, 0.01, 0.01], [0, 0.81, 0], "#6b5440");
  const hoja = new THREE.SphereGeometry(0.32, 16, 10);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const h = pieza(g, hoja, k % 2 ? "#7fae7a" : "#94c08c", [Math.cos(a) * 0.2, 1.2, Math.sin(a) * 0.2], { redondo: true, grueso: 0.06, esc: [0.45, 1.3, 0.45] });
    h.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
  }
  return { g, radio: 0.5, alto: 1.65 };
};

const piedraPlana = (): Objeto => {
  const g = new THREE.Group();
  const geo = new THREE.CylinderGeometry(0.55, 0.62, 0.18, 9);
  pieza(g, geo, "#b9b4aa", [0, 0.09, 0], { umbral: 30, esc: [1, 1, 0.75] });
  return { g, radio: 0.62, alto: 0.18 };
};

const juguete = (): Objeto => {
  const g = new THREE.Group();
  const curva = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.45, 0.07, 0.1), new THREE.Vector3(-0.15, 0.07, -0.1), new THREE.Vector3(0.15, 0.07, 0.08), new THREE.Vector3(0.45, 0.07, -0.05)]);
  const tubo = new THREE.TubeGeometry(curva, 30, 0.06, 10, false);
  pieza(g, tubo, "#e98f7c", [0, 0, 0], { redondo: true, grueso: 0.2 });
  for (const p of [curva.getPoint(0), curva.getPoint(1)]) esfera(g, 0.1, [p.x, p.y, p.z], "#f4f3ee", [1, 1, 1], 0.1);
  return { g, radio: 0.55, alto: 0.2 };
};

const luz = (): Objeto => {
  const g = new THREE.Group();
  const cuelga = new THREE.Group();
  cuelga.position.y = 2.6;
  g.add(cuelga);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 10, 8), mat("#2e2e30"));
  cable.position.y = 5.2;
  cuelga.add(cable);
  cilindro(cuelga, 0.1, 0.1, 0.18, [0, 0.12, 0], C.metal);
  const bombilla = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 14), plano("#fff1c9"));
  bombilla.position.y = -0.12;
  const bc = casco(bombilla.geometry, 0.06);
  bc.position.copy(bombilla.position);
  cuelga.add(bombilla, bc);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(0.9, 40), new THREE.MeshBasicMaterial({ color: "#fff3c4", transparent: true, opacity: 0.3, depthWrite: false }));
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.02;
  g.add(halo);
  return { g, radio: 0.9, alto: 2.8, colgante: true, animar: (t) => ((halo.material as THREE.MeshBasicMaterial).opacity = 0.28 + Math.sin(t * 2) * 0.03) };
};

const comida = (): Objeto => {
  const g = new THREE.Group();
  monton(g, new THREE.IcosahedronGeometry(0.045, 0), ["#b5895e", "#9e7550", "#c79b6a", "#e6c96e"], 120, 0.4, 0.4, 0.03, 61, 0.2);
  return { g, radio: 0.42, alto: 0.22 };
};

const objeto = (): Objeto => {
  const g = new THREE.Group();
  caja(g, [0.7, 0.7, 0.7], [0, 0.35, 0], "#f0d27a");
  const cartel = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ map: texturaTexto("?", "#f0d27a") }));
  cartel.position.set(0, 0.35, 0.352);
  g.add(cartel);
  return { g, radio: 0.5, alto: 0.7 };
};

// ---------------------------------------------------------------- registro
export const CREAR: Record<string, () => Objeto> = {
  // pollitos
  "lampara-calor": lamparaCalor,
  bebedero: bebedero(false),
  "bebedero-piedras": bebedero(true),
  "corral-redondo": corralRedondo,
  virutas: virutas(["#f3e2bb", "#ead39f", "#f8ecd0", "#e4c995"]),
  paja: virutas(["#f0d98a", "#e6c96e", "#f6e6a8"], 380),
  // conejos
  alfombrilla,
  casita,
  henil,
  mordedor,
  comedero,
  // peces
  calentador,
  filtro,
  plantas,
  grava,
  cueva,
  tapa,
  // gallinas
  aseladero,
  nidal,
  valla,
  "comedero-tolva": comederoTolva,
  conchas,
  // perros
  "cama-perro": camaPerro,
  manta,
  empapador,
  "mordedor-perro": mordedorPerro,
  parque,
  pelota,
  "cuenco-agua": cuencoAgua,
  // genéricos
  termometro,
  ventilador,
  toldo,
  rampa,
  tunel,
  rueda,
  arenero,
  planta,
  "piedra-plana": piedraPlana,
  "juguete-cuerda": juguete,
  luz,
  comida,
  objeto,
};

export type TipoObjeto = keyof typeof CREAR;

export const crearObjeto = (tipo: string): Objeto => {
  const f = CREAR[tipo];
  if (!f) throw new Error(`No conozco el objeto «${tipo}». Los que hay: ${Object.keys(CREAR).join(", ")}`);
  return f();
};

export const OBJETOS = () => Object.keys(CREAR);
export { caja, pieza };
