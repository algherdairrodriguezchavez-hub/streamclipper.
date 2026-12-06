// Biblioteca de ANIMALES en estilo dibujo 3D. Cada uno se construye con figuras sencillas (esferas, conos, cilindros)
// + contorno negro, y sabe moverse solo: andar, picotear/olfatear, dormir, temblar…
//
//   const a = crearAnimal("pollito", i)    // i = número del animal (cambia un poco el color y el movimiento)
//   a.animar({ t, i, andando, accion })    // en cada fotograma
//
// Para añadir un animal nuevo: copia la función de uno parecido, cambia formas y colores, y regístralo en CREAR.
import * as THREE from "three";
import { Animal, EstadoAnimal, TipoAnimal } from "./tipos";
import { aristas, blanco, C, casco, mat, negro, pieza, rnd } from "./estilo";

/** Ojos con brillo + mejillas, mirando a +z. «sep» = separación entre ojos; r = radio del ojo. */
export const cara = (padre: THREE.Object3D, sep: number, y: number, z: number, r = 0.042, mejillas = true) => {
  const ojo = new THREE.SphereGeometry(r, 12, 10);
  const brillo = new THREE.SphereGeometry(r * 0.33, 8, 6);
  const mej = new THREE.CircleGeometry(r * 0.85, 16);
  const rosa = new THREE.MeshBasicMaterial({ color: C.rosa, transparent: true, opacity: 0.8 });
  for (const s of [1, -1]) {
    const o = new THREE.Mesh(ojo, negro);
    o.position.set(s * sep, y, z);
    const b = new THREE.Mesh(brillo, blanco);
    b.position.set(s * sep + r * 0.3, y + r * 0.35, z + r * 0.85);
    padre.add(o, b);
    if (mejillas) {
      const m = new THREE.Mesh(mej, rosa);
      m.position.set(s * sep * 1.45, y - r * 1.4, z - r * 0.1);
      m.lookAt(new THREE.Vector3(s * sep * 6, y - r * 1.4, z + 1));
      padre.add(m);
    }
  }
};

/** Patita de ave: pata naranja + 3 dedos. */
const pataAve = (x: number, largo = 0.16, grosor = 0.022) => {
  const p = new THREE.Group();
  const naranja = mat(C.pico);
  const pierna = new THREE.CylinderGeometry(grosor, grosor, largo, 6);
  pierna.translate(0, -largo / 2, 0);
  p.add(new THREE.Mesh(pierna, naranja));
  for (const r of [-0.5, 0, 0.5]) {
    const dedo = new THREE.Mesh(new THREE.BoxGeometry(grosor * 1.1, grosor, largo * 0.55), naranja);
    dedo.position.set(Math.sin(r) * largo * 0.25, -largo, largo * 0.25);
    dedo.rotation.y = r;
    p.add(dedo);
  }
  p.position.x = x;
  return p;
};

// ---------------------------------------------------------------- POLLITO (≈ 0,75 de alto)
const COLORES_POLLITO = ["#f7d774", "#f2c45a", "#fbe3a0", "#f7d774", "#b98d66", "#f8f0dc", "#aab0b8", "#55525c", "#d9b48a", "#f2c45a"];

