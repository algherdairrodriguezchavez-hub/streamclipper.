// El MOTOR: convierte una Idea (lista de momentos atados a palabras de la voz) en el short.
// Lo hace todo solo: coloca la habitación y el recinto, reparte los animales, los mueve, saca los objetos,
// mueve la cámara, pone los rótulos, los subtítulos, la música y los efectos.
import React, { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, Audio, Easing, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Idea, Momento, Donde, Forma } from "./idea";
import { crearAnimal } from "./animales";
import { crearObjeto } from "./objetos";
import { crearLugar, crearRecinto, Recinto } from "./escenario";
import { Animal, EstadoAnimal, Objeto } from "./tipos";
import { C, FPS, H, W, rnd } from "./estilo";
import { Tiempos, momentoEn } from "./voz";
import { Icono } from "./iconos";
import { cargarFuente, FUENTE } from "./fuentes";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const suave = Easing.inOut(Easing.cubic);
type P = [number, number];
type V3 = [number, number, number];

// ---------------------------------------------------------------- la línea de tiempo (se calcula una vez)
type Hecho = Momento & { t: number; k: number };

const lineaDeTiempo = (idea: Idea, tiempos: Tiempos): Hecho[] =>
  idea.momentos
    .map((m, k) => ({ ...m, t: momentoEn(tiempos, m.en), k }))
    .sort((a, b) => a.t - b.t || a.k - b.k);

// ---------------------------------------------------------------- dónde está cada cosa
const aSitio = (r: Recinto, d: Donde | undefined, porDefecto: Donde = [0, 0]): P => {
  const [x, z] = d ?? porDefecto;
  return [Math.max(-1, Math.min(1, x)) * r.ancho * 0.4, Math.max(-1, Math.min(1, z)) * r.fondo * 0.4];
};

const dentro = (r: Recinto, p: P, margen: number): P => [
  Math.max(-r.ancho / 2 + margen, Math.min(r.ancho / 2 - margen, p[0])),
  Math.max(-r.fondo / 2 + margen, Math.min(r.fondo / 2 - margen, p[1])),
];

/** Racimo apretado alrededor de c (espiral de Fermat: queda natural y sin solapes). */
const racimo = (c: P, n: number, sep: number): P[] =>
  Array.from({ length: n }, (_, i) => {
    const a = i * 2.39996;
    const rr = sep * 0.62 * Math.sqrt(i);
    return [c[0] + Math.cos(a) * rr, c[1] + Math.sin(a) * rr * 0.85];
  });

const formacion = (forma: Forma, d: Donde | undefined, n: number, r: Recinto, radio: number): P[] => {
  const sep = radio * 2.05;
  const m = radio * 0.9;
  let ps: P[];
  switch (forma) {
    case "rincon":
      ps = racimo(aSitio(r, d, [-1, -1]), n, sep * 0.92);
      break;
    case "monton":
      ps = racimo(aSitio(r, d, [-1, -1]), n, sep * 0.7);
      break;
    case "punto":
      ps = racimo(aSitio(r, d), n, sep);
      break;
    case "aro": {
      const c = aSitio(r, d);
      const R = Math.max(0.95, (n * sep) / (2 * Math.PI));
      ps = Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 + 0.3;
        return [c[0] + Math.cos(a) * R, c[1] + Math.sin(a) * R * 0.85];
      });
      break;
    }
    case "paredes": {
      const per = 2 * (r.ancho + r.fondo);
      ps = Array.from({ length: n }, (_, i) => {
        let s = ((i + 0.5) / n) * per;
        const a = r.ancho, b = r.fondo;
        if (s < a) return [-a / 2 + s, -b / 2];
        s -= a;
        if (s < b) return [a / 2, -b / 2 + s];
        s -= b;
        if (s < a) return [a / 2 - s, b / 2];
        s -= a;
        return [-a / 2, b / 2 - s];
      });
      break;
    }
    case "fila": {
      const c = aSitio(r, d);
      ps = Array.from({ length: n }, (_, i) => [c[0] + (i - (n - 1) / 2) * sep * 0.95, c[1]]);
      break;
    }
    default: {
      // sueltos: rejilla con un poco de azar
      const cols = Math.ceil(Math.sqrt((n * r.ancho) / r.fondo));
      const filas = Math.ceil(n / cols);
      ps = Array.from({ length: n }, (_, i) => {
        const cx = (i % cols) + 0.5 + (rnd(i, 11) - 0.5) * 0.5;
        const cz = Math.floor(i / cols) + 0.5 + (rnd(i, 12) - 0.5) * 0.5;
        return [(cx / cols - 0.5) * (r.ancho - 2 * m), (cz / filas - 0.5) * (r.fondo - 2 * m)];
      });
    }
  }
  return ps.map((p) => dentro(r, p, m));
};

