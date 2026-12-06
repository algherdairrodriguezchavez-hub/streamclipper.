// El ESCENARIO: la habitación (o el jardín) y el recinto donde viven los animales (caja, jaula, acuario, gallinero).
// El recinto siempre está centrado en (0, 0); su interior mide «ancho × fondo» y su suelo está a la altura «suelo».
import * as THREE from "three";
import { aristas, C, caja, cilindro, esfera, mat, pieza, plano, rayas, gradiente, rnd } from "./estilo";

export type Recinto = {
  g: THREE.Group;
  ancho: number; // interior en x
  fondo: number; // interior en z
  suelo: number; // altura del suelo de dentro
  agua?: [number, number]; // de qué altura a qué altura hay agua (acuario)
  escala: number; // 1 = caja normal; más grande = la cámara se aleja más
  frontal?: boolean; // se ve mejor de frente (acuario)
  paredAlta?: number; // altura de las paredes (para la cámara)
};

// ---------------------------------------------------------------- la habitación (casita de muñecas)
const pared = (raiz: THREE.Group, largo: number, pos: [number, number, number], rotY: number, color = C.pared) => {
  const g = new THREE.Group();
  caja(g, [largo, 2.2, 0.2], [0, 1.1, 0], C.zocalo);
  const papel = new THREE.BoxGeometry(largo, 4.6, 0.2);
  const pp = new THREE.Group();
  pp.add(new THREE.Mesh(papel, new THREE.MeshToonMaterial({ color, gradientMap: gradiente, map: rayas })), aristas(papel));
  pp.position.set(0, 4.5, 0);
  g.add(pp);
  caja(g, [largo, 0.12, 0.3], [0, 2.25, 0.05], C.moldura);
  g.position.set(...pos);
  g.rotation.y = rotY;
  raiz.add(g);
};

const casa = (raiz: THREE.Group, k: number) => {
  const N = Math.ceil(7 * k);
  for (let i = -N; i <= N; i++) for (let j = -Math.ceil(5 * k); j <= Math.ceil(6 * k); j++) caja(raiz, [1, 0.2, 1], [i, -0.1, j], (i + j) % 2 === 0 ? C.sueloA : C.sueloB);
  const zf = -5.6 * k;
  const xi = -7.6 * k;
  pared(raiz, 15 * k + 2, [0, 0, zf], 0);
  pared(raiz, 12 * k + 2, [xi, 0, 0.3], Math.PI / 2);
  // ventana
  const vx = 2.6 * k;
  caja(raiz, [3.2, 2.4, 0.1], [vx, 4.3, zf + 0.15], "#cfe8f5");
  caja(raiz, [1.6, 0.7, 0.05], [vx - 0.6, 3.6, zf + 0.22], "#e9f4ea");
  caja(raiz, [3.5, 0.18, 0.3], [vx, 3.05, zf + 0.25], C.moldura);
  caja(raiz, [3.5, 0.18, 0.2], [vx, 5.55, zf + 0.2], C.moldura);
  caja(raiz, [0.14, 2.4, 0.2], [vx, 4.3, zf + 0.2], C.moldura);
  caja(raiz, [3.2, 0.12, 0.2], [vx, 4.3, zf + 0.2], C.moldura);
  // estante con botes
  caja(raiz, [2.6, 0.12, 0.6], [-3.6 * k, 4.2, zf + 0.4], C.madera);
  [["#e98f7c", -0.9], ["#f0d27a", -0.2], ["#8fb8d9", 0.5]].forEach(([col, x], i) => cilindro(raiz, 0.22, 0.22, 0.45 + i * 0.08, [-3.6 * k + (x as number), 4.5 + i * 0.04, zf + 0.4], col as string, { lados: 20 }));
  // calendario
  caja(raiz, [1.0, 1.2, 0.05], [-1.2 * k, 3.5, zf + 0.13], "#fbfaf5");
  caja(raiz, [1.0, 0.3, 0.07], [-1.2 * k, 4.0, zf + 0.15], C.rojo);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) caja(raiz, [0.14, 0.12, 0.02], [-1.2 * k - 0.35 + i * 0.23, 3.55 - j * 0.22, zf + 0.17], "#9aa1a8");
  // saco en la esquina
  const saco = new THREE.Group();
  pieza(saco, new THREE.CylinderGeometry(0.75, 0.9, 1.9, 24), "#e8dcc0", [0, 0, 0], { motas: true, umbral: 30 });
  caja(saco, [1.0, 0.6, 0.05], [0, 0.1, 0.83], C.rojo);
  saco.position.set(xi + 1.2, 0.95, zf + 1.3);
  raiz.add(saco);
  // planta
  const planta = new THREE.Group();
  cilindro(planta, 0.45, 0.35, 0.8, [0, 0.4, 0], "#d98b6a", { lados: 24 });
  for (let n = 0; n < 6; n++) {
    const a = (n / 6) * Math.PI * 2;
    esfera(planta, 0.32, [Math.cos(a) * 0.2, 1.15, Math.sin(a) * 0.2], n % 2 ? C.verdeOscuro : C.verde, [0.45, 1.3, 0.45]).rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
  }
  planta.position.set(5.4 * k, 0, zf + 1.2);
  raiz.add(planta);
  // regadera
  cilindro(raiz, 0.35, 0.4, 0.7, [-5.6 * k, 0.35, 3.2 * k], C.azul, { lados: 20 });
  // rayos de sol de la ventana
  const sol = plano("#fffbe8", 0.32);
  for (const [x, z, w] of [[3.6 * k, -1.5, 1.3], [5.3 * k, -1.0, 0.9]] as const) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(w, 6 * k), sol);
    r.rotation.set(-Math.PI / 2, 0, -0.55);
    r.position.set(x, 0.03, z);
    raiz.add(r);
  }
  const sp = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 4), sol);
  sp.position.set(-3.2 * k, 3.4, zf + 0.12);
  sp.rotation.z = 0.5;
  raiz.add(sp);
};

