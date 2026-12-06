#!/usr/bin/env python3
"""Shorts 3D de Animales — órdenes que usa Claude para hacer un short (Mac y Windows).

    animales comprobar              ¿está todo instalado?
    animales ideas                  las ideas de esta plantilla, con su guion
    animales objetos                los animales, recintos y objetos que se pueden usar en una idea
    animales nueva "Título"         crea una IDEA PROPIA (la siguiente libre: 6, 7…) con su guion y su archivo de momentos
    animales voz N                  coge el audio de «Pon aquí tu voz», lo nivela y apunta el segundo de cada palabra
    animales fotos N                saca 12 fotos del short N en una hoja (para revisarlo antes de montarlo)
    animales montar N               hace el short N y lo deja en «Vídeos listos» (con su título y descripción)
    animales tsc                    comprueba el código de las ideas

N es el número de la idea. La voz la hace el usuario en ElevenLabs con el guion de la carpeta «Guiones».
"""
import difflib
import json
import os
import re
import shutil
import subprocess
import sys
import time
import unicodedata

os.environ.setdefault("CT2_VERBOSE", "-3")  # que la librería de la voz no escriba avisos en inglés
from pathlib import Path

for _flujo in (sys.stdout, sys.stderr):
    try:
        _flujo.reconfigure(encoding="utf-8")
    except Exception:
        pass

RAIZ = Path(__file__).resolve().parents[1]
GUIONES = RAIZ / "Guiones"
TU_VOZ = RAIZ / "Pon aquí tu voz"
LISTOS = RAIZ / "Vídeos listos"
VOCES = RAIZ / "public" / "voces"
SALIDA = RAIZ / "salida"
WINDOWS = os.name == "nt"
CLUB = "https://www.skool.com/ccia"
AUDIOS = (".mp3", ".wav", ".m4a", ".ogg", ".flac", ".aac")

IDEAS_DIR = RAIZ / "src" / "ideas"


def ideas():
    """{n: {titulo, subir, tags, musica}} leído de src/ideas/N.ts (lo escribe Claude)."""
    out = {}
    for f in sorted(IDEAS_DIR.glob("[0-9]*.ts"), key=lambda p: int(p.stem)):
        t = f.read_text(encoding="utf-8")
        def campo(k, defecto=""):
            m = re.search(k + r'\s*:\s*"([^"]*)"', t)
            return m.group(1) if m else defecto
        out[int(f.stem)] = {"titulo": campo("titulo", f.stem), "subir": campo("subir", campo("titulo")), "tags": campo("tags", "#animales #mascotas #shorts"), "musica": campo("musica", "alegre") + ".mp3"}
    return out


IDEAS = ideas()


def fallo(msg):
    print("\n✗ " + msg)
    sys.exit(1)


def ffmpeg():
    exe = shutil.which("ffmpeg")
    if exe:
        return exe
    try:
        import imageio_ffmpeg

        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        fallo("No encuentro ffmpeg. Pide a Claude: «instala la plantilla otra vez».")


def node_bin():
    """Node portátil de la carpeta (lo instala Claude) o el del sistema."""
    local = RAIZ / "node" / ("npx.cmd" if WINDOWS else "bin/npx")
    if local.exists():
        return str(local)
    exe = shutil.which("npx.cmd" if WINDOWS else "npx") or shutil.which("npx")
    if not exe:
        fallo("No encuentro Node. Pide a Claude: «instala la plantilla».")
    return exe


def entorno():
    env = dict(os.environ)
    nodo = RAIZ / "node" / ("" if WINDOWS else "bin")
    if nodo.exists():
        env["PATH"] = str(nodo) + os.pathsep + env.get("PATH", "")
    return env


def duracion(audio):
    import av

    with av.open(str(audio)) as c:
        return float(c.duration / 1_000_000) if c.duration else 0.0


def normal(s):
    s = unicodedata.normalize("NFD", s.lower())
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    return re.sub(r"[^a-z0-9ñ]", "", s)


def numero(args):
    try:
        n = int(args[0])
    except (IndexError, ValueError):
        fallo("Dime el número de la idea. Ejemplo:  animales montar 1")
    if n not in IDEAS:
        fallo(f"La idea {n} no existe todavía. Para una idea propia:  animales nueva \"Título\"")
    return n


def guion(n):
    f = next(GUIONES.glob(f"{n} - *.txt"), None)
    if not f:
        fallo(f"No encuentro el guion de la idea {n} en la carpeta «Guiones».")
    return f.read_text(encoding="utf-8").strip()