// ---------------------------------------------------------------- estado en el segundo t
type EstadoForma = { forma: Forma; donde?: Donde; alto: number; t: number; antes?: { forma: Forma; donde?: Donde; alto: number } };

const formaEn = (hechos: Hecho[], t: number): EstadoForma => {
  let actual: EstadoForma = { forma: "sueltos", alto: 0, t: -99 };
  for (const h of hechos) {
    if (h.t > t) break;
    if (h.animales) actual = { forma: h.animales, donde: h.donde, alto: h.alto ?? 0, t: h.t, antes: { forma: actual.forma, donde: actual.donde, alto: actual.alto } };
  }
  return actual;
};

const accionEn = (hechos: Hecho[], t: number) => {
  let a: { accion?: EstadoAnimal["accion"]; t: number } = { t: -99 };
  for (const h of hechos) {
    if (h.t > t) break;
    if (h.accion) a = { accion: h.accion === "nada" ? undefined : h.accion, t: h.t };
  }
  return a;
};

const unoEn = (hechos: Hecho[], t: number) => {
  let u: { donde?: Donde; accion?: EstadoAnimal["accion"]; t: number; antes?: Donde; activo: boolean } = { t: -99, activo: false };
  for (const h of hechos) {
    if (h.t > t) break;
    if (h.uno) {
      if (h.uno.vuelve) u = { t: h.t, antes: u.donde, activo: false };
      else u = { donde: h.uno.donde ?? u.donde, accion: h.uno.accion === "nada" ? undefined : h.uno.accion ?? u.accion, t: h.t, antes: u.donde, activo: true };
    }
  }
  return u;
};

const nocheEn = (hechos: Hecho[], t: number) => {
  let v = 0;
  let desde = -99;
  let antes = 0;
  for (const h of hechos) {
    if (h.t > t) break;
    if (h.noche !== undefined) {
      antes = v;
      v = h.noche ? 1 : 0;
      desde = h.t;
    }
  }
  return antes + (v - antes) * interpolate(t, [desde - 0.15, desde + 0.35], [0, 1], clamp);
};

// ---------------------------------------------------------------- cámara
type Toma = { t: number; mira: V3; dist: number; elev: number; az: number };