const pollito = (i: number): Animal => {
  const col = COLORES_POLLITO[i % COLORES_POLLITO.length];
  const g = new THREE.Group();
  const cuerpoG = new THREE.Group(); // todo lo que va encima de las patas
  cuerpoG.position.y = 0.34;
  g.add(cuerpoG);
  const cm = mat(col);
  const cuerpoGeo = new THREE.SphereGeometry(0.3, 32, 24);
  const cuerpo = new THREE.Mesh(cuerpoGeo, cm);
  cuerpo.scale.set(1, 0.88, 1.12);
  const hc = casco(cuerpoGeo, 0.06);
  hc.scale.set(1.06, 0.94, 1.18);
  cuerpoG.add(cuerpo, hc);
  // cabeza
  const cabeza = new THREE.Group();
  cabeza.position.set(0, 0.27, 0.13);
  const cabGeo = new THREE.SphereGeometry(0.2, 32, 24);
  cabeza.add(new THREE.Mesh(cabGeo, cm), casco(cabGeo, 0.08));
  cara(cabeza, 0.085, 0.035, 0.165);
  pieza(cabeza, new THREE.ConeGeometry(0.06, 0.13, 4), C.pico, [0, -0.02, 0.24], { rot: [Math.PI / 2, 0, 0], esc: [1, 1, 0.7], umbral: 20 });
  [-0.4, 0, 0.4].forEach((r, k) => {
    const pl = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 8), cm);
    pl.position.set(r * 0.08, 0.2, -0.02 + k * 0.01);
    pl.rotation.z = -r;
    cabeza.add(pl);
  });
  cuerpoG.add(cabeza);
  // alas
  const alaGeo = new THREE.SphereGeometry(0.16, 20, 14);
  const alas = [1, -1].map((ld) => {
    const a = new THREE.Group();
    const m = new THREE.Mesh(alaGeo, cm);
    m.scale.set(0.35, 0.75, 1.0);
    const h = casco(alaGeo, 0.1);
    h.scale.set(0.4, 0.82, 1.08);
    a.add(m, h);
    a.position.set(ld * 0.28, 0.02, -0.03);
    a.rotation.z = ld * 0.25;
    cuerpoG.add(a);
    return a;
  });
  const patas = [0.09, -0.09].map((x) => {
    const p = pataAve(x);
    p.position.y = 0.18;
    g.add(p);
    return p;
  });
  g.scale.setScalar(1.2);
  return {
    g,
    radio: 0.42,
    alto: 0.75,
    animar: (e: EstadoAnimal) => {
      const k = e.intensidad ?? 1;
      const paso = e.andando ? Math.abs(Math.sin(e.t * 18 + e.i)) * 0.07 : 0;
      cuerpoG.position.y = 0.34 + paso;
      const picar = !e.andando && (e.accion === "comer" || !e.accion) ? Math.max(0, Math.sin(e.t * 2.2 + e.i * 1.7)) ** 6 * (e.accion === "comer" ? 1 : 0.8) : 0;
      const beber = e.accion === "beber" ? k * (0.5 + 0.5 * Math.max(0, Math.sin(e.t * 3 + e.i))) : 0;
      const baja = Math.max(picar, beber);
      cabeza.rotation.x = baja * 0.7;
      cabeza.position.set(0, 0.27 - baja * 0.06, 0.13 + baja * 0.05);
      cabeza.rotation.z = e.andando ? 0 : Math.sin(e.t * 1.3 + e.i * 2) * 0.15;
      const aleteo = e.andando ? Math.abs(Math.sin(e.t * 22 + e.i)) * 0.5 : 0;
      const tiembla = e.accion === "temblar" ? Math.sin(e.t * 60 + e.i) * 0.03 * k : 0;
      cuerpoG.position.x = tiembla;
      alas[0].rotation.z = 0.25 + aleteo;
      alas[1].rotation.z = -0.25 - aleteo;
      // dormir: ojos y cabeza hundida
      const dormir = e.accion === "dormir" ? k : 0;
      cabeza.position.y -= dormir * 0.08;
      cuerpo.scale.set(1 + dormir * 0.05, 0.88 - dormir * 0.06, 1.12);
      // resbalar: patas abiertas
      const abrir = e.accion === "resbalar" ? k * (0.75 + Math.sin(e.t * 9) * 0.12) : 0;
      patas[0].rotation.z = abrir;
      patas[1].rotation.z = -abrir;
      cuerpoG.position.y -= abrir * 0.1;
      // mojado: más azulado
      cm.color.set(col).lerp(new THREE.Color("#8fb3cc"), e.accion === "mojado" ? k * 0.7 : 0);
    },
  };
};


// ---------------------------------------------------------------- utilidades
const bola = (padre: THREE.Object3D, r: number, color: THREE.Material, pos: [number, number, number], esc: [number, number, number] = [1, 1, 1], grueso = 0.07) => {
  const geo = new THREE.SphereGeometry(r, 28, 20);
  const g = new THREE.Group();
  const m = new THREE.Mesh(geo, color);
  m.scale.set(...esc);
  const h = casco(geo, 0);
  h.scale.set(esc[0] * (1 + grueso / Math.max(esc[0], 0.2) * 0.5), esc[1] * (1 + grueso / Math.max(esc[1], 0.2) * 0.5), esc[2] * (1 + grueso / Math.max(esc[2], 0.2) * 0.5));
  g.add(m, h);
  g.position.set(...pos);
  padre.add(g);
  return g;
};