# ---------------------------------------------------------------- órdenes
def cmd_comprobar(_):
    bien = True

    def linea(ok, texto):
        nonlocal bien
        bien = bien and ok
        print(("  ✓ " if ok else "  ✗ ") + texto)

    print("Shorts 3D de Animales — comprobación")
    linea((RAIZ / "node").exists() or shutil.which("node") is not None, "Node (motor de vídeo)")
    linea((RAIZ / "node_modules" / "remotion").exists(), "Remotion instalado (node_modules)")
    for mod, nombre in (("faster_whisper", "faster-whisper (escucha la voz)"), ("av", "PyAV (lee el audio)"), ("imageio_ffmpeg", "ffmpeg")):
        try:
            __import__(mod)
            linea(True, nombre)
        except Exception:
            linea(False, nombre)
    for n, d in IDEAS.items():
        tiene = (VOCES / str(n) / "voz.tiempos.json").exists()
        print(f"  · Idea {n} «{d['titulo']}»: " + ("voz preparada" if tiene else "sin voz todavía"))
    print("\nTodo listo." if bien else "\nFalta algo: pide a Claude «instala la plantilla».")
    sys.exit(0 if bien else 1)


def cmd_ideas(_):
    for n, d in IDEAS.items():
        print(f"\n{n}. {d['titulo']}\n   {guion(n)}")


def cmd_voz(args):
    n = numero(args)
    audios = sorted([p for p in TU_VOZ.iterdir() if p.suffix.lower() in AUDIOS], key=lambda p: p.stat().st_mtime, reverse=True) if TU_VOZ.exists() else []
    if not audios:
        fallo("No hay ningún audio en la carpeta «Pon aquí tu voz». Haz la voz en ElevenLabs con el guion y déjala ahí (mp3).")
    original = audios[0]
    print(f"Uso la voz «{original.name}» para la idea {n}.")
    destino = VOCES / str(n)
    destino.mkdir(parents=True, exist_ok=True)
    voz = destino / "voz.mp3"
    # la voz a −20 LUFS (la música y los efectos están medidos para eso)
    subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(original), "-af", "loudnorm=I=-20:TP=-2:LRA=11", "-ar", "44100", "-ac", "1", "-b:a", "192k", str(voz)], check=True)
    texto = guion(n)
    palabras_guion = texto.split()
    print("Escuchando la voz palabra a palabra (la primera vez descarga el modelo, ~500 MB)…", flush=True)
    from faster_whisper import WhisperModel

    modelo = WhisperModel(os.environ.get("ANIMALES_WHISPER", "small"), device="cpu", compute_type="int8")
    segs, _ = modelo.transcribe(str(voz), language="es", word_timestamps=True, vad_filter=False, condition_on_previous_text=False, initial_prompt=texto)
    oidas = [(w.word.strip(), float(w.start), float(w.end)) for s in segs for w in (s.words or []) if w.word.strip()]
    if not oidas:
        fallo("No se oye ninguna palabra en ese audio. Vuelve a generar la voz en ElevenLabs.")
    # cada palabra DEL GUION con el tiempo en que se ha oído; las que no se oyen, repartidas en su hueco
    a = [normal(w) for w in palabras_guion]
    b = [normal(w) for w, _, _ in oidas]
    tiempos = [None] * len(a)
    for blq in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
        for k in range(blq.size):
            tiempos[blq.a + k] = (oidas[blq.b + k][1], oidas[blq.b + k][2])
    total = duracion(voz)
    claras = sum(1 for t in tiempos if t is not None)
    i = 0
    while i < len(a):
        if tiempos[i] is None:
            j = i
            while j < len(a) and tiempos[j] is None:
                j += 1
            t0 = tiempos[i - 1][1] if i > 0 else 0.0
            t1 = tiempos[j][0] if j < len(a) else total
            paso = max(t1 - t0, 0.05) / (j - i)
            for k in range(i, j):
                tiempos[k] = (t0 + paso * (k - i), t0 + paso * (k - i + 1))
            i = j
        else:
            i += 1
    palabras = [{"p": w, "ini": round(t[0], 2), "fin": round(t[1], 2)} for w, t in zip(palabras_guion, tiempos)]
    (destino / "voz.tiempos.json").write_text(json.dumps({"duracion": round(total, 2), "palabras": palabras}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"✓ Voz preparada: {len(palabras)} palabras en {total:.1f} s ({claras} oídas con claridad).")
    if claras < 0.7 * len(a):
        print("  ⚠ Parece que la voz no dice el guion tal cual. El short puede quedar descuadrado: vuelve a generar la voz pegando el guion exacto.")
    if total > 95:
        print("  ⚠ La voz dura más de 95 s: comprueba que solo has puesto el guion de esta idea.")
    print(f"  Siguiente:  animales fotos {n}  (revisar)  y  animales montar {n}")


def cmd_montar(args):
    n = numero(args)
    tiempos = VOCES / str(n) / "voz.tiempos.json"
    if not tiempos.exists():
        fallo(f"Antes hay que preparar la voz:  animales voz {n}")
    dur = json.loads(tiempos.read_text(encoding="utf-8"))["duracion"]
    d = IDEAS[n]
    SALIDA.mkdir(exist_ok=True)
    bruto = SALIDA / f"short-{n}.mp4"
    registro = SALIDA / f"short-{n}.log"
    estimado = int(dur * (20 if WINDOWS else 1.5))
    print(f"Haciendo el short {n} «{d['titulo']}» (suele tardar unos {max(1, estimado // 60)} minutos)…", flush=True)
    inicio = time.time()
    with open(registro, "w", encoding="utf-8") as reg:
        r = subprocess.run(
            [node_bin(), "remotion", "render", "src/index.ts", f"short-{n}", str(bruto), "--props", json.dumps({"n": n, "sinVoz": True}), "--concurrency=50%", "--crf=20", "--timeout=180000", "--log=error"],
            cwd=RAIZ, stdout=reg, stderr=subprocess.STDOUT, env=entorno(),
        )
    if r.returncode != 0 or not bruto.exists():
        fallo(f"El motor no ha podido hacer el vídeo. Mira salida/short-{n}.log\n" + registro.read_text(encoding="utf-8")[-1500:])
    # la voz entra con ffmpeg desde el segundo 0 y todo a volumen de YouTube (−14 LUFS)
    LISTOS.mkdir(exist_ok=True)
    final = LISTOS / f"{n} - {d['titulo']}.mp4"
    filtro = "[1:a]aresample=48000,aformat=channel_layouts=stereo[voz];[0:a][voz]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[a]"
    subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(bruto), "-i", str(VOCES / str(n) / "voz.mp3"), "-filter_complex", filtro, "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", str(final)], check=True)
    creditos = {}
    for linea in (RAIZ / "public" / "comun" / "musica" / "CREDITOS.tsv").read_text(encoding="utf-8").splitlines()[1:]:
        if "\t" in linea:
            k, v = linea.split("\t", 1)
            creditos[k] = v
    final.with_suffix(".txt").write_text(f"{d['titulo']}\n\n{d['subir']}\n\n{d['tags']}\n\nMúsica: {creditos.get(d['musica'], '')}\n", encoding="utf-8")
    print(f"✓ Short listo en {time.time() - inicio:.0f} s: «{LISTOS.name}/{final.name}» (con su título y descripción en el .txt)")