const tomas = (idea: Idea, hechos: Hecho[], r: Recinto, radio: number, n: number, sitioObjeto: (h: Hecho) => V3, fin: number): Toma[] => {
  const e = r.escala;
  const yS = r.suelo;
  const frontal = !!r.frontal;
  const azs = frontal ? [8, -6, 12, -10, 5] : [26, 18, 32, 14, 28, 20];
  const elevMedio = frontal ? 6 : 24;
  const elevCerca = frontal ? 4 : 22;
  const general = (t: number): Toma => ({ t, mira: [0, yS + (frontal ? 0.9 : 1.0) * e + (frontal ? 0 : 0.6), frontal ? 0 : -r.fondo * 0.25], dist: (frontal ? 16 : 15) * e, elev: frontal ? 8 : 18, az: frontal ? 6 : 26 });
  const lista: Toma[] = [general(0)];
  let k = 0;
  let ultimoCentro: V3 = [0, yS + 0.5, 0];
  for (const h of hechos) {
    let toma: Toma | null = null;
    const az = azs[k % azs.length];
    const cerca = (c: V3, dist = 7.6): Toma => ({ t: h.t - 0.25, mira: [c[0], c[1] + (frontal ? 0 : 0.35 * e), c[2]], dist: dist * e, elev: elevCerca, az });
    const medio = (c: V3): Toma => ({ t: h.t - 0.25, mira: [c[0] * 0.6, c[1] + (frontal ? 0.2 : 0.55 * e), c[2] * 0.6 - (frontal ? 0 : 0.3)], dist: 10.5 * e, elev: elevMedio, az });
    const centroDonde = (d?: Donde): V3 => {
      const [x, z] = aSitio(r, d);
      return [x, yS + (r.agua ? 1.0 : 0.4), z];
    };
    if (h.camara === "general") toma = { ...general(h.t - 0.25), az };
    else if (h.problema) toma = cerca(h.donde ? centroDonde(h.donde) : ultimoCentro);
    else if (h.pon) {
      const s = sitioObjeto(h);
      toma = h.camara === "cerca" ? cerca(s) : medio(s);
      ultimoCentro = s;
    } else if (h.recuerdo) toma = medio(centroDonde(h.donde));
    else if (h.animales || h.uno) {
      const c = h.uno?.donde ? centroDonde(h.uno.donde) : centroDonde(h.donde);
      toma = h.camara === "cerca" || h.uno ? cerca(c) : medio(c);
      ultimoCentro = c;
    } else if (h.camara === "cerca") toma = cerca(ultimoCentro);
    else if (h.camara === "medio") toma = medio(ultimoCentro);
    if (toma) {
      // no cambiar de plano dos veces en menos de 1,2 s: se queda el último
      while (lista.length > 1 && toma.t - lista[lista.length - 1].t < 1.2) lista.pop();
      lista.push(toma);
      k++;
    }
  }
  // final: plano general con toda la casa terminada
  const tf = Math.max(fin - 4.2, (lista[lista.length - 1]?.t ?? 0) + 1.5);
  if (tf < fin - 1) lista.push({ ...general(tf), az: frontal ? -4 : 30 });
  return lista;
};

const posCamara = (lista: Toma[], t: number) => {
  let k = 0;
  while (k + 1 < lista.length && lista[k + 1].t <= t) k++;
  const b = lista[k];
  const a = lista[Math.max(0, k - 1)];
  const p = k === 0 ? 1 : suave(Math.min(1, (t - b.t) / 1.1));
  const mez = (x: number, y: number) => x + (y - x) * p;
  const mira: V3 = [mez(a.mira[0], b.mira[0]), mez(a.mira[1], b.mira[1]), mez(a.mira[2], b.mira[2])];
  const deriva = Math.min((t - b.t) * 0.025, 0.1); // nunca quieta: se acerca despacio
  const dist = mez(a.dist, b.dist) * (1 - deriva);
  const el = (mez(a.elev, b.elev) * Math.PI) / 180;
  const az = (mez(a.az, b.az) * Math.PI) / 180;
  const pos = new THREE.Vector3(mira[0] + Math.sin(az) * Math.cos(el) * dist, mira[1] + Math.sin(el) * dist, mira[2] + Math.cos(az) * Math.cos(el) * dist);
  return { pos, mira: new THREE.Vector3(...mira) };
};

const camaraThree = (c: { pos: THREE.Vector3; mira: THREE.Vector3 }) => {
  const cam = new THREE.PerspectiveCamera(38, W / H, 0.1, 300);
  cam.position.copy(c.pos);
  cam.lookAt(c.mira);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  return cam;
};

const proyectar = (cam: THREE.PerspectiveCamera, p: V3) => {
  const v = new THREE.Vector3(...p).project(cam);
  return { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H, delante: v.z < 1 };
};