const jardin = (raiz: THREE.Group, k: number) => {
  // césped a cuadros suaves
  for (let i = -10; i <= 10; i++) for (let j = -8; j <= 7; j++) caja(raiz, [1.5, 0.2, 1.5], [i * 1.5, -0.1, j * 1.5], (i + j) % 2 === 0 ? C.cesped : "#9cc683");
  // cielo (pared lejana pintada) y valla de madera al fondo
  const cielo = new THREE.Mesh(new THREE.PlaneGeometry(80, 30), plano("#cfe6f0"));
  cielo.position.set(0, 10, -16);
  raiz.add(cielo);
  for (let i = -12; i <= 12; i++) {
    caja(raiz, [0.9, 2.2, 0.15], [i * 1.05, 1.1, -9 * k], i % 2 ? "#e9dcc4" : "#e3d4b8");
  }
  caja(raiz, [26, 0.2, 0.2], [0, 1.6, -9 * k + 0.12], "#d8c7a6");
  caja(raiz, [26, 0.2, 0.2], [0, 0.6, -9 * k + 0.12], "#d8c7a6");
  // árboles redondos
  for (const [x, z, s] of [[-9, -11, 1.4], [8, -12, 1.8], [12, -10, 1.2], [-13, -9, 1.1]] as const) {
    cilindro(raiz, 0.3 * s, 0.4 * s, 2.5 * s, [x, 1.25 * s, z], C.maderaOscura, { lados: 14 });
    esfera(raiz, 1.6 * s, [x, 3.2 * s, z], C.verde, [1, 0.9, 1], 0.04);
  }
  // nubes
  for (const [x, y] of [[-6, 9], [5, 11], [11, 8]] as const) esfera(raiz, 1.2, [x, y, -15], "#ffffff", [2.2, 0.8, 0.6], 0.03);
};

export const crearLugar = (lugar: "casa" | "jardin", k: number) => {
  const raiz = new THREE.Group();
  if (lugar === "jardin") jardin(raiz, k);
  else casa(raiz, k);
  return raiz;
};

// ---------------------------------------------------------------- recintos
const cajaCarton = (): Recinto => {
  const g = new THREE.Group();
  const L = 5, A = 3.6, alto = 0.72, e = 0.08, s = 0.18;
  const cy = s + alto / 2;
  // alfombra redonda debajo
  const alf = new THREE.Group();
  pieza(alf, new THREE.CylinderGeometry(4.0, 4.0, 0.04, 64), "#9cc2b4", [0, 0.02, 0], { umbral: 30 });
  alf.scale.set(1, 1, 0.75);
  g.add(alf);
  caja(g, [L, e, A], [0, s, 0], C.cartonDentro, true);
  caja(g, [L, alto, e], [0, cy, -A / 2], C.carton, true);
  caja(g, [L, alto, e], [0, cy, A / 2], C.carton, true);
  caja(g, [e, alto, A], [-L / 2, cy, 0], C.carton, true);
  caja(g, [e, alto, A], [L / 2, cy, 0], C.carton, true);
  caja(g, [L, e, 1.1], [0, s + alto + 0.38, -A / 2 - 0.35], C.carton, true, [-1.1, 0, 0]);
  caja(g, [e, 1.1, A], [-L / 2 - 0.35, s + alto + 0.38, 0], C.carton, true, [0, 0, 1.1]);
  caja(g, [0.5, 0.02, 1.12], [0, s + alto + 0.39, -A / 2 - 0.36], "#e6cf9a", false, [-1.1, 0, 0]);
  return { g, ancho: L - 0.3, fondo: A - 0.3, suelo: s + 0.05, escala: 1, paredAlta: alto };
};

