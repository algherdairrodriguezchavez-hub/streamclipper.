// La letra de los rótulos y subtítulos (Montserrat, licencia OFL: uso libre) viaja dentro de la plantilla:
// así se ve igual en Mac y en Windows, sin internet.
import { continueRender, delayRender, staticFile } from "remotion";

export const FUENTE = "'Montserrat', 'Avenir Next', 'Segoe UI', sans-serif";

let pedida = false;
export const cargarFuente = () => {
  if (pedida) return;
  pedida = true;
  const espera = delayRender("Fuente", { timeoutInMilliseconds: 60000 });
  const f = new FontFace("Montserrat", `url(${staticFile("comun/fuentes/Montserrat-Variable.ttf")}) format("truetype")`, { weight: "100 900" });
  f.load()
    .then((x) => (document.fonts as unknown as { add: (f: FontFace) => void }).add(x))
    .catch(() => undefined)
    .finally(() => continueRender(espera));
};