// ---------------------------------------------------------------- el mundo 3D
type Mundo = {
  raiz: THREE.Group;
  recinto: Recinto;
  animales: Animal[];
  objetos: { h: Hecho; o: Objeto; sitio: V3; quitado?: number }[];
  recuerdos: { h: Hecho; g: THREE.Group; mats: THREE.Material[] }[];
  sitioObjeto: (h: Hecho) => V3;
};

const crearMundo = (idea: Idea, hechos: Hecho[]): Mundo => {
  const recinto = crearRecinto(idea.recinto);
  const lugar = idea.lugar ?? (idea.recinto === "gallinero" ? "jardin" : "casa");
  const raiz = new THREE.Group();
  raiz.add(crearLugar(lugar, recinto.escala));
  raiz.add(recinto.g);
  const animales = Array.from({ length: Math.max(1, Math.min(12, idea.cuantos)) }, (_, i) => {
    const a = crearAnimal(idea.animal, i);
    if (a.nada) a.g.scale.multiplyScalar(1.6); // los peces, más grandes: el acuario es grande
    raiz.add(a.g);
    return a;
  });
  const sitioObjeto = (h: Hecho): V3 => {
    const [x, z] = aSitio(recinto, h.donde);
    const o = crearObjetoCache(h.pon!);
    if (o.pared) return [x, recinto.suelo, -recinto.fondo / 2 + 0.25];
    return [x, recinto.suelo, z];
  };
  const cache: Record<string, Objeto> = {};
  const crearObjetoCache = (tipo: string) => (cache[tipo] ??= crearObjeto(tipo));
  const objetos = hechos
    .filter((h) => h.pon)
    .map((h) => {
      const o = crearObjeto(h.pon!);
      const sitio = sitioObjeto(h);
      o.g.position.set(...sitio);
      o.g.visible = false;
      raiz.add(o.g);
      const q = hechos.find((x) => x.quita === h.pon && x.t > h.t);
      return { h, o, sitio, quitado: q?.t };
    });
  const recuerdos = hechos
    .filter((h) => h.recuerdo)
    .map((h) => {
      const a = crearAnimal(h.recuerdo!, 0);
      const mats: THREE.Material[] = [];
      a.g.traverse((m) => {
        if ((m as THREE.Mesh).isMesh) {
          const mm = new THREE.MeshBasicMaterial({ color: "#a6e05a", transparent: true, opacity: 0.5, depthWrite: false });
          (m as THREE.Mesh).material = mm;
          mats.push(mm);
        } else if ((m as THREE.Line).isLine || (m as unknown as { isLineSegments2?: boolean }).isLineSegments2) m.visible = false;
      });
      const [x, z] = aSitio(recinto, h.donde, [-1, -1]);
      a.g.position.set(x, recinto.suelo, z);
      a.g.scale.multiplyScalar(idea.animal === "pollito" && h.recuerdo === "gallina" ? 1.4 : 1.6);
      a.g.visible = false;
      raiz.add(a.g);
      return { h, g: a.g, mats };
    });
  return { raiz, recinto, animales, objetos, recuerdos, sitioObjeto };
};