// ---------------------------------------------------------------- CONEJO (≈ 0,9 de alto)
const COLORES_CONEJO = [
  { c: "#f6f2ea", m: null },
  { c: "#b9b6b2", m: null },
  { c: "#d9b48a", m: null },
  { c: "#efe2c8", m: "#a98262" },
  { c: "#8e7a6c", m: null },
  { c: "#f6f2ea", m: "#6f6a68" },
];

const conejo = (i: number): Animal => {
  const pal = COLORES_CONEJO[i % COLORES_CONEJO.length];
  const cm = mat(pal.c);
  const mm = pal.m ? mat(pal.m) : cm;
  const rosaM = mat("#f2b3b0");
  const g = new THREE.Group();
  const cuerpoG = new THREE.Group();
  g.add(cuerpoG);
  // cuerpo: pera tumbada (más gorda detrás)
  bola(cuerpoG, 0.3, cm, [0, 0.3, -0.08], [1.0, 0.95, 1.25]);
  bola(cuerpoG, 0.22, mm, [0, 0.4, -0.2], [0.9, 0.7, 0.8], 0.09); // mancha del lomo
  // cola de algodón
  bola(cuerpoG, 0.1, mat("#ffffff"), [0, 0.36, -0.46], [1, 1, 1], 0.12);
  // patas traseras grandes (muslos + pies)
  for (const s of [1, -1]) {
    bola(cuerpoG, 0.16, cm, [s * 0.22, 0.17, -0.18], [0.7, 0.95, 1.2], 0.1);
    bola(cuerpoG, 0.09, cm, [s * 0.2, 0.045, -0.02], [0.8, 0.5, 2.0], 0.12);
  }
  // patas delanteras
  const delanteras = [1, -1].map((s) => bola(cuerpoG, 0.06, cm, [s * 0.11, 0.08, 0.2], [0.9, 1.6, 0.9], 0.14));
  // cabeza
  const cabeza = new THREE.Group();
  cabeza.position.set(0, 0.55, 0.22);
  cuerpoG.add(cabeza);
  bola(cabeza, 0.21, cm, [0, 0, 0], [1.05, 0.95, 1]);
  bola(cabeza, 0.09, cm, [0, -0.07, 0.15], [1.4, 0.8, 0.9], 0.12); // morro
  cara(cabeza, 0.1, 0.04, 0.17, 0.042);
  const nariz = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), rosaM);
  nariz.position.set(0, -0.03, 0.23);
  cabeza.add(nariz);
  // dientes
  const dientes = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.01), mat("#ffffff"));
  dientes.position.set(0, -0.12, 0.215);
  cabeza.add(dientes);
  // orejas largas con interior rosa
  const orejas = [1, -1].map((s) => {
    const o = new THREE.Group();
    o.position.set(s * 0.09, 0.14, -0.03);
    const geo = new THREE.SphereGeometry(0.075, 20, 14);
    geo.translate(0, 0.075, 0);
    const ext = new THREE.Mesh(geo, pal.m && i % 2 ? mm : cm);
    ext.scale.set(0.8, 3.2, 0.45);
    const h = casco(geo, 0);
    h.scale.set(0.8 * 1.12, 3.2 * 1.03, 0.45 * 1.25);
    const intG = new THREE.SphereGeometry(0.05, 16, 10);
    intG.translate(0, 0.075, 0);
    const int = new THREE.Mesh(intG, rosaM);
    int.scale.set(0.75, 3.0, 0.3);
    int.position.set(0, 0.02, 0.02);
    o.add(ext, h, int);
    o.rotation.z = -s * 0.18;
    o.rotation.x = -0.15;
    cabeza.add(o);
    return o;
  });
  return {
    g,
    radio: 0.5,
    alto: 0.95,
    animar: (e: EstadoAnimal) => {
      const k = e.intensidad ?? 1;
      const salto = e.andando ? Math.max(0, Math.sin(e.t * 11 + e.i)) : 0;
      cuerpoG.position.y = salto * 0.18;
      cuerpoG.rotation.x = e.andando ? -Math.sin(e.t * 11 + e.i) * 0.12 : 0;
      delanteras.forEach((d) => (d.position.z = 0.2 + salto * 0.06));
      // olfatear: la nariz y la cabeza se mueven a saltitos
      const olf = !e.andando ? Math.sin(e.t * 25 + e.i) * 0.012 : 0;
      nariz.position.y = -0.03 + olf;
      const comer = e.accion === "comer" || e.accion === "beber" ? k : 0;
      cabeza.position.set(0, 0.55 - comer * 0.25, 0.22 + comer * 0.12);
      cabeza.rotation.x = comer * 0.5 + (comer ? Math.sin(e.t * 9) * 0.06 : 0);
      cabeza.rotation.y = e.andando || comer ? 0 : Math.sin(e.t * 0.9 + e.i * 2) * 0.3;
      // orejas: se mueven un poco; dormir → caídas hacia atrás
      const dormir = e.accion === "dormir" ? k : 0;
      orejas.forEach((o, s) => {
        o.rotation.x = -0.15 - dormir * 1.2 + Math.sin(e.t * 1.7 + e.i + s) * 0.06;
      });
      cuerpoG.scale.set(1 + dormir * 0.06, 1 - dormir * 0.12, 1);
      const tiembla = e.accion === "temblar" ? Math.sin(e.t * 60 + e.i) * 0.03 * k : 0;
      cuerpoG.position.x = tiembla;
      const contento = e.accion === "contento" ? k * Math.max(0, Math.sin(e.t * 6 + e.i)) : 0;
      cuerpoG.position.y += contento * 0.3;
      cuerpoG.rotation.y = contento * Math.sin(e.t * 3) * 0.8;
      const abrir = e.accion === "resbalar" ? k * 0.4 : 0;
      cuerpoG.scale.x = 1 + abrir * 0.3;
      cuerpoG.position.y -= abrir * 0.06;
      cm.color.set(pal.c).lerp(new THREE.Color("#8fb3cc"), e.accion === "mojado" ? k * 0.6 : 0);
    },
  };
};