const jaula = (): Recinto => {
  const g = new THREE.Group();
  const L = 5.4, A = 3.4, base = 0.5, alto = 2.2;
  // mesa baja de madera
  caja(g, [L + 0.8, 0.25, A + 0.8], [0, 0.6, 0], C.madera);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) caja(g, [0.25, 0.5, 0.25], [x * (L / 2 + 0.2), 0.25, z * (A / 2 + 0.2)], C.maderaOscura);
  const y0 = 0.72;
  // bandeja de plástico
  caja(g, [L, base, A], [0, y0 + base / 2, 0], "#8fb8d9");
  caja(g, [L - 0.15, 0.04, A - 0.15], [0, y0 + base - 0.08, 0], "#dfe7ea");
  // barrotes (solo en los lados y el fondo; el frente lleva una puerta abierta)
  const barro = new THREE.CylinderGeometry(0.02, 0.02, alto, 6);
  const gris = mat("#c4c9cf");
  const yb = y0 + base + alto / 2;
  const ponBarro = (x: number, z: number) => {
    const b = new THREE.Mesh(barro, gris);
    b.position.set(x, yb, z);
    g.add(b);
  };
  // como en una casita de muñecas: solo barrotes al fondo y a la izquierda (los de delante y la derecha taparían)
  for (let x = -L / 2; x <= L / 2 + 0.01; x += 0.22) ponBarro(x, -A / 2);
  for (let z = -A / 2; z <= A / 2 + 0.01; z += 0.22) ponBarro(-L / 2, z);
  // marco de arriba (fondo e izquierda) y postes de las esquinas de delante
  for (const [w, d, x, z] of [[L, 0.06, 0, -A / 2], [0.06, A, -L / 2, 0]] as const) caja(g, [w, 0.06, d], [x, y0 + base + alto, z], "#b4bac1");
  for (const [x, z] of [[L / 2, -A / 2], [-L / 2, A / 2]] as const) caja(g, [0.06, alto, 0.06], [x, y0 + base + alto / 2, z], "#b4bac1");
  // suelo de rejilla (se ve hasta que se tapa)
  const rejilla = new THREE.Group();
  for (let x = -L / 2 + 0.15; x < L / 2; x += 0.18) caja(rejilla, [0.03, 0.03, A - 0.2], [x, 0, 0], "#aeb4bb");
  rejilla.position.y = y0 + base - 0.02;
  g.add(rejilla);
  return { g, ancho: L - 0.4, fondo: A - 0.4, suelo: y0 + base, escala: 1.15, paredAlta: alto };
};