const Escena: React.FC<{ idea: Idea; hechos: Hecho[]; mundo: Mundo; lista: Toma[] }> = ({ idea, hechos, mundo, lista }) => {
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
  const { recinto: r, animales, objetos, recuerdos } = mundo;
  const n = animales.length;
  const radio = animales[0].radio;

  // objetos: aparecen (los colgantes bajan desde arriba) y se quitan
  const visibles: { sitio: V3; radio: number; suelo: boolean }[] = [];
  for (const { h, o, sitio, quitado } of objetos) {
    const tam = h.tam ?? 1;
    const ap = interpolate(t, [h.t - 0.1, h.t + 0.6], [0, 1], { ...clamp, easing: Easing.out(Easing.back(1.6)) });
    const qu = quitado ? interpolate(t, [quitado, quitado + 0.4], [1, 0], clamp) : 1;
    const k = Math.min(ap, qu);
    o.g.visible = k > 0.001;
    if (!o.g.visible) continue;
    if (o.colgante) {
      const baja = interpolate(t, [h.t - 0.2, h.t + 1.0], [0, 1], { ...clamp, easing: Easing.out(Easing.back(1.1)) });
      o.g.position.set(sitio[0], sitio[1] + (1 - baja) * 8, sitio[2]);
      o.g.scale.setScalar(tam * (qu < 1 ? qu : 1));
    } else {
      o.g.position.set(...sitio);
      o.g.scale.set(tam * Math.max(k, 0.001), tam * Math.max(k, 0.001), tam * Math.max(k, 0.001));
    }
    o.animar?.(t);
    if (!o.colgante && o.alto * tam > 0.6 && o.radio * tam < 1.3 && k > 0.5) visibles.push({ sitio, radio: o.radio * tam, suelo: true });
  }

  // recuerdos (la madre en transparente)
  for (const { h, g, mats } of recuerdos) {
    const v = interpolate(t, [h.t - 0.3, h.t + 0.2, h.t + 2.6, h.t + 3.0], [0, 1, 1, 0], clamp);
    g.visible = v > 0;
    mats.forEach((m) => ((m as THREE.MeshBasicMaterial).opacity = 0.5 * v));
  }

  // animales
  const fo = formaEn(hechos, t);
  const ahora = formacion(fo.forma, fo.donde, n, r, radio);
  const antes = fo.antes ? formacion(fo.antes.forma, fo.antes.donde, n, r, radio) : ahora;
  const ac = accionEn(hechos, t);
  const uno = unoEn(hechos, t);
  const intensidadAccion = interpolate(t, [ac.t, ac.t + 0.5], [0, 1], clamp);
  animales.forEach((a, i) => {
    // en la formación
    const retraso = rnd(i, 5) * 0.35;
    const dx0 = ahora[i][0] - antes[i][0];
    const dz0 = ahora[i][1] - antes[i][1];
    const largo = Math.hypot(dx0, dz0);
    const dur = Math.max(0.6, largo / 2.4);
    const p = fo.t < 0 ? 1 : suave(Math.min(1, Math.max(0, (t - fo.t - retraso) / dur)));
    let x = antes[i][0] + dx0 * p;
    let z = antes[i][1] + dz0 * p;
    let andando = p > 0 && p < 1 && largo > 0.05;
    let dx = dx0, dz = dz0;
    let accion = ac.accion;
    let intensidad = intensidadAccion;
    // el protagonista
    if (i === 0 && (uno.activo || uno.antes)) {
      const desde: P = uno.antes ? aSitio(r, uno.antes) : [x, z];
      const hasta: P = uno.activo && uno.donde ? aSitio(r, uno.donde) : [x, z];
      const l = Math.hypot(hasta[0] - desde[0], hasta[1] - desde[1]);
      const q = suave(Math.min(1, Math.max(0, (t - uno.t) / Math.max(0.6, l / 2.4))));
      x = desde[0] + (hasta[0] - desde[0]) * q;
      z = desde[1] + (hasta[1] - desde[1]) * q;
      andando = q > 0 && q < 1 && l > 0.05;
      dx = hasta[0] - desde[0];
      dz = hasta[1] - desde[1];
      if (uno.activo) {
        accion = uno.accion;
        intensidad = interpolate(t, [uno.t + 0.3, uno.t + 0.8], [0, 1], clamp);
      }
    }
    // que no se metan dentro de los objetos
    for (const v of visibles) {
      const ex = x - v.sitio[0];
      const ez = z - v.sitio[2];
      const d = Math.hypot(ex, ez);
      const min = v.radio + radio * 0.7;
      if (d < min) {
        const k = d > 0.001 ? min / d : 1;
        x = v.sitio[0] + (d > 0.001 ? ex * k : min);
        z = v.sitio[2] + (d > 0.001 ? ez * k : 0);
      }
    }
    [x, z] = dentro(r, [x, z], radio * 0.8);
    let y = r.suelo;
    if (a.nada && r.agua) {
      const [y0, y1] = r.agua;
      const base = fo.forma === "monton" || fo.forma === "rincon" ? y0 + 0.2 : y0 + (y1 - y0) * (0.25 + rnd(i, 21) * 0.6);
      const arriba = accion === "contento" ? (y1 - base) * intensidad : 0;
      y = base + arriba + Math.sin(t * 1.4 + i * 2) * 0.12;
    }
    // subidos (palo, rampa…): saltan a la altura nueva
    const altoAntes = fo.antes?.alto ?? 0;
    y += altoAntes + (fo.alto - altoAntes) * p + (fo.alto !== altoAntes ? Math.sin(p * Math.PI) * 0.4 : 0);
    // montón: los de atrás, encima
    if (fo.forma === "monton" && !a.nada) y += (i >= Math.ceil(n * 0.6) ? radio * 0.9 : 0) * p;
    a.g.position.set(x, y, z);
    if (andando && Math.abs(dx) + Math.abs(dz) > 0.01) a.g.rotation.y = Math.atan2(dx, dz);
    else if (!andando) {
      // quietos: miran más o menos a la cámara
      const haciaCam = Math.atan2(c.pos.x - x, c.pos.z - z);
      a.g.rotation.y = haciaCam + (rnd(i, 2) - 0.5) * 1.6 + Math.sin(t * 0.7 + i) * 0.2;
    }
    a.animar({ t, i, andando, accion, intensidad });
  });

  return (
    <>
      <ambientLight intensity={2.0} />
      <directionalLight position={[6, 12, 8]} intensity={1.1} />
      <primitive object={mundo.raiz} />
    </>
  );
};