// ---------------------------------------------------------------- PEZ BETTA (≈ 0,5 de alto, nada)
const COLORES_PEZ = [
  { c: "#e8737a", a: "#f29aa0" },
  { c: "#7aa7e0", a: "#a9c7f0" },
  { c: "#a68bd6", a: "#c6b2ea" },
  { c: "#f09a6a", a: "#f6be95" },
  { c: "#5fbfb3", a: "#93d8cf" },
];

const pez = (i: number): Animal => {
  const pal = COLORES_PEZ[i % COLORES_PEZ.length];
  const cm = mat(pal.c);
  const am = mat(pal.a, false, { side: THREE.DoubleSide });
  const g = new THREE.Group();
  const cuerpoG = new THREE.Group();
  g.add(cuerpoG);
  // cuerpo ovalado
  bola(cuerpoG, 0.2, cm, [0, 0, 0.05], [0.6, 0.72, 1.75]);
  bola(cuerpoG, 0.13, cm, [0, 0.01, 0.27], [0.72, 0.82, 0.9]); // cabeza
  cara(cuerpoG, 0.075, 0.04, 0.36, 0.032, false);
  // boca
  const boca = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.008, 6, 12), new THREE.MeshBasicMaterial({ color: 0x2a2a2e }));
  boca.position.set(0, -0.035, 0.39);
  cuerpoG.add(boca);
  // aleta de velo (forma plana con contorno)
  const velo = (ancho: number, largo: number) => {
    const sh = new THREE.Shape();
    sh.moveTo(0, -ancho * 0.2);
    sh.bezierCurveTo(largo * 0.4, -ancho * 0.9, largo * 1.0, -ancho * 1.1, largo, -ancho * 0.3);
    sh.bezierCurveTo(largo * 1.1, 0, largo * 1.0, ancho * 0.6, largo, ancho * 0.9);
    sh.bezierCurveTo(largo * 0.7, ancho * 1.0, largo * 0.3, ancho * 0.7, 0, ancho * 0.2);
    sh.closePath();
    const geo = new THREE.ShapeGeometry(sh, 24);
    const gr = new THREE.Group();
    gr.add(new THREE.Mesh(geo, am), aristas(geo, 1));
    // rayas de la aleta
    for (let k = -2; k <= 2; k++) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(largo * 0.8, 0.006, 0.004), mat(pal.c));
      l.position.set(largo * 0.45, k * ancho * 0.25, 0.002);
      l.rotation.z = k * 0.18;
      gr.add(l);
    }
    return gr;
  };
  // cola: plano en YZ hacia -z
  const cola = new THREE.Group();
  cola.position.set(0, 0, -0.26);
  const vc = velo(0.3, 0.5);
  vc.rotation.y = Math.PI / 2; // la forma se extiende en x → la giramos para que vaya hacia -z
  cola.add(vc);
  cuerpoG.add(cola);
  // aleta dorsal y anal
  const dorsal = velo(0.08, 0.3);
  dorsal.rotation.set(0, Math.PI / 2, Math.PI / 2 - 0.5);
  dorsal.position.set(0, 0.14, -0.02);
  cuerpoG.add(dorsal);
  const anal = velo(0.1, 0.32);
  anal.rotation.set(0, Math.PI / 2, -Math.PI / 2 + 0.6);
  anal.position.set(0, -0.12, 0.0);
  cuerpoG.add(anal);
  // aletas pectorales pequeñas
  const pect = [1, -1].map((s) => {
    const p = bola(cuerpoG, 0.06, am, [s * 0.12, -0.04, 0.12], [0.2, 0.6, 1.0], 0.2);
    return p;
  });
  return {
    g,
    radio: 0.4,
    alto: 0.5,
    nada: true,
    animar: (e: EstadoAnimal) => {
      const k = e.intensidad ?? 1;
      const vel = e.andando ? 9 : 3.5;
      const dormir = e.accion === "dormir" ? k : 0;
      const amp = (e.andando ? 0.55 : 0.3) * (1 - dormir * 0.7);
      cola.rotation.y = Math.sin(e.t * vel + e.i) * amp;
      cuerpoG.rotation.y = -Math.sin(e.t * vel + e.i) * amp * 0.15;
      dorsal.rotation.x = Math.sin(e.t * vel * 0.7 + e.i) * 0.15;
      anal.rotation.x = -Math.sin(e.t * vel * 0.7 + e.i) * 0.15;
      pect.forEach((p, s) => (p.rotation.y = Math.sin(e.t * 12 + s * 3 + e.i) * 0.5));
      // flota arriba y abajo
      cuerpoG.position.y = 0.25 + Math.sin(e.t * 1.6 + e.i * 2) * 0.04 - dormir * 0.15;
      cuerpoG.rotation.x = dormir * 0.2;
      const contento = e.accion === "contento" || e.accion === "comer" ? k : 0;
      cuerpoG.position.y += contento * 0.35;
      cuerpoG.rotation.x -= contento * 0.35;
      const tiembla = e.accion === "temblar" ? Math.sin(e.t * 50 + e.i) * 0.02 * k : 0;
      cuerpoG.position.x = tiembla;
      cm.color.set(pal.c).lerp(new THREE.Color("#a8a8b0"), e.accion === "temblar" ? k * 0.5 : 0);
    },
  };
};

