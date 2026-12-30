// Que se oiga en cualquier celular. Hay dos caminos y se usan los dos:
//   - el reproductor (<audio>), que suena como la música del teléfono, aun con el iPhone en silencio;
//   - el sintetizador (WebAudio), para lo que lleva un tiempo exacto.
const ESPERA_MS = 1200, MUESTRAS = 44100;
let ac = null, mudo = null;
// un audio en silencio que se repite: con él sonando, el iPhone trata a la página como reproductor y deja oír el sintetizador
function wav(datos, hz) {
  const n = datos.length, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), txt = (p, s) => { for (let i = 0; i < s.length; i++) v.setUint8(p + i, s.charCodeAt(i)); };
  txt(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); txt(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, hz, true); v.setUint32(28, hz * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); txt(36, "data"); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, datos[i])) * 32767, true);
  return new Blob([b], { type: "audio/wav" });
}
const DE_APPLE = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
function soltarSilencio() {
  if (!DE_APPLE || mudo) return; mudo = new Audio(URL.createObjectURL(wav(new Float32Array(12000), MUESTRAS))); mudo.loop = true; mudo.setAttribute("playsinline", "");
  mudo.play().catch(error => { console.warn("LIVIMA: el sonido sigue el modo silencio del equipo", error); mudo = null; });
}
// En el iPhone, el modo silencio también calla las páginas. Se puede pedir que suenen como la música, pero solo la página principal:
// dentro de un marco (la vista previa de Claude, por ejemplo) el iPhone no lo permite y hay que quitar el modo silencio
function sonarComoMusica() { const s = navigator.audioSession; if (!s) return false; try { s.type = "playback"; } catch (error) { console.warn("LIVIMA: el sonido sigue el modo silencio del equipo", error); } return s.type === "playback"; }
export function avisoSilencio() { return DE_APPLE && !(sonarComoMusica() && window.top === window) ? " Si tu iPhone está en modo silencio, quítalo: aquí el silencio también calla los sonidos." : ""; }
if (DE_APPLE) sonarComoMusica();
export function contexto() {
  if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); sonarComoMusica(); }
  if (ac.state !== "running") ac.resume().catch(() => {}); return ac;
}
// se llama dentro del toque; responde si el sintetizador arrancó
export async function despertar() {
  soltarSilencio(); const c = contexto(); if (c.state === "running") return true;
  await Promise.race([c.resume().catch(() => {}), new Promise(r => setTimeout(r, ESPERA_MS))]); return c.state === "running";
}
for (const e of ["pointerup", "touchend", "keydown"]) addEventListener(e, () => { if (!ac) return; soltarSilencio(); if (ac.state !== "running") ac.resume().catch(() => {}); }, { passive: true });   // el iPhone solo cuenta como toque el final del dedo
document.addEventListener("visibilitychange", () => { if (mudo) document.hidden ? mudo.pause() : mudo.play().catch(() => {}); });

// de unos bytes de mp3 o wav, un sonido listo para el mismo toque. Primero lo intenta el reproductor;
// si falla o se queda clavado en cero (pasa en algunos iPhone), lo toma el sintetizador
const PACIENCIA_MS = 450;
export function reproductor(blob) {
  const a = new Audio(); a.preload = "auto"; a.setAttribute("playsinline", ""); a.src = URL.createObjectURL(blob); a.load();
  let respaldo = false, vetado = false, bufer = null, fuente = null, desde = 0, turno = 0;
  const decodificar = async () => { if (!bufer) { const bytes = await blob.arrayBuffer(), c = contexto(); bufer = await new Promise((si, no) => { const r = c.decodeAudioData(bytes, si, no); if (r) r.catch(no); }); } return bufer; };
  const callarFuente = () => { if (fuente) { fuente.onended = null; try { fuente.stop(); } catch (error) { console.warn("LIVIMA: el sonido ya había terminado", error); } fuente = null; } };
  const s = {
    onended: null,
    get paused() { return respaldo ? !fuente : a.paused; },
    get camino() { return respaldo ? "sintetizador" : "reproductor"; },
    get currentTime() { return fuente ? ac.currentTime - desde : a.currentTime; },
    set currentTime(t) { if (!respaldo) a.currentTime = t; },
    pause() { turno++; callarFuente(); a.pause(); },
    async play() {
      const este = ++turno; callarFuente(); contexto();   // se despierta aquí, dentro del toque, por si hace falta el respaldo
      if (vetado) { respaldo = vetado = false; }   // no lo dejó ese toque; el siguiente puede que sí
      if (!respaldo) {
        const suena = a.play().then(() => true, error => { vetado = error.name === "NotAllowedError"; if (error.name !== "AbortError") console.warn("LIVIMA: el reproductor no pudo, sigue el sintetizador:", error.name); return false; });
        const inicio = await Promise.race([suena, new Promise(r => setTimeout(() => r(null), PACIENCIA_MS))]); if (este !== turno) return;
        if (inicio) { await new Promise(r => setTimeout(r, PACIENCIA_MS)); if (este !== turno) return; if (a.currentTime > 0 || a.ended) return; }
        respaldo = true; a.pause();
      }
      const b = await decodificar(); if (este !== turno) return; if (ac.state !== "running" && !await despertar()) throw new Error("El sintetizador sigue dormido"); if (este !== turno) return;
      fuente = ac.createBufferSource(); fuente.buffer = b; fuente.connect(ac.destination); fuente.onended = () => { fuente = null; if (s.onended) s.onended(); }; desde = ac.currentTime; fuente.start();
    }
  };
  a.addEventListener("ended", () => { if (!respaldo && s.onended) s.onended(); });
  return s;
}
// dibuja un sonido con el sintetizador, sin tocarlo, lo lleva a buen volumen y lo entrega como reproductor
export async function grabar(segundos, dibujar) {
  const of = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, Math.ceil(segundos * MUESTRAS), MUESTRAS); await dibujar(of);
  const datos = (await of.startRendering()).getChannelData(0); let pico = 0; for (const v of datos) pico = Math.max(pico, Math.abs(v));
  if (pico > 0) for (let i = 0; i < datos.length; i++) datos[i] *= 0.92 / pico;
  return reproductor(wav(datos, MUESTRAS));
}
