# Guía para Claude: hacer una IDEA PROPIA del usuario

El usuario te pide un short de lo que quiera («hazme uno de un hámster», «de cómo preparar la caja de los gatitos»,
«de por qué los gallineros tienen rampa»). Tú haces el guion y los momentos; él hace la voz; la plantilla lo monta.

## 1. Qué hay disponible

Ejecuta `animales objetos`. Hoy hay:
- **Animales:** pollito, conejo, pez (betta), gallina, perro (cachorro).
- **Recintos:** caja (cartón), jaula, acuario (con agua), gallinero (en el jardín), ninguno (suelo con una alfombra).
- **Objetos:** más de 40 (lámpara de calor, bebedero, casita, henil, calentador, filtro, plantas, aseladero, nidal,
  valla, parque, cama, manta, empapador, rampa, rueda, túnel, arenero, termómetro, ventilador, toldo…).

Si el animal que pide no existe, usa el más parecido y díselo con naturalidad («uso el conejo, que es lo más parecido
a un hámster»), o propón cambiar el tema a uno de los animales que hay. Si un objeto no existe, mira el apartado 5.

## 2. El guion (lo más importante)

La fórmula, siempre igual (mira los 5 guiones de `Guiones/` como ejemplo):

1. **Lo mínimo:** «Si tu [animal] [tiene/vive en] [lo más básico], ya tiene casa.»
2. **Cuatro veces** (ni más ni menos):
   - «**Pero** [un problema concreto y que se VEA]…» + el porqué en una frase sencilla.
   - «**Así que** [pones/cuelgas/llenas/le das] [la cosa que lo arregla]…» (+ un dato: 26 grados, 30 cm, uno por cada cuatro).
   - «**Eso es** [el nombre de la cosa].»
3. **Cierre:** «Ahora lo tiene todo. Si tienes [animal], que [el consejo del título]. Y así es como…»
   (el «Y así es como…» enlaza con el principio: mucha gente lo ve dos veces).

Reglas:
- **Que sea VERDAD.** Son consejos de cuidado de animales: si no estás seguro de un dato, busca y comprueba, o no lo
  pongas. Nada peligroso para el animal.
- 140-190 palabras (50-75 segundos de voz). Frases cortas. Palabras de todos los días. El porqué de cada «Pero», en UNA frase.
- Los números, **en letras** («veinticinco grados»): así los lee bien la voz y los momentos los encuentran. La cifra con
  símbolo va en la `marca` («25 °C»).
- Título en negativo: «Nunca hagas X» / «Tu [animal] no debería…». Va en `titulo` de la idea.
- Enséñale el guion y espera su visto bueno antes de seguir (si ya te lo ha dado, sigue).

## 3. Los momentos (`src/ideas/N.ts`)

`animales nueva "Título"` crea `src/ideas/N.ts` desde la plantilla. Rellena `animal`, `cuantos` (1-12; 1 si el
guion habla de UN animal), `recinto`, `lugar` (`"casa"` = una habitación, o `"jardin"` = césped y valla; el gallinero
va siempre en el jardín), `musica` (alegre, tranquilo o curioso) y la lista `momentos`.

Cada momento pasa cuando la voz dice la palabra de `en` (minúsculas o mayúsculas da igual; las tildes también).
Se busca la palabra ENTERA tal como está en el guion («sol» no encuentra «solo»). Sin número, es la primera vez que
sale; si sale varias veces y quieres otra, di cuál: `["eso es", 2]` es el segundo «eso es».

Campos de un momento (se pueden juntar varios en el mismo):
- `animales`: dónde van todos — `sueltos`, `rincon`, `monton`, `punto`, `aro`, `paredes`, `fila` (+ `donde`).
  `alto: 1.45` los sube (dormir en un palo).