// ---------------------------------------------------------------- textos y efectos encima
const contorno = (px: number) => ({ WebkitTextStroke: `${px}px #222`, paintOrder: "stroke fill" as const });

const Subtitulo: React.FC<{ tiempos: Tiempos; t: number }> = ({ tiempos, t }) => {
  const ps = tiempos.palabras;
  let k = -1;
  for (let i = 0; i < ps.length; i++) if (ps[i].ini <= t) k = i;
  if (k < 0 || t > ps[k].fin + 0.6) return null;
  const txt = ps[k].p.replace(/[.,;:¿?¡!…"«»]/g, "").toLowerCase();
  const s = interpolate(t - ps[k].ini, [0, 0.08], [0.85, 1], clamp);
  return (
    <div style={{ position: "absolute", top: 1360, width: "100%", textAlign: "center", fontFamily: FUENTE, fontWeight: 600, fontSize: 66, color: "white", ...contorno(7), transform: `scale(${s})` }}>
      {txt}
    </div>
  );
};

const ARTICULOS = ["el", "la", "los", "las", "un", "una", "unos", "unas"];

const Nombre: React.FC<{ texto: string; t: number; desde: number; hasta: number }> = ({ texto, t, desde, hasta }) => {
  if (t < desde || t > hasta) return null;
  const palabras = texto.trim().split(/\s+/);
  const art = ARTICULOS.includes(palabras[0].toLowerCase()) ? palabras.shift()! : "";
  const resto = palabras.join(" ");
  const s = interpolate(t, [desde, desde + 0.3], [0.3, 1], { ...clamp, easing: Easing.out(Easing.back(2.2)) }) * interpolate(t, [hasta - 0.2, hasta], [1, 0], clamp);
  const tam = resto.length > 16 ? 76 : 92;
  return (
    <div style={{ position: "absolute", left: 540, top: 380, width: 960, transform: `translate(-50%,-50%) scale(${s}) rotate(-4deg)`, textAlign: "center", fontFamily: FUENTE, fontWeight: 800, lineHeight: 0.95, ...contorno(10) }}>
      {art && <div style={{ fontSize: 46, color: "white" }}>{art}</div>}
      <div style={{ fontSize: tam, color: "#ffc531" }}>{resto}</div>
    </div>
  );
};

const Marca: React.FC<{ texto: string; t: number; desde: number; hasta: number; hueco: number }> = ({ texto, t, desde, hasta, hueco }) => {
  if (t < desde || t > hasta) return null;
  const s = interpolate(t, [desde, desde + 0.27], [0.3, 1], { ...clamp, easing: Easing.out(Easing.back(2)) }) * interpolate(t, [hasta - 0.2, hasta], [1, 0], clamp);
  const x = hueco === 0 ? 300 : 780;
  return (
    <div style={{ position: "absolute", left: x, top: 250, transform: `translate(-50%,-50%) scale(${s})`, fontFamily: FUENTE, fontWeight: 800, fontSize: 74, color: "#ffc531", whiteSpace: "nowrap", ...contorno(9) }}>
      {texto}
    </div>
  );
};

// ---------------------------------------------------------------- el short
export const MUSICAS = { alegre: "alegre.mp3", tranquilo: "tranquilo.mp3", curioso: "curioso.mp3" };

export const ShortAnimales: React.FC<{ idea: Idea; tiempos: Tiempos; sinVoz?: boolean; voz?: string }> = ({ idea, tiempos, sinVoz, voz }) => {
  cargarFuente();
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const t = f / FPS;
  const fin = tiempos.duracion;
  const hechos = useMemo(() => lineaDeTiempo(idea, tiempos), [idea, tiempos]);
  const mundo = useMemo(() => crearMundo(idea, hechos), [idea, hechos]);
  const lista = useMemo(() => tomas(idea, hechos, mundo.recinto, mundo.animales[0].radio, mundo.animales.length, mundo.sitioObjeto, fin), [idea, hechos, mundo, fin]);
  const cam = camaraThree(posCamara(lista, t));
  const noche = nocheEn(hechos, t);

  // cuánto dura cada rótulo: hasta el siguiente momento que cambie algo (máx. 2,8 s)
  const siguiente = (h: Hecho) => {
    const s = hechos.find((x) => x.t > h.t + 0.4 && (x.nombre || x.pon || x.problema || x.marca || x.animales));
    return Math.min(h.t + 2.8, (s?.t ?? fin) - 0.05);
  };
  const marcas = hechos.filter((h) => h.marca);
  const efectos: { t: number; archivo: string; vol: number }[] = [];
  hechos.forEach((h) => {
    if (h.pon) efectos.push({ t: h.t - 0.15, archivo: "whoosh.wav", vol: 0.3 });
    if (h.nombre) efectos.push({ t: h.t, archivo: "pop.wav", vol: 0.45 });
  });
  const musica = MUSICAS[idea.musica ?? "alegre"];

  return (
    <AbsoluteFill style={{ background: C.pared }}>
      <AbsoluteFill style={{ filter: `saturate(0.92) brightness(${1 - noche * 0.35})` }}>
        <ThreeCanvas width={width} height={height} gl={{ antialias: true }}>
          <Escena idea={idea} hechos={hechos} mundo={mundo} lista={lista} />
        </ThreeCanvas>
      </AbsoluteFill>
      {noche > 0 && <AbsoluteFill style={{ background: "#1c2a5a", mixBlendMode: "multiply", opacity: noche * 0.45 }} />}

      {hechos
        .filter((h) => h.problema)
        .map((h, k) => {
          const [x, z] = aSitio(mundo.recinto, h.donde);
          const alto = mundo.recinto.suelo + mundo.animales[0].alto * 1.5 + (mundo.recinto.agua ? 0.8 : 0);
          const p = proyectar(cam, [x, alto, z]);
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