def cmd_fotos(args):
    """12 fotos repartidas por el short en una hoja (salida/fotos-N.jpg) para que Claude lo revise sin montarlo entero."""
    n = numero(args)
    tiempos = VOCES / str(n) / "voz.tiempos.json"
    if not tiempos.exists():
        fallo(f"Antes hay que preparar la voz:  animales voz {n}")
    dur = json.loads(tiempos.read_text(encoding="utf-8"))["duracion"]
    carpeta = SALIDA / f"fotos-{n}"
    shutil.rmtree(carpeta, ignore_errors=True)
    carpeta.mkdir(parents=True)
    total = int((dur + 0.9) * 30)
    # las fotos caen donde pasa algo (cada objeto, rótulo y dato, medio segundo después) y el resto se reparte
    datos = json.loads(tiempos.read_text(encoding="utf-8"))["palabras"]
    limpias = [normal(w["p"]) for w in datos]

    def segundo(texto, vez):
        bus = [normal(x) for x in texto.split() if normal(x)]
        k = 0
        for i in range(len(limpias) - len(bus) + 1):
            if limpias[i:i + len(bus)] == bus:
                k += 1
                if k == vez:
                    return datos[i]["ini"]
        return None

    clave = []
    codigo = (IDEAS_DIR / f"{n}.ts").read_text(encoding="utf-8")
    for linea in codigo.splitlines():
        if not re.search(r"\b(pon|nombre|marca)\s*:", linea):
            continue
        m = re.search(r'en:\s*(?:"([^"]+)"|\[\s*"([^"]+)"\s*,\s*(\d+)\s*\])', linea)
        if m:
            t = segundo(m.group(1) or m.group(2), int(m.group(3) or 1))
            if t is not None:
                clave.append(int((t + 0.6) * 30))
    clave = sorted(set(min(total - 1, c) for c in clave))
    if len(clave) > 12:
        clave = [clave[round(k * (len(clave) - 1) / 11)] for k in range(12)]
    resto = [int(total * (k + 0.5) / (12 - len(clave))) for k in range(12 - len(clave))] if len(clave) < 12 else []
    cuadros = sorted(clave + resto)
    print(f"Sacando 12 fotos del short {n}…", flush=True)
    for k, fr in enumerate(cuadros):
        r = subprocess.run([node_bin(), "remotion", "still", "src/index.ts", f"short-{n}", str(carpeta / f"{k:02d}.png"), f"--frame={fr}", "--scale=0.3", "--props", json.dumps({"n": n, "sinVoz": True}), "--log=error", "--timeout=180000"], cwd=RAIZ, env=entorno(), capture_output=True, text=True)
        if r.returncode != 0:
            fallo("No he podido sacar la foto: " + (r.stderr or r.stdout)[-1200:])
    hoja = SALIDA / f"fotos-{n}.jpg"
    subprocess.run([ffmpeg(), "-v", "error", "-y", "-pattern_type", "sequence", "-i", str(carpeta / "%02d.png"), "-vf", "tile=6x2", "-frames:v", "1", str(hoja)], check=True)
    print(f"✓ Hoja de fotos: salida/{hoja.name} (segundos: {', '.join(f'{c / 30:.0f}' for c in cuadros)})")