// ---------------------------------------------------------------- GALLINA (≈ 1,3 de alto)
const COLORES_GALLINA = ["#b8694a", "#f4f1ea", "#45434c", "#e2b866", "#c98a5a", "#f4f1ea"];

const gallina = (i: number): Animal => {
  const col = COLORES_GALLINA[i % COLORES_GALLINA.length];
  const cm = mat(col);
  const oscuro = new THREE.Color(col).multiplyScalar(0.8);
  const am = mat("#" + oscuro.getHexString());
  const rojo = mat("#e0574f");
  const g = new THREE.Group();
  const cuerpoG = new THREE.Group();
  cuerpoG.position.y = 0.42;
  g.add(cuerpoG);
  bola(cuerpoG, 0.38, cm, [0, 0.12, -0.05], [0.9, 0.85, 1.15]);
  // pecho
  bola(cuerpoG, 0.25, cm, [0, 0.2, 0.2], [0.95, 1.0, 0.9]);
  // cola de plumas hacia arriba
  const cola = new THREE.Group();
  cola.position.set(0, 0.3, -0.38);
  cuerpoG.add(cola);
  [-0.5, -0.2, 0.15].forEach((r, k) => {
    const p = bola(cola, 0.13, k === 1 ? am : cm, [0, 0.1, 0], [0.45, 1.6, 0.8], 0.12);
    p.rotation.x = r - 0.3;
    p.position.z = -k * 0.04;
  });
  // alas
  const alas = [1, -1].map((s) => {
    const a = new THREE.Group();
    bola(a, 0.22, am, [0, 0, 0], [0.32, 0.65, 1.05], 0.1);
    a.position.set(s * 0.32, 0.12, -0.05);
    a.rotation.z = s * 0.15;
    cuerpoG.add(a);
    return a;
  });
  // cuello + cabeza
  const cabeza = new THREE.Group();
  cabeza.position.set(0, 0.55, 0.26);
  cuerpoG.add(cabeza);
  bola(cabeza, 0.17, cm, [0, 0, 0], [0.95, 1.05, 1.0]);
  bola(cuerpoG, 0.15, cm, [0, 0.42, 0.22], [0.9, 1.2, 0.9], 0.08); // cuello
  cara(cabeza, 0.085, 0.04, 0.13, 0.036, true);
  pieza(cabeza, new THREE.ConeGeometry(0.055, 0.14, 4), C.pico, [0, -0.01, 0.2], { rot: [Math.PI / 2, 0, 0], esc: [1, 1, 0.7], umbral: 20 });
  // cresta (3 bolitas)
  [-0.06, 0, 0.06].forEach((z, k) => bola(cabeza, 0.05 + (k === 1 ? 0.015 : 0), rojo, [0, 0.17 + (k === 1 ? 0.02 : 0), z], [0.5, 1, 1], 0.15));
  // barbillas
  bola(cabeza, 0.04, rojo, [0, -0.11, 0.13], [0.6, 1.3, 0.7], 0.18);
  // patas
  const patas = [0.12, -0.12].map((x) => {
    const p = pataAve(x, 0.26, 0.03);
    p.position.y = 0.3;
    g.add(p);
    return p;
  });
  return {
    g,
    radio: 0.55,
    alto: 1.3,
    animar: (e: EstadoAnimal) => {
      const k = e.intensidad ?? 1;
      const paso = e.andando ? Math.sin(e.t * 12 + e.i) : 0;
      cuerpoG.position.y = 0.42 + Math.abs(paso) * 0.04;
      patas[0].rotation.x = paso * 0.5;
      patas[1].rotation.x = -paso * 0.5;
      // cabeza: adelante y atrás al andar; picotea parada
      const picar = !e.andando && (e.accion === "comer" || !e.accion) ? Math.max(0, Math.sin(e.t * 2 + e.i * 1.7)) ** 6 : 0;
      const beber = e.accion === "beber" ? k * (0.5 + 0.5 * Math.max(0, Math.sin(e.t * 3 + e.i))) : 0;
      const baja = Math.max(picar, beber);
      cabeza.position.set(0, 0.55 - baja * 0.4, 0.26 + baja * 0.2 + (e.andando ? Math.sin(e.t * 12 + e.i) * 0.04 : 0));
      cabeza.rotation.x = baja * 0.9;
      cabeza.rotation.y = e.andando || baja ? 0 : Math.sin(e.t * 1.1 + e.i * 2) * 0.4;
      // dormir: se ahueca y esconde la cabeza
      const dormir = e.accion === "dormir" ? k : 0;
      cuerpoG.scale.set(1 + dormir * 0.12, 1 - dormir * 0.05, 1 + dormir * 0.05);
      cabeza.position.y -= dormir * 0.22;
      cabeza.position.z -= dormir * 0.1;
      cuerpoG.position.y -= dormir * 0.15;
      const aleteo = e.accion === "contento" ? k * Math.abs(Math.sin(e.t * 20)) * 0.8 : 0;
      alas[0].rotation.z = 0.15 + aleteo;
      alas[1].rotation.z = -0.15 - aleteo;
      const tiembla = e.accion === "temblar" ? Math.sin(e.t * 60 + e.i) * 0.03 * k : 0;
      cuerpoG.position.x = tiembla;
      const abrir = e.accion === "resbalar" ? k * 0.6 : 0;
      patas[0].rotation.z = abrir;
      patas[1].rotation.z = -abrir;
      cm.color.set(col).lerp(new THREE.Color("#8fb3cc"), e.accion === "mojado" ? k * 0.6 : 0);
    },
  };
};

