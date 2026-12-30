// La franja de lectura del mapa, la hoja acoplada, el piso de las paradas y el mapa dibujado. El mundo 3D sigue en index.html
import { cabeza } from "./paneles.js";
import { CON_DEDOS } from "./dedos.js";
export { crearDedos, CON_DEDOS } from "./dedos.js";
const $ = id => document.getElementById(id), nodo = (e, texto, clase) => { const n = document.createElement(e); if (texto) n.textContent = texto; if (clase) n.className = clase; return n; };

// Al cerrar un panel la página se reacomoda, y el "click" que llega después del toque caería en lo que quedó debajo: se descarta
const ECO_MS = 450;
export function sinEco() { const t = performance.now(), f = e => { if (performance.now() - t < ECO_MS) { e.preventDefault(); e.stopPropagation(); } removeEventListener("click", f, true); }; addEventListener("click", f, true); setTimeout(() => removeEventListener("click", f, true), ECO_MS); }

/* La franja de abajo. mostrar({ clave, titulo, parrafos, mira, acciones: [{ texto, fuerte, hacer }], volver, cerrar }) */
export function crearFranja({ escena, alMedir }) {
  const f = nodo("div", "", "franja"); f.hidden = true; f.setAttribute("aria-live", "polite"); escena.append(f); let clave = "", alCerrar = null;
  // cuánto espacio le quita a la escena: se vuelve a medir si el texto crece
  const medir = () => {
    const ancho = innerWidth >= 760, abajo = [...escena.querySelectorAll(".franja,.ajustes,.lento")].filter(e => !e.hidden), lado = ancho && abajo.some(e => !e.classList.contains("franja"));
    const pie = abajo.filter(e => !ancho || e.classList.contains("franja")).reduce((m, e) => Math.max(m, e.offsetHeight), 0);
    escena.classList.toggle("con-lado", lado); escena.classList.toggle("con-pie", pie > 0); escena.classList.toggle("con-ajustes", abajo.some(e => !e.classList.contains("franja"))); if (escena.style.getPropertyValue("--pie") !== pie + "px") escena.style.setProperty("--pie", pie + "px"); alMedir();
  };
  const ojo = new ResizeObserver(medir); ojo.observe(f);
  new MutationObserver(l => { for (const m of l) for (const n of m.addedNodes) if (n.nodeType === 1 && (n.matches(".ajustes,.lento"))) ojo.observe(n); medir(); }).observe(escena, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
  // en una pantalla bajita la franja puede quedar por debajo del borde: la página se corre hasta ella
  const asomar = () => { if (f.getBoundingClientRect().bottom > innerHeight + 2) escena.scrollIntoView({ block: "end" }); };
  const cerrar = () => { if (f.hidden) return; f.hidden = true; clave = ""; const c = alCerrar; alCerrar = null; if (c) c(); medir(); };
  addEventListener("keydown", e => { if (e.key === "Escape" && !document.body.classList.contains("con-hoja")) cerrar(); });
  return {
    mostrar(o) {
      if (o.clave === clave && !f.hidden) return; clave = o.clave; alCerrar = o.cerrar || null; f.classList.toggle("suave", !!o.suave);
      const partes = [cabeza(o.titulo, { volver: () => { const v = o.volver; alCerrar = v ? null : alCerrar; cerrar(); if (v) v(); }, cerrar })];
      for (const t of o.parrafos || []) partes.push(nodo("p", t)); 
      if (o.acciones && o.acciones.length) { const fila = nodo("div", "", "fila"); o.acciones.forEach(a => { const b = nodo("button", a.texto, a.fuerte ? "fuerte" : ""); b.type = "button"; b.onclick = a.hacer; fila.append(b); }); partes.push(fila); }
      if (o.mira) partes.push(nodo("p", o.mira, "mira"));   // va después del botón: en un celular bajito el botón se ve sin deslizar
      f.replaceChildren(...partes); f.hidden = false; f.scrollTop = 0; medir(); if (!o.suave) asomar();
    },
    ocultar() { alCerrar = null; cerrar(); }, medir, get clave() { return f.hidden ? "" : clave; }, raiz: f
  };
}

/* El pasaporte y la vitrina quedan al lado de la ronda, no encima */
export function acoplarHoja({ lienzo, alMedir }) {
  const h = $("hoja"), caja = h.querySelector(".hoja-caja"); let c = null;
  new MutationObserver(() => {
    const abierta = !h.hidden; document.body.classList.toggle("con-hoja", abierta);
    if (abierta) { if (c) c.remove(); c = cabeza(($("hojaT") || {}).textContent || "La ronda", { volver: window.HOJA.cerrar, cerrar: window.HOJA.cerrar }); caja.prepend(c); caja.scrollTop = 0; h.setAttribute("aria-modal", "false"); }
    alMedir();
  }).observe(h, { attributes: true, attributeFilter: ["hidden"] });
  let inicio = null; lienzo.addEventListener("pointerdown", e => { inicio = h.hidden ? null : [e.clientX, e.clientY]; });
  lienzo.addEventListener("pointerup", e => { if (inicio && Math.hypot(e.clientX - inicio[0], e.clientY - inicio[1]) < 8) { sinEco(); window.HOJA.cerrar(); } inicio = null; });
}

/* Palanca que nace donde cae el pulgar, con zona muerta y respuesta gradual. mover(x, y) recibe valores de -1 a 1 */
const ZONA_MUERTA = 0.12, CURVA = 1.35;
export function crearPalanca({ escena, lienzo, palanca, activa, mover }) {
  const perilla = palanca.firstElementChild; let id = null;
  const llevar = e => { const r = palanca.getBoundingClientRect(), R = r.width / 2 - 8; let x = (e.clientX - r.left - r.width / 2) / R, y = (e.clientY - r.top - r.height / 2) / R; const L = Math.hypot(x, y); if (L > 1) { x /= L; y /= L; } perilla.style.transform = `translate(${x * R * 0.72}px, ${y * R * 0.72}px)`; const l = Math.min(1, L), k = l < ZONA_MUERTA ? 0 : ((l - ZONA_MUERTA) / (1 - ZONA_MUERTA)) ** CURVA / l; mover(x * k, y * k); };
  const soltar = () => { id = null; mover(0, 0); perilla.style.transform = ""; palanca.classList.remove("activa"); Object.assign(palanca.style, { left: "", top: "", bottom: "" }); };
  // la palanca nace bajo el pulgar si cae abajo a la izquierda; devuelve false si el toque no es para ella
  const empezar = (clientX, clientY, enPalanca) => {
    const r = escena.getBoundingClientRect(), x = clientX - r.left, y = clientY - r.top, R = palanca.offsetWidth / 2;
    if (!enPalanca) { if (x > r.width * 0.45 || y < r.height * 0.55) return false; Object.assign(palanca.style, { left: Math.max(4, x - R) + "px", top: Math.min(r.height - 2 * R - 4, y - R) + "px", bottom: "auto" }); }
    palanca.classList.add("activa"); llevar({ clientX, clientY }); return true;
  };
  const deDedo = e => CON_DEDOS && e.pointerType === "touch";   // los dedos los lleva dedos.js
  palanca.addEventListener("pointerdown", e => { if (deDedo(e)) return; id = e.pointerId; palanca.setPointerCapture(id); empezar(e.clientX, e.clientY, true); e.preventDefault(); });
  palanca.addEventListener("pointermove", e => { if (e.pointerId === id) llevar(e); });
  // en la captura: así el mismo trazo del lápiz no hace girar la vista
  lienzo.addEventListener("pointerdown", e => { if (!activa() || e.pointerType === "mouse" || deDedo(e) || id !== null || !empezar(e.clientX, e.clientY, false)) return; e.stopImmediatePropagation(); id = e.pointerId; lienzo.setPointerCapture(id); }, { capture: true });
  lienzo.addEventListener("pointermove", e => { if (e.pointerId === id) { e.stopImmediatePropagation(); llevar(e); } }, { capture: true });
  for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) { palanca.addEventListener(n, e => { if (e.pointerId === id) soltar(); }); lienzo.addEventListener(n, e => { if (e.pointerId === id) { e.stopImmediatePropagation(); soltar(); } }, { capture: true }); }
  return { soltar, mando: { empieza: (x, y, zona) => empezar(x, y, zona === palanca), mueve: (clientX, clientY) => llevar({ clientX, clientY }), suelta: soltar } };
}