const acuario = (): Recinto => {
  const g = new THREE.Group();
  const L = 5.2, A = 2.8, alto = 3.0, y0 = 1.6;
  // mueble
  caja(g, [L + 0.6, y0, A + 0.6], [0, y0 / 2, 0], C.madera);
  caja(g, [L * 0.45, y0 * 0.6, 0.05], [-L * 0.24, y0 / 2, A / 2 + 0.31], C.maderaOscura);
  caja(g, [L * 0.45, y0 * 0.6, 0.05], [L * 0.24, y0 / 2, A / 2 + 0.31], C.maderaOscura);
  // cristal: caras de atrás y laterales visibles, frente casi invisible
  const cristal = new THREE.BoxGeometry(L, alto, A);
  const vidrio = new THREE.Mesh(cristal, new THREE.MeshBasicMaterial({ color: "#e8f6fb", transparent: true, opacity: 0.12, depthWrite: false }));
  vidrio.position.y = y0 + alto / 2;
  const borde = aristas(cristal, 25);
  borde.position.copy(vidrio.position);
  g.add(vidrio, borde);
  // marcos negros
  caja(g, [L + 0.1, 0.15, A + 0.1], [0, y0 + 0.07, 0], "#3a3f45");
  caja(g, [L + 0.1, 0.12, A + 0.1], [0, y0 + alto, 0], "#3a3f45");
  // fondo pintado de azul (la pared de atrás del acuario)
  const fondo = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.05, alto - 0.1), plano("#bfe3ec"));
  fondo.position.set(0, y0 + alto / 2, -A / 2 + 0.03);
  g.add(fondo);
  // agua
  const hAgua = alto * 0.82;
  const agua = new THREE.Mesh(new THREE.BoxGeometry(L - 0.06, hAgua, A - 0.06), new THREE.MeshBasicMaterial({ color: C.agua, transparent: true, opacity: 0.32, depthWrite: false }));
  agua.position.y = y0 + 0.15 + hAgua / 2;
  g.add(agua);
  const sup = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.06, A - 0.06), plano("#d6f0f7", 0.55));
  sup.rotation.x = -Math.PI / 2;
  sup.position.y = y0 + 0.15 + hAgua;
  g.add(sup);
  // arena del fondo
  caja(g, [L - 0.08, 0.12, A - 0.08], [0, y0 + 0.2, 0], "#eedfb8", true);
  return { g, ancho: L - 0.5, fondo: A - 0.5, suelo: y0 + 0.26, agua: [y0 + 0.5, y0 + 0.15 + hAgua - 0.35], escala: 1.05, frontal: true, paredAlta: alto };
};

const gallinero = (): Recinto => {
  const g = new THREE.Group();
  const L = 7.5, A = 5;
  // suelo de tierra con paja
  caja(g, [L, 0.06, A], [0, 0.03, 0], "#d8c49a", true);
  for (let i = 0; i < 70; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.02, 0.04), mat("#efd98c"));
    p.position.set((rnd(i, 1) - 0.5) * (L - 0.4), 0.07, (rnd(i, 2) - 0.5) * (A - 0.4));
    p.rotation.y = rnd(i, 3) * 6;
    g.add(p);
  }
  // caseta de madera al fondo a la izquierda
  const cas = new THREE.Group();
  caja(cas, [2.6, 2.2, 2.0], [0, 1.4, 0], "#d9826b");
  for (let y = 0.5; y < 2.5; y += 0.3) caja(cas, [2.62, 0.03, 2.02], [0, y, 0], "#c46e58");
  caja(cas, [0.8, 1.0, 0.05], [0.3, 1.0, 1.01], "#5b4636");
  const tejado = new THREE.Group();
  caja(tejado, [3.0, 0.12, 1.4], [0, 0, 0.55], "#8a6a55", false, [0.55, 0, 0]);
  caja(tejado, [3.0, 0.12, 1.4], [0, 0, -0.55], "#8a6a55", false, [-0.55, 0, 0]);
  tejado.position.y = 2.85;
  cas.add(tejado);
  for (const [x, z] of [[-1.1, -0.9], [1.1, -0.9], [-1.1, 0.9], [1.1, 0.9]] as const) caja(cas, [0.18, 0.3, 0.18], [x, 0.15, z], C.maderaOscura);
  // rampa
  caja(cas, [0.6, 0.05, 1.4], [0.3, 0.3, 1.6], C.madera, false, [0.5, 0, 0]);
  cas.position.set(-L / 2 + 1.6, 0, -A / 2 + 1.0);
  g.add(cas);
  return { g, ancho: L - 1, fondo: A - 1, suelo: 0.06, escala: 1.5, paredAlta: 0.2 };
};

const ninguno = (): Recinto => {
  const g = new THREE.Group();
  const alf = new THREE.Group();
  pieza(alf, new THREE.CylinderGeometry(3.6, 3.6, 0.04, 64), "#9cc2b4", [0, 0.02, 0], { umbral: 30 });
  alf.scale.set(1.15, 1, 0.8);
  g.add(alf);
  return { g, ancho: 6, fondo: 4.2, suelo: 0.04, escala: 1.15, paredAlta: 0 };
};

export const crearRecinto = (tipo: string): Recinto => {
  const f = { caja: cajaCarton, jaula, acuario, gallinero, ninguno }[tipo];
  if (!f) throw new Error(`No conozco el recinto «${tipo}». Los que hay: caja, jaula, acuario, gallinero, ninguno`);
  return f();
};
