// PERSONAS con proporciones humanas (cabeza, cuello, hombros, codos, manos, rodillas y pies) en el mismo estilo
// «dibujo 3D» de la plantilla: formas redondeadas, colores pastel y contorno negro fino.
// Origen = entre los pies, en el suelo. Mira hacia +z. Mide unos 1,8 de alto.
import * as THREE from "three";
import { casco, mat } from "../motor/estilo";

type V3 = [number, number, number];

/** Malla redonda con contorno; la geometría se centra para que el contorno quede bien puesto. */
const redondo = (padre: THREE.Object3D, geo: THREE.BufferGeometry, color: string | THREE.Material, pos: V3, opciones: { rot?: V3; esc?: V3; grueso?: number; sinBorde?: boolean } = {}) => {
  geo.computeBoundingBox();
  const c = new THREE.Vector3();
  geo.boundingBox!.getCenter(c);
  geo.translate(-c.x, -c.y, -c.z);
  const g = new THREE.Group();
  g.add(new THREE.Mesh(geo, typeof color === "string" ? mat(color) : color));
  if (!opciones.sinBorde) g.add(casco(geo, opciones.grueso ?? 0.05));
  g.position.set(pos[0] + c.x, pos[1] + c.y, pos[2] + c.z);
  if (opciones.rot) g.rotation.set(...opciones.rot);
  if (opciones.esc) g.scale.set(...opciones.esc);
  padre.add(g);
  return g;
};

const torno = (perfil: [number, number][], lados = 24) => new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), lados);

/** Un hueso que cuelga: grupo en la articulación con una cápsula hacia abajo. */
const hueso = (padre: THREE.Object3D, pos: V3, radio: number, largo: number, color: string) => {
  const g = new THREE.Group();
  g.position.set(...pos);
  redondo(g, new THREE.CapsuleGeometry(radio, largo, 6, 12), color, [0, -largo / 2, 0], { grueso: 0.07 });
  padre.add(g);
  return g;
};

export type OpcionesHumano = {
  piel: string;
  pelo?: string;
  ropa?: string; // color de la faldita (shendyt)
  faraon?: boolean; // tocado nemes a rayas, barba, collar ancho y delantal dorado
  torsoRopa?: string; // camiseta (si no, torso desnudo)
  pantalon?: string; // pantalón largo (en vez de piernas desnudas y faldita)
  mangas?: string; // mangas largas
  gafas?: boolean;
  gorro?: string; // gorro de lana con pompón
};

export type Humano = {
  g: THREE.Group; // todo
  cuerpo: THREE.Group; // se inclina hacia delante al tirar
  piernas: { cadera: THREE.Group; rodilla: THREE.Group }[]; // 0 = izquierda, 1 = derecha
  brazos: { hombro: THREE.Group; codo: THREE.Group; mano: THREE.Group }[];
  cabeza: THREE.Group;
};