/* ---------- el mapa dibujado: la ronda en papel, con las mismas paradas ---------- */
export function dibujarMapa(G, { entrarExpo }) {
  const W = 760, H = 330, N = G.paradas.length, rio = x => 118 + 34 * Math.sin(x / 105) + 14 * Math.sin(x / 47 + 1.3), linea = (dy, paso = 20) => { let d = ""; for (let x = -20; x <= W + 20; x += paso) d += `${d ? "L" : "M"}${x} ${(rio(x) + dy).toFixed(1)}`; return d; };
  const punto = i => { const x = 58 + i * (W - 116) / (N - 1); return [x, rio(x) + 62]; }, hojas = []; let s = 7; const az = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 46; i++) { const x = az() * W, arriba = i % 3 !== 0, y = arriba ? 14 + az() * Math.max(6, rio(x) - 60) : rio(x) + 150 + az() * 60; if (y > 262) continue; const r = 8 + az() * 8; hojas.push(`<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(0)}" fill="${["#4F7A3A", "#6E9644", "#C99BE0", "#E8C547", "#5F8A3C"][i % 5]}"/><rect x="${(x - 1.5).toFixed(0)}" y="${(y + r - 2).toFixed(0)}" width="3" height="8" fill="#7C6A56"/>`); }
  const casas = Array.from({ length: 15 }, (_, i) => { const x = 8 + i * 51, y = 280 + (i % 3) * 5; return `<rect x="${x}" y="${y}" width="34" height="24" fill="${i % 2 ? "#F6EFDF" : "#E8DCC0"}"/><path d="M${x - 4} ${y}L${x + 17} ${y - 14}L${x + 38} ${y}Z" fill="#B5532A"/>`; }).join("");
  const marcas = G.paradas.map((p, i) => { const [x, y] = punto(i); return `<circle cx="${x}" cy="${y}" r="21" fill="#10284D" stroke="${p.expo ? "#F4B26A" : G.color}" stroke-width="5"/><text x="${x}" y="${y + 7}" text-anchor="middle" font-family="Segoe UI, Arial" font-weight="800" font-size="20" fill="${p.expo ? "#F4B26A" : G.color}">${p.expo ? "★" : p.n}</text>`; }).join("");
  const caja = document.createElement("div");
  caja.innerHTML = `<svg class="dibujo-mapa" viewBox="0 0 ${W} ${H}" role="img" aria-label="Dibujo de la ronda del Sinú con las paradas de ${G.num}"><rect width="${W}" height="${H}" fill="#9BBE6C"/><path d="${linea(0)}" fill="none" stroke="#CDB88C" stroke-width="92"/><path d="${linea(0)}" fill="none" stroke="#5E9AA0" stroke-width="76"/><path d="${linea(-8)}" fill="none" stroke="#ffffff66" stroke-width="3" stroke-dasharray="26 34"/><path d="${linea(9)}" fill="none" stroke="#ffffff55" stroke-width="3" stroke-dasharray="18 40"/><path d="${linea(96)}" fill="none" stroke="#B5613F" stroke-width="15"/><path d="${linea(96)}" fill="none" stroke="#EADFC6" stroke-width="2" stroke-dasharray="9 7"/>${hojas.join("")}<g stroke="#EDB51C" fill="none"><path d="M22 ${rio(22) - 62}V${rio(22) + 66}" stroke-width="13"/><path d="M14 ${rio(22) - 60}Q22 ${rio(22)} 14 ${rio(22) + 60}M30 ${rio(22) - 60}Q22 ${rio(22)} 30 ${rio(22) + 60}" stroke="#A87A08" stroke-width="2"/></g>${[240, 420, 600].map((x, i) => `<path d="M${x} ${rio(x) - 52}V${rio(x) + 48}" stroke="#4A4E52" stroke-width="1.5"/><rect x="${x - 13}" y="${rio(x) - 16 + i * 9}" width="26" height="14" rx="3" fill="${["#C9302C", "#1F6B8A", "#D9701A"][i]}"/>`).join("")}<rect y="252" width="${W}" height="14" fill="#5B6270"/><path d="M0 259H${W}" stroke="#F2C230" stroke-width="2" stroke-dasharray="16 12"/>${casas}${marcas}</svg>`;
  const lista = document.createElement("ul"); lista.className = "dibujo-paradas";
  G.paradas.forEach(p => { const li = nodo("li"), a = nodo(p.expo ? "button" : "a"); if (p.expo) { a.type = "button"; a.onclick = entrarExpo; } else a.href = p.url; const im = new Image(); im.src = p.img; im.alt = ""; if (p.img) a.append(im); else a.style.paddingTop = "10px"; a.append(nodo("span", (p.expo ? "" : p.n + ". ") + p.tit), nodo("small", p.lugar)); li.append(a); lista.append(li); });
  caja.append(lista); return caja;
}
