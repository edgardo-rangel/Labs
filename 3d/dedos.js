// Dedos: camina y mira con dos dedos a la vez.
// En el celular se escuchan los toques (touchstart, touchmove, touchend) y no los punteros: el iPhone corta los punteros
// cuando sospecha que el gesto es suyo, y entonces la pantalla parecía congelada. Con el toque frenado desde el comienzo, el dedo sigue mandando.
// El ratón y el lápiz siguen con los eventos de puntero.
export const CON_DEDOS = typeof TouchEvent !== "undefined" && "ontouchstart" in window;
let puestos = 0;
export const dedosEnPantalla = () => puestos;   // la calidad no hace cambios pesados con un dedo puesto

// activa(): si se está caminando. mando y mirada: { empieza(x, y, destino) → true si lo toma, mueve(x, y, dx, dy), suelta() }
export function crearDedos({ zonas, activa, mando, mirada }) {
  let camina = null, mira = null;
  const papeles = () => [camina, mira].filter(Boolean);
  const soltar = d => { if (d === camina) { camina = null; mando.suelta(); } else if (d === mira) { mira = null; mirada.suelta(); } };
  const todos = () => { papeles().forEach(soltar); };
  // un dedo que ya no está en la pantalla no sigue mandando, aunque nadie haya avisado
  const poner = e => { const vivos = new Set([...e.touches].map(q => q.identifier)); puestos = vivos.size; for (const d of papeles()) if (!vivos.has(d.id)) soltar(d); };
  const frenar = e => { if (activa() && e.cancelable) e.preventDefault(); };
  addEventListener("touchstart", poner, { capture: true, passive: true });
  for (const n of ["touchend", "touchcancel"]) addEventListener(n, poner, { capture: true, passive: true });
  for (const zona of zonas) {
    zona.addEventListener("touchstart", e => {
      frenar(e); if (!activa()) return;
      for (const q of e.changedTouches) {
        const d = { id: q.identifier, x: q.clientX, y: q.clientY };
        if (!camina && mando.empieza(q.clientX, q.clientY, zona)) camina = d;
        else if (!mira && mirada.empieza(q.clientX, q.clientY, zona)) mira = d;
      }
    }, { passive: false });
    zona.addEventListener("touchmove", e => {
      frenar(e); if (!activa()) return todos();
      for (const q of e.changedTouches) for (const d of papeles()) if (d.id === q.identifier) { const dx = q.clientX - d.x, dy = q.clientY - d.y; d.x = q.clientX; d.y = q.clientY; (d === camina ? mando : mirada).mueve(d.x, d.y, dx, dy); }
    }, { passive: false });
  }
  addEventListener("pagehide", todos); document.addEventListener("visibilitychange", () => { if (document.hidden) { puestos = 0; todos(); } });
  return { soltar: todos };
}
