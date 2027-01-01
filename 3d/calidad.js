// Calidad automática: alta, media o baja según el equipo, y la versión dibujada cuando el 3D no alcanza.
// Se elige un punto de partida mirando el equipo y después manda lo que se mide: cuadros por segundo.
import { dedosEnPantalla } from "./dedos.js";
export const NIVELES = ["baja", "media", "alta"];
const CLAVE = "livima_calidad";
const LENTO = 26, HOLGADO = 50, VENTANA_S = 2;   // cuadros por segundo; cada cuánto se decide
const RENDIRSE = 11, VENTANAS_PARA_RENDIRSE = 3; // por debajo de esto, ya en lo más bajo, el 3D deja de servir para trabajar
const PAUSA_LARGA_S = 3;                         // un salto mayor es cambio de pestaña, no lentitud
const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE) || "{}"); } catch (error) { return {}; } };
const guardar = v => { try { localStorage.setItem(CLAVE, JSON.stringify(v)); } catch (error) { console.warn("LIVIMA: la calidad elegida no se pudo recordar", error); } };

export function nivelDelEquipo(renderer) {
  const gl = renderer.getContext(), info = gl.getExtension("WEBGL_debug_renderer_info"), nombre = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
  // sin tarjeta gráfica, o sin texturas de rango amplio para el brillo, no hay cómo pasar de baja
  if (/swiftshader|llvmpipe|software|basic render/i.test(nombre) || !gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) return "baja";
  const memoria = navigator.deviceMemory || 4, nucleos = navigator.hardwareConcurrency || 4, dedo = matchMedia("(pointer: coarse)").matches;
  if (dedo) return memoria >= 4 && nucleos >= 6 ? "media" : "baja";
  return memoria >= 8 && nucleos >= 6 ? "alta" : memoria >= 4 ? "media" : "baja";
}

const nitideces = nivel => { const d = devicePixelRatio || 1; return { alta: [2, 1.5, 1.1], media: [1.5, 1.2, 1], baja: [1.3, 1, 0.75] }[nivel].map(v => Math.min(v, Math.max(d, 1))); };

// aplicar(nivel, nitidez): cambia la imagen en vivo. alRendirse(): el equipo no puede con el 3D
export function crearCalidad(renderer, { aplicar, alRendirse = () => {} }) {
  const enlace = new URLSearchParams(location.search).get("calidad"), recuerdo = leer(), avisados = new Set();
  let pedida = NIVELES.includes(enlace) ? enlace : enlace ? "fija" : recuerdo.pedida || "auto";
  let nivel, escalon, cuadros = 0, tiempo = 0, espera = 3, bajo = false, sobra = 0, falta = 0, vencido = false;
  function poner(n, e, seRecuerda = true) {
    const cambia = n !== nivel; nivel = n; escalon = e; espera = cambia ? 2 : 1; cuadros = tiempo = 0;
    aplicar(nivel, nitideces(nivel)[escalon]);
    if (cambia) avisados.forEach(f => f(nivel, pedida));
    if (seRecuerda && pedida === "auto") guardar({ pedida, medida: nivel });
  }
  // el primer punto de partida: lo que se midió la vez pasada, si lo hay; si no, lo que dice el equipo
  function empezar() {
    bajo = false; sobra = falta = 0; vencido = false;
    if (NIVELES.includes(pedida)) return poner(pedida, 0, false);
    const equipo = nivelDelEquipo(renderer), medida = NIVELES.includes(recuerdo.medida) && pedida === "auto" ? recuerdo.medida : equipo;
    poner(NIVELES[Math.min(NIVELES.indexOf(equipo), NIVELES.indexOf(medida))], 1, false);
  }
  function bajar() {
    bajo = true;
    if (escalon < 2) return poner(nivel, escalon + 1);
    if (dedosEnPantalla()) { bajo = false; return; }   // cambiar de nivel rehace los materiales y congela un momento: se espera a que suelte
    const i = NIVELES.indexOf(nivel); if (i > 0) return poner(NIVELES[i - 1], 1);
  }
  return {
    empezar, alCambiar: f => avisados.add(f),
    get nivel() { return nivel; }, get pedida() { return pedida; }, get nitidez() { return nitideces(nivel)[escalon]; },
    elegir(que) { pedida = que; guardar({ pedida }); delete recuerdo.medida; empezar(); avisados.forEach(f => f(nivel, pedida)); },
    seguirEn3D() { vencido = true; },   // el estudiante prefiere el 3D aunque vaya lento
    cuadro(s) {
      if (pedida !== "auto" || !(s > 0) || s > PAUSA_LARGA_S) return;
      if (document.hidden || !document.hasFocus()) { cuadros = tiempo = 0; return; }   // una ventana de fondo se dibuja despacio a propósito: no es lentitud del equipo
      if (espera > 0) { espera -= Math.min(s, 0.5); return; }   // los primeros segundos se van en cargar y compilar
      cuadros++; tiempo += s; if (tiempo < VENTANA_S) return;
      const fps = cuadros / tiempo; cuadros = tiempo = 0;
      const enElPiso = nivel === "baja" && escalon === 2;
      falta = enElPiso && fps < RENDIRSE ? falta + 1 : 0;
      if (falta >= VENTANAS_PARA_RENDIRSE && !vencido) { vencido = true; alRendirse(fps); return; }
      if (fps < LENTO) { sobra = 0; bajar(); }
      else if (fps > HOLGADO && !bajo && ++sobra >= 2) {   // le sobra: primero más nitidez y después un nivel más, sin pasar de lo que da el equipo
        sobra = 0; const i = NIVELES.indexOf(nivel);
        if (escalon > 0) poner(nivel, escalon - 1); else if (i < NIVELES.indexOf(nivelDelEquipo(renderer)) && !dedosEnPantalla()) poner(NIVELES[i + 1], 1);
      }
    }
  };
}