export const texturaRayas = (a = "#3f6fb5", b = "#f0c541", n = 8) => {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const x = c.getContext("2d")!;
  for (let i = 0; i < n; i++) {
    x.fillStyle = i % 2 ? a : b;
    x.fillRect(0, (i * 64) / n, 64, 64 / n);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

const oscurecer = (color: string, k: number) => "#" + new THREE.Color(color).multiplyScalar(k).getHexString();

export const crearHumano = (o: OpcionesHumano): Humano => {
  const g = new THREE.Group();
  const cuerpo = new THREE.Group();
  g.add(cuerpo);
  const piel = o.piel;
  const ropa = o.ropa ?? "#f6f3ea";

  // piernas: muslo, rodilla, espinilla y pie
  const piernas = [-1, 1].map((s) => {
    const cadera = hueso(cuerpo, [s * 0.095, 0.95, 0], 0.075, 0.3, o.pantalon ?? piel);
    const rodilla = hueso(cadera, [0, -0.43, 0], 0.062, 0.32, o.pantalon ?? piel);
    redondo(rodilla, new THREE.CapsuleGeometry(0.05, 0.12, 4, 10), o.pantalon ? "#3a2c24" : piel, [0, -0.43, 0.06], { rot: [Math.PI / 2, 0, 0], grueso: 0.08 });
    return { cadera, rodilla };
  });

  // faldita egipcia (más ancha abajo) y cinturón
  const perfil: [number, number][] = o.pantalon
    ? [[0.175, 0.8], [0.2, 0.82], [0.19, 0.95], [0.16, 1.03], [0, 1.03]]
    : [[0.17, 0.62], [0.255, 0.64], [0.235, 0.8], [0.19, 0.95], [0.16, 1.03], [0, 1.03]];
  redondo(cuerpo, torno(perfil), o.pantalon ?? ropa, [0, 0, 0], { grueso: 0.03 });
  redondo(cuerpo, new THREE.TorusGeometry(0.165, 0.025, 8, 24), o.faraon ? "#f0c541" : "#d8c9a6", [0, 1.0, 0], { rot: [Math.PI / 2, 0, 0], grueso: 0.1 });
  if (o.faraon) {
    const del = new THREE.BoxGeometry(0.16, 0.3, 0.03);
    redondo(cuerpo, del, new THREE.MeshToonMaterial({ map: texturaRayas("#f0c541", "#3f6fb5", 6) }), [0, 0.8, 0.22], { rot: [-0.12, 0, 0], grueso: 0.05 });
  }

  // torso: cintura, pecho y hombros (aplanado de delante a atrás)
  const torso = redondo(cuerpo, torno([[0.15, 1.0], [0.165, 1.12], [0.2, 1.3], [0.215, 1.4], [0.17, 1.48], [0.07, 1.52], [0, 1.52]]), o.torsoRopa ?? piel, [0, 0, 0], { esc: [1, 1, 0.72], grueso: 0.03 });
  torso.userData.torso = true;
  // cuello
  redondo(cuerpo, new THREE.CylinderGeometry(0.052, 0.06, 0.12, 14), piel, [0, 1.53, 0], { grueso: 0.08 });
  if (o.faraon) {
    // collar ancho a franjas
    redondo(cuerpo, new THREE.CylinderGeometry(0.13, 0.25, 0.08, 28), new THREE.MeshToonMaterial({ map: texturaRayas("#3f6fb5", "#f0c541", 4) }), [0, 1.47, 0], { esc: [1, 1, 0.78], grueso: 0.03 });
  }

  // brazos: hombro, codo y mano
  const brazos = [-1, 1].map((s) => {
    const hombro = hueso(cuerpo, [s * 0.235, 1.42, 0], 0.055, 0.22, o.mangas ?? piel);
    hombro.rotation.z = s * 0.08;
    const codo = hueso(hombro, [0, -0.3, 0], 0.048, 0.2, o.mangas ?? piel);
    const mano = new THREE.Group();
    mano.position.set(0, -0.28, 0);
    redondo(mano, new THREE.SphereGeometry(0.052, 14, 10), piel, [0, -0.03, 0], { esc: [0.8, 1.15, 0.6], grueso: 0.08 });
    codo.add(mano);
    return { hombro, codo, mano };
  });

  // cabeza con cara
  const cabeza = new THREE.Group();
  cabeza.position.set(0, 1.71, 0);
  cuerpo.add(cabeza);
  redondo(cabeza, new THREE.SphereGeometry(0.125, 24, 18), piel, [0, 0, 0], { esc: [0.9, 1.08, 0.96], grueso: 0.05 });
  // mandíbula un poco más estrecha
  redondo(cabeza, new THREE.SphereGeometry(0.09, 18, 12), piel, [0, -0.06, 0.025], { esc: [1, 0.9, 1], sinBorde: true });
  // orejas
  [-1, 1].forEach((s) => redondo(cabeza, new THREE.SphereGeometry(0.03, 12, 8), piel, [s * 0.112, 0, 0], { esc: [0.5, 1, 0.75], grueso: 0.12 }));
  // ojos (blanco + pupila), cejas, nariz y boca
  const tinta = new THREE.MeshBasicMaterial({ color: "#2a2422" });
  [-1, 1].forEach((s) => {
    const blanco = new THREE.Mesh(new THREE.SphereGeometry(0.021, 12, 8), new THREE.MeshBasicMaterial({ color: "#fbfaf6" }));
    blanco.scale.set(1.2, 0.85, 0.55);
    blanco.position.set(s * 0.042, 0.012, 0.106);
    const pupila = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 10, 8), tinta);
    pupila.position.set(s * 0.041, 0.011, 0.117);
    const ceja = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.008, 0.01), tinta);
    ceja.position.set(s * 0.043, 0.043, 0.111);
    ceja.rotation.z = -s * 0.15;
    cabeza.add(blanco, pupila, ceja);
    if (o.faraon) {
      // raya de kohl
      const kohl = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.005, 0.006), tinta);
      kohl.position.set(s * 0.066, 0.008, 0.106);
      kohl.rotation.z = s * 0.25;
      cabeza.add(kohl);
    }
  });
  redondo(cabeza, new THREE.SphereGeometry(0.02, 12, 8), oscurecer(piel, 0.93), [0, -0.018, 0.122], { esc: [0.85, 1.25, 1], grueso: 0.1 });
  if (o.gafas) {
    [-1, 1].forEach((s) => {
      const aro = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0045, 6, 20), tinta);
      aro.position.set(s * 0.043, 0.01, 0.122);
      cabeza.add(aro);
    });
    const puente = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.005, 0.005), tinta);
    puente.position.set(0, 0.014, 0.126);
    cabeza.add(puente);
  }
  const boca = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.004, 6, 16, Math.PI), new THREE.MeshBasicMaterial({ color: "#7a3a2c" }));
  boca.rotation.z = Math.PI;
  boca.position.set(0, -0.052, 0.112);
  cabeza.add(boca);

  if (o.faraon) {
    // nemes: paño a rayas sobre la cabeza, con las dos caídas sobre los hombros
    const rayas = new THREE.MeshToonMaterial({ map: texturaRayas() });
    redondo(cabeza, new THREE.SphereGeometry(0.14, 24, 16), rayas, [0, 0.035, -0.025], { esc: [1.05, 0.95, 1.05], grueso: 0.04 });
    redondo(cabeza, new THREE.BoxGeometry(0.29, 0.03, 0.05), "#f0c541", [0, 0.07, 0.085], { grueso: 0.1 });
    [-1, 1].forEach((s) => redondo(cabeza, new THREE.BoxGeometry(0.07, 0.26, 0.03), rayas, [s * 0.125, -0.14, 0.04], { rot: [0.15, 0, s * 0.08], grueso: 0.05 }));
    redondo(cabeza, new THREE.CylinderGeometry(0.05, 0.03, 0.2, 10), rayas, [0, -0.12, -0.12], { rot: [0.25, 0, 0], grueso: 0.06 });
    redondo(cabeza, new THREE.ConeGeometry(0.018, 0.05, 8), "#f0c541", [0, 0.11, 0.11], { grueso: 0.12 }); // cobra
    redondo(cabeza, new THREE.CylinderGeometry(0.018, 0.013, 0.1, 10), new THREE.MeshToonMaterial({ map: texturaRayas("#3f6fb5", "#f0c541", 6) }), [0, -0.15, 0.085], { rot: [0.2, 0, 0], grueso: 0.12 }); // barba
  } else {
    // pelo corto: casquete que deja ver la frente
    redondo(cabeza, new THREE.SphereGeometry(0.128, 22, 16), o.pelo ?? "#22201e", [0, 0.032, -0.03], { esc: [0.93, 0.98, 1.0], grueso: 0.04 });
    if (o.gorro) {
      redondo(cabeza, new THREE.SphereGeometry(0.138, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), o.gorro, [0, 0.045, -0.02], { esc: [0.95, 1.05, 1.0], grueso: 0.04 });
      redondo(cabeza, new THREE.TorusGeometry(0.128, 0.022, 8, 24), "#f4f3ee", [0, 0.05, -0.02], { rot: [Math.PI / 2, 0, 0], esc: [0.97, 1.03, 1], grueso: 0.08 });
      redondo(cabeza, new THREE.SphereGeometry(0.04, 12, 8), "#f4f3ee", [0, 0.19, -0.02], { grueso: 0.1 });
    }
  }

  return { g, cuerpo, piernas, brazos, cabeza };
};