def cmd_objetos(_):
    """Lo que se puede usar en una idea (lo lee del código para que siempre esté al día)."""
    ani = re.search(r"TipoAnimal\s*=\s*([^;]+);", (RAIZ / "src/motor/tipos.ts").read_text(encoding="utf-8")).group(1)
    bloque = (RAIZ / "src/motor/objetos.ts").read_text(encoding="utf-8").split("export const CREAR")[1].split("\n};")[0]
    obj = re.findall(r'^\s*"?([a-z][a-z0-9-]*)"?\s*[:,]', bloque, re.M)
    print("ANIMALES: " + ani.replace('"', "").replace(" |", ","))
    print("RECINTOS: caja (cartón), jaula, acuario (con agua), gallinero (en el jardín), ninguno (suelo con alfombra)")
    print("LUGAR: casa (habitación) o jardin")
    print("OBJETOS: " + ", ".join(obj))
    print("FORMAS de los animales: sueltos, rincon, monton, punto, aro, paredes, fila")
    print("PROBLEMAS (iconos): frio, calor, agua, alerta, sueno, olor, resbala, hambre, miedo, ruido, dolor, sucio, corazon")
    print("ACCIONES: comer, dormir, temblar, beber, mojado, resbalar, contento, nada")


def cmd_nueva(args):
    """Crea la idea propia siguiente (6, 7…): Guiones/N - Título.txt (vacío para que Claude escriba el guion) y src/ideas/N.ts."""
    titulo = " ".join(args).strip().strip('"«»')
    if not titulo:
        fallo('Dime el título. Ejemplo:  animales nueva "Nunca pongas la arena del gato junto a su comida"')
    n = max([5] + list(IDEAS)) + 1
    corto = re.sub(r"[^\w áéíóúñü-]", "", titulo)[:60].strip()
    (GUIONES / f"{n} - {corto}.txt").write_text("", encoding="utf-8")
    plantilla = (IDEAS_DIR / "_plantilla.ts").read_text(encoding="utf-8").replace("TITULO", titulo.replace('"', "'")).replace("NUMERO", str(n))
    (IDEAS_DIR / f"{n}.ts").write_text(plantilla, encoding="utf-8")
    lista = IDEAS_DIR / "lista.ts"
    t = lista.read_text(encoding="utf-8")
    t = t.replace("// IMPORTS PROPIOS", f"import {{ IDEA as IDEA_{n} }} from \"./{n}\";\n// IMPORTS PROPIOS")
    t = t.replace("  // IDEAS PROPIAS (las añade la herramienta debajo de esta línea)", f"  // IDEAS PROPIAS (las añade la herramienta debajo de esta línea)\n  {{ n: {n}, idea: IDEA_{n} }},")
    lista.write_text(t, encoding="utf-8")
    print(f"✓ Idea {n} creada: escribe el guion en «Guiones/{n} - {corto}.txt» y los momentos en src/ideas/{n}.ts (mira GUIA-IDEAS-PROPIAS.md).")


def cmd_tsc(_):
    """Comprueba el código (TypeScript) con el Node de la plantilla, aunque no esté en el PATH."""
    r = subprocess.run([node_bin(), "tsc", "--noEmit", "-p", "."], cwd=RAIZ, env=entorno())
    print("✓ El código está bien." if r.returncode == 0 else "✗ Hay errores en el código (arriba).")
    sys.exit(r.returncode)


ORDENES = {"comprobar": cmd_comprobar, "ideas": cmd_ideas, "objetos": cmd_objetos, "nueva": cmd_nueva, "voz": cmd_voz, "fotos": cmd_fotos, "montar": cmd_montar, "tsc": cmd_tsc}

if __name__ == "__main__":
    if len(sys.argv) < 2 or sys.argv[1] not in ORDENES:
        print(__doc__)
        sys.exit(1)
    ORDENES[sys.argv[1]](sys.argv[2:])