// ---------------------------------------------------------------- PERRO CACHORRO (≈ 1,0 de alto)
const COLORES_PERRO = [
  { c: "#e9c98f", o: "#c99a5e", m: null, n: "#f6ead2" },
  { c: "#8a5a3c", o: "#6b432c", m: null, n: "#a8785a" },
  { c: "#f6f2ea", o: "#b08a6a", m: "#b08a6a", n: "#f6f2ea" },
  { c: "#3f3b40", o: "#2f2c31", m: "#c9884f", n: "#c9884f" },
  { c: "#d9a56b", o: "#a9784a", m: null, n: "#f2dcb8" },
];

const perro = (i: number): Animal => {
  const pal = COLORES_PERRO[i % COLORES_PERRO.length];
  const cm = mat(pal.c);
  const om = mat(pal.o);
  const nm = mat(pal.n);
  const g = new THREE.Group();
  const cuerpoG = new THREE.Group();
  g.add(cuerpoG);
  // cuerpo
  const cuerpo = bola(cuerpoG, 0.28, cm, [0, 0.42, -0.08], [0.85, 0.8, 1.3]);
  bola(cuerpoG, 0.16, nm, [0, 0.38, 0.16], [0.9, 0.95, 0.7], 0.1); // pecho claro
  if (pal.m) bola(cuerpoG, 0.15, mat(pal.m), [0.12, 0.55, -0.15], [0.6, 0.4, 0.8], 0.12); // mancha
  // patas (4)
  const patas: THREE.Group[] = [];
  for (const [x, z] of [[0.13, 0.12], [-0.13, 0.12], [0.13, -0.26], [-0.13, -0.26]] as const) {
    const p = new THREE.Group();
    p.position.set(x, 0.32, z);
    const geo = new THREE.CylinderGeometry(0.065, 0.06, 0.3, 14);
    geo.translate(0, -0.15, 0);
    p.add(new THREE.Mesh(geo, z > 0 ? cm : cm), aristas(geo, 40));
    bola(p, 0.075, pal.m && pal.c === "#3f3b40" ? mat(pal.m) : nm, [0, -0.3, 0.03], [1, 0.6, 1.3], 0.12);
    cuerpoG.add(p);
    patas.push(p);
  }
  // cola
  const cola = new THREE.Group();
  cola.position.set(0, 0.52, -0.42);
  const colaGeo = new THREE.SphereGeometry(0.06, 14, 10);
  colaGeo.translate(0, 0.06, 0);
  const cl = new THREE.Mesh(colaGeo, cm);
  cl.scale.set(0.8, 2.6, 0.8);
  const ch = casco(colaGeo, 0);
  ch.scale.set(0.95, 2.75, 0.95);
  cola.add(cl, ch);
  cola.rotation.x = -0.6;
  cuerpoG.add(cola);
  // cabeza grande
  const cabeza = new THREE.Group();
  cabeza.position.set(0, 0.78, 0.2);
  cuerpoG.add(cabeza);
  bola(cabeza, 0.25, cm, [0, 0, 0], [1.05, 0.95, 0.95]);
  bola(cabeza, 0.12, nm, [0, -0.08, 0.2], [1.1, 0.8, 0.9], 0.1); // hocico
  const nariz = bola(cabeza, 0.045, new THREE.MeshBasicMaterial({ color: 0x2a2a2e }), [0, -0.04, 0.31], [1.3, 0.9, 0.9], 0.05);
  // lengua
  const lengua = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8), mat("#ef8f97"));
  lengua.scale.set(1, 0.4, 1.4);
  lengua.position.set(0, -0.16, 0.27);
  cabeza.add(lengua);
  cara(cabeza, 0.11, 0.06, 0.2, 0.045, true);
  // orejas caídas
  const orejas = [1, -1].map((s) => {
    const o = new THREE.Group();
    o.position.set(s * 0.22, 0.12, -0.02);
    const geo = new THREE.SphereGeometry(0.1, 16, 12);
    geo.translate(0, -0.1, 0);
    const m = new THREE.Mesh(geo, om);
    m.scale.set(0.45, 1.5, 0.9);
    const h = casco(geo, 0);
    h.scale.set(0.58, 1.58, 1.0);
    o.add(m, h);
    o.rotation.z = s * 0.25;
    cabeza.add(o);
    return o;
  });
  return {
    g,
    radio: 0.5,
    alto: 1.05,
    animar: (e: EstadoAnimal) => {
      const k = e.intensidad ?? 1;
      const dormir = e.accion === "dormir" ? k : 0;
      const paso = e.andando ? e.t * 13 + e.i : 0;
      patas.forEach((p, n) => {
        const fase = n === 0 || n === 3 ? 0 : Math.PI;
        p.rotation.x = e.andando ? Math.sin(paso + fase) * 0.55 : 0;
        p.scale.y = 1 - dormir * 0.85;
      });
      cuerpoG.position.y = e.andando ? Math.abs(Math.sin(paso)) * 0.04 : 0;
      // dormir: tumbado hecho bola
      cuerpoG.position.y -= dormir * 0.26;
      cuerpo.scale.set(1 + dormir * 0.15, 1 - dormir * 0.1, 1);
      cabeza.position.set(0, 0.78 - dormir * 0.42, 0.2 + dormir * 0.05);
      cabeza.rotation.z = dormir * 0.35;
      // cola: contento → rápido
      const contento = e.accion === "contento" ? k : 0;
      const velCola = 6 + contento * 22;
      cola.rotation.z = Math.sin(e.t * velCola + e.i) * (0.35 + contento * 0.35) * (1 - dormir);
      cola.rotation.x = -0.6 - contento * 0.3 + dormir * 2.1;
      // cabeza: mira alrededor / come
      const comer = e.accion === "comer" || e.accion === "beber" ? k : 0;
      cabeza.rotation.x = comer * 0.7;
      cabeza.position.y -= comer * 0.2;
      cabeza.position.z += comer * 0.1;
      cabeza.rotation.y = e.andando || comer || dormir ? 0 : Math.sin(e.t * 0.9 + e.i * 2) * 0.35;
      lengua.visible = (contento > 0.3 || e.andando) && !dormir;
      orejas.forEach((o, s) => (o.rotation.x = e.andando ? Math.sin(paso + s) * 0.15 : contento * Math.sin(e.t * 12) * 0.2));
      nariz.position.y = -0.04 + (!e.andando ? Math.sin(e.t * 20 + e.i) * 0.006 : 0);
      const tiembla = e.accion === "temblar" ? Math.sin(e.t * 60 + e.i) * 0.03 * k : 0;
      cuerpoG.position.x = tiembla;
      const abrir = e.accion === "resbalar" ? k : 0;
      patas[0].rotation.z = abrir * 0.6;
      patas[1].rotation.z = -abrir * 0.6;
      cm.color.set(pal.c).lerp(new THREE.Color("#8fb3cc"), e.accion === "mojado" ? k * 0.6 : 0);
    },
  };
};

// ---------------------------------------------------------------- registro
const CREAR: Record<TipoAnimal, (i: number) => Animal> = {
  pollito,
  conejo,
  pez,
  gallina,
  perro,
};

export const registrarAnimal = (tipo: TipoAnimal, f: (i: number) => Animal) => {
  CREAR[tipo] = f;
};

export const crearAnimal = (tipo: TipoAnimal, i: number): Animal => {
  const f = CREAR[tipo];
  if (!f) throw new Error(`No conozco el animal «${tipo}». Los que hay: ${Object.keys(CREAR).join(", ")}`);
  const a = f(i);
  a.g.rotation.y = (rnd(i, 2) - 0.5) * 0.6;
  return a;
};

export const ANIMALES = Object.keys(CREAR) as TipoAnimal[];