- `accion`: qué hacen todos desde ahora — `comer`, `dormir`, `temblar`, `beber`, `mojado`, `resbalar`, `contento`, `nada`.
- `uno`: solo el protagonista — `{ donde: [x, z], accion: "mojado" }`; `{ vuelve: true }` lo devuelve con el grupo.
- `pon`: aparece un objeto (con `donde` y, si hace falta, `tam: 0.8`). `quita`: lo quita (por su nombre).
- `problema`: icono encima de `donde` — `frio`, `calor`, `agua`, `alerta`, `sueno`, `olor`, `resbala`, `hambre`,
  `miedo`, `ruido`, `dolor`, `sucio`, `corazon`.
- `nombre`: el rótulo grande de «Eso es…» → `"la lámpara de calor"` (el artículo sale pequeño encima).
- `marca`: rótulo corto de un dato → `"26 °C"`, `"30 cm"`, `"día 1"`.
- `noche: true / false`, `recuerdo: "gallina"` (silueta transparente: la madre que los calentaba…).
- `camara: "general" | "medio" | "cerca"` solo si la cámara automática no enseña bien algo.

`donde` es un sitio del recinto de -1 a 1: `[-1, -1]` rincón del fondo a la izquierda, `[0, 0]` el centro,
`[1, 1]` delante a la derecha. Pon lo grande (casitas, nidales) al fondo (`z` negativo) para que no tape a los animales.

Receta para cada «Pero → Así que → Eso es»:
```ts
{ en: "esquina", animales: "rincon", donde: [1, -1] },                 // el problema se VE
{ en: "temblando", accion: "temblar", problema: "miedo", donde: [1, -1] },
{ en: "casita", pon: "casita", donde: [-0.65, -0.55] },                 // «así que pones…»
{ en: "atrapado", animales: "punto", donde: [-0.5, 0.1], accion: "nada" }, // ya están bien
{ en: ["eso es", 2], nombre: "el escondite" },
```
Medidas para colocar las cosas: el recinto mide unos 5 × 3,5 (el gallinero 6,5 × 4); un pollito, 0,75 de alto.
Los objetos grandes (casita, nidal, parque, valla, toldo, corral-redondo, alfombrilla, grava, virutas, paja) ocupan
casi medio recinto o todo el suelo; los pequeños (cuencos, comida, pelota, mordedor) caben en cualquier sitio. Si dudas
de cómo es uno, fotografíalo con el taller (apartado 5). `bebedero` es de plato (para pollitos, conejos, gallinas).

Si el problema es algo que no hay en la biblioteca (moscas, el sol, un zorro), enséñalo con su icono de `problema`
(`alerta`, `calor`, `miedo`…), un `recuerdo` o una `marca`; no hace falta dibujarlo.

Mira `src/ideas/1.ts` a `5.ts`: son ejemplos completos. Al terminar: `animales tsc` (tiene que decir que está bien).

## 4. Revisar antes de montar

Cuando tenga la voz: `animales voz N` → `animales fotos N` → abre `salida/fotos-N.jpg` y mira (las fotos caen
justo después de cada objeto, rótulo y dato; los iconos salen encima de `donde`: si ahí hay algo alto, mueve `donde`
un poco hacia delante):
- ¿Se ve cada objeto cuando se nombra? ¿Algo tapa a los animales? → mueve `donde` o usa `tam`.
- ¿Algún rótulo pisa a otro? → quita una `marca` o cámbiala de momento.
- ¿Los animales hacen lo que dice la voz? → ajusta `animales`/`accion`/`uno`.
Arregla, vuelve a sacar las fotos y, cuando esté bien, `animales montar N`.

## 5. Si falta un objeto

Primero intenta con uno parecido (una `casita` vale de escondite, la `paja` de heno, `comida` de pienso, `objeto` es
una caja con «?»). Si de verdad hace falta uno nuevo, añádelo en `src/motor/objetos.ts` siguiendo el estilo de los
que hay (`mat()` para los colores pastel, `aristas()`/`casco()` para el contorno negro, origen en el centro de la base,
medidas al lado de un pollito que mide 0,75) y regístralo en `CREAR`. Revísalo con:
`npx remotion still src/index.ts taller salida/obj.png --props='{"tipo":"objeto","nombre":"tu-objeto"}' --frame=20 --scale=0.4`
(con el Node de la plantilla) y mira la foto antes de usarlo.