/** Paso al andar (t en segundos, fase para que no vayan todos iguales). */
export const andar = (h: Humano, t: number, fase: number, fuerza = 1) => {
  const s = Math.sin(t * 6.5 + fase);
  h.piernas[0].cadera.rotation.x = s * 0.45 * fuerza;
  h.piernas[1].cadera.rotation.x = -s * 0.45 * fuerza;
  h.piernas[0].rodilla.rotation.x = Math.max(0, -s) * 0.7 * fuerza;
  h.piernas[1].rodilla.rotation.x = Math.max(0, s) * 0.7 * fuerza;
  h.cuerpo.position.y = Math.abs(s) * 0.025 * fuerza;
};

/** Brazos tirando de una cuerda que va por detrás, sobre el hombro. */
export const posturaTirar = (h: Humano) => {
  h.cuerpo.rotation.x = 0.18;
  h.brazos[0].hombro.rotation.set(-0.9, 0, -0.2);
  h.brazos[0].codo.rotation.set(-1.6, 0, 0);
  h.brazos[1].hombro.rotation.set(0.5, 0, 0.15);
  h.brazos[1].codo.rotation.set(-0.5, 0, 0);
};

/** Los dos brazos hacia delante (sujetar una jarra). */
export const posturaSujetar = (h: Humano) => {
  h.brazos.forEach((b, i) => {
    b.hombro.rotation.set(-1.1, 0, (i ? 1 : -1) * 0.25);
    b.codo.rotation.set(-0.7, 0, 0);
  });
};

/** Señalar con el brazo derecho; el izquierdo sujeta el cayado. */
export const posturaSenalar = (h: Humano) => {
  h.brazos[1].hombro.rotation.set(-1.45, 0, 0.35);
  h.brazos[1].codo.rotation.set(-0.15, 0, 0);
  h.brazos[0].hombro.rotation.set(-0.35, 0, -0.12);
  h.brazos[0].codo.rotation.set(-1.1, 0, 0);
};
