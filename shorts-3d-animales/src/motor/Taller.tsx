// «Taller»: enseña UN animal u objeto girando despacio sobre un suelo, para revisar cómo queda.
//   npx remotion still src/index.ts taller salida/x.png --props='{"tipo":"animal","nombre":"conejo"}' --frame=20
import React, { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { C, caja, FPS } from "./estilo";
import { crearAnimal } from "./animales";
import { crearObjeto } from "./objetos";

export type PropsTaller = { tipo: "animal" | "objeto"; nombre: string; accion?: string; andando?: boolean; varios?: number };

const Escena: React.FC<PropsTaller> = ({ tipo, nombre, accion, andando, varios = 1 }) => {
  const f = useCurrentFrame();
  const t = f / FPS;
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const { raiz, cosas } = useMemo(() => {
    const raiz = new THREE.Group();
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) caja(raiz, [1, 0.1, 1], [i, -0.05, j], (i + j) % 2 === 0 ? C.sueloA : C.sueloB);
    const cosas = Array.from({ length: varios }, (_, k) => {
      const a = tipo === "animal" ? crearAnimal(nombre as never, k) : crearObjeto(nombre as never);
      a.g.position.x = (k - (varios - 1) / 2) * 1.1;
      raiz.add(a.g);
      return a;
    });
    return { raiz, cosas };
  }, [tipo, nombre, varios]);
  cosas.forEach((c, k) => {
    if ("animar" in c && tipo === "animal") (c as ReturnType<typeof crearAnimal>).animar({ t, i: k, andando: !!andando, accion: accion as never, intensidad: 1 });
    else (c as ReturnType<typeof crearObjeto>).animar?.(t);
    if (tipo === "animal" && "nada" in c && c.nada) c.g.position.y = 0.6;
  });
  const alto = Math.max(...cosas.map((c) => c.alto), 0.5);
  const r = 2.2 + alto * 1.6 + varios * 0.5;
  const ang = 0.5 + t * 0.35;
  useLayoutEffect(() => {
    camera.fov = 35;
    camera.position.set(Math.sin(ang) * r, alto * 0.5 + r * 0.42, Math.cos(ang) * r);
    camera.lookAt(0, alto * 0.45, 0);
    camera.updateProjectionMatrix();
  });
  return (
    <>
      <ambientLight intensity={2.0} />
      <directionalLight position={[6, 12, 8]} intensity={1.1} />
      <primitive object={raiz} />
    </>
  );
};

export const Taller: React.FC<PropsTaller> = (p) => {
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ background: C.pared }}>
      <ThreeCanvas width={width} height={height} gl={{ antialias: true }}>
        <Escena {...p} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
