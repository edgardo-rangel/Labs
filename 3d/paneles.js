// Los paneles de una estación: todos con X y Volver, se cierran al tocar por fuera y nunca tapan la escena.
// El truco para no tapar: con un panel abierto, el lienzo 3D se encoge al espacio que sobra. Si el texto crece, se vuelve a medir.
const $ = id => document.getElementById(id);
const TOQUE_PX = 8;            // más que eso es arrastrar, no tocar
const REENCUADRE_MS = 260;
const AVISO_S = 8;
// pasar a la versión dibujada o volver al 3D: se recuerda mientras dure la visita y se abre la página otra vez
const VISITA = "livima_dibujada";
export function abrirVersion(dibujada) {
  const enlace = new URLSearchParams(location.search).has("ligera");
  try { dibujada ? sessionStorage.setItem(VISITA, "1") : sessionStorage.removeItem(VISITA); if (enlace === dibujada || !enlace) { location.reload(); return; } }
  catch (error) { console.warn("LIVIMA: este navegador no recuerda la versión; se pide en el enlace", error); }
  location.search = dibujada ? "?ligera=1" : "";
}
export const NOMBRES = { auto: "Automática", alta: "Alta", media: "Media", baja: "Baja", dibujada: "Versión dibujada" };

let cierreAviso = 0;
export function avisar(texto, segundos = AVISO_S) { const a = $("aviso"); a.textContent = texto; a.hidden = false; clearTimeout(cierreAviso); cierreAviso = setTimeout(() => { a.hidden = true; }, segundos * 1000); }

export function cabeza(titulo, { volver, cerrar, texto = "‹ Volver" }) {
  const c = document.createElement("div"); c.className = "cabeza"; const v = document.createElement("button"), t = document.createElement("b"), x = document.createElement("button");
  v.type = x.type = "button"; v.textContent = texto; v.onclick = volver; t.textContent = titulo; x.className = "cabeza-x"; x.textContent = "×"; x.setAttribute("aria-label", "Cerrar " + titulo.toLowerCase()); x.onclick = cerrar;
  c.append(v, t, x); return c;
}

// Con un dedo en la palanca, el navegador no le da "click" a lo que toca el segundo dedo. Estos botones escuchan el toque mismo.
// alBajar: responde apenas se pone el dedo (saltar); si no, al levantarlo sobre el botón
const REPETIDO_MS = 500;
export function botonConDosDedos(boton, accion, { alBajar = false } = {}) {
  let ultimo = -Infinity; const hacer = () => { ultimo = performance.now(); accion(); };
  boton.onclick = () => { if (performance.now() - ultimo > REPETIDO_MS) accion(); };   // teclado, ratón y un solo dedo
  if (alBajar) { boton.addEventListener("pointerdown", e => { if (e.button === 0) hacer(); }); return; }
  boton.addEventListener("pointerup", e => { if (e.isPrimary || e.pointerType === "mouse") return; const r = boton.getBoundingClientRect(); if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) hacer(); });
}

/* tabla: { idPanel: { titulo, cerrar } }. cerrar(): deja al estudiante caminando. abrir(id): lo muestra otra vez (para Volver)
   esTrabajo(evento): true si el toque en el lienzo le sirve a la actividad, para no cerrar el panel
   alMedir(ms): la estación vuelve a encuadrar en el espacio nuevo. mundo(): el mundo 3D, o null en la versión dibujada */
export function crearPaneles({ tabla, lienzo, mundo, abrir, esTrabajo = () => false, alMedir }) {
  let actual = null, visitados = [], altoMaximo = 0, anchoVisto = 0, claveAlto = "", rect = "", menus = [];
  for (const id in tabla) {
    const p = $(id); if (!p) continue; p.classList.add("con-cabeza");
    p.prepend(cabeza(tabla[id].titulo, { cerrar: () => cerrar(), volver: () => volver() }));
  }
  const cerrar = () => { if (!actual) return; const c = tabla[actual].cerrar; visitados = []; c(); };
  // Volver lleva al panel anterior; si no hubo otro, a caminar
  function volver() { visitados.pop(); const antes = visitados.pop(); if (antes) abrir(antes); else cerrar(); }

  function medir(ms = REENCUADRE_MS) {
    // la misión y los ajustes también son paneles: mientras estén abiertos, la escena les deja su espacio
    const abiertos = [...menus.filter(e => !e.hidden), ...document.querySelectorAll(".lento")]; document.body.classList.toggle("con-menu", !!abiertos.length);
    const conPanel = actual && !$(actual).hidden; document.body.classList.toggle("acoplado", !!(conPanel || abiertos.length));
    const m = mundo(), hud = document.querySelector(".hud").getBoundingClientRect();
    if (!conPanel && !abiertos.length) { if (rect) { rect = ""; Object.assign(lienzo.style, { top: "", left: "", width: "", height: "" }); if (m) m.ajustarTamano(); } return; }
    const panel = conPanel ? $(actual) : abiertos[0];
    // el panel no se encoge mientras se usa: si un renglón cambia de largo, la escena no salta
    const clave = (conPanel ? actual : "menú") + (panel.querySelector(".etapas [aria-pressed=true]")?.textContent || ""); if (clave !== claveAlto || innerWidth !== anchoVisto) { claveAlto = clave; anchoVisto = innerWidth; altoMaximo = 0; panel.style.minHeight = ""; }
    let r = panel.getBoundingClientRect(); const alLado = r.width < innerWidth - 2 && r.left > 40;
    if (!alLado && r.height > altoMaximo + 0.5) { altoMaximo = r.height; panel.style.minHeight = altoMaximo + "px"; }
    // con un menú abierto sobre un tablero, cuenta el que suba más
    for (const e of abiertos) { const q = e.getBoundingClientRect(); r = alLado ? { left: Math.min(r.left, q.left), top: r.top } : { left: r.left, top: Math.min(r.top, q.top) }; }
    const arriba = Math.round(hud.bottom), ancho = Math.round(alLado ? r.left : innerWidth), alto = Math.max(80, Math.round((alLado ? innerHeight : r.top) - arriba)), nuevo = [arriba, ancho, alto].join();
    if (nuevo === rect) return; rect = nuevo;
    Object.assign(lienzo.style, { top: arriba + "px", left: "0", width: ancho + "px", height: alto + "px" });
    if (m) m.ajustarTamano(); if (ms !== null) alMedir(ms, { x: 0, y: arriba, ancho, alto });
  }
  const observador = new ResizeObserver(() => { if (actual || menus.some(e => !e.hidden)) medir(); }); for (const id in tabla) if ($(id)) observador.observe($(id)); observador.observe(document.querySelector(".hud"));
  addEventListener("resize", () => { rect = rect && "otra vez"; medir(0); });

  // tocar por fuera: un toque corto en la escena que no le sirva a la actividad
  let inicio = null;
  const alTocar = e => { inicio = { x: e.clientX, y: e.clientY, panel: actual }; };
  const alSoltar = e => {
    const lento = document.querySelector(".lento"); if (lento) { lento.querySelector(".cabeza-x").click(); return; } const i = inicio; inicio = null; if (!i || !actual || i.panel !== actual || Math.hypot(e.clientX - i.x, e.clientY - i.y) > TOQUE_PX || esTrabajo(e)) return; cerrar(); };
  for (const z of [lienzo, $("ligera")]) if (z) { z.addEventListener("pointerdown", alTocar); z.addEventListener("pointerup", alSoltar); }
  addEventListener("keydown", e => { if (e.key === "Escape" && actual && !document.querySelector(".ajustes:not([hidden]),.mision-lista:not([hidden])")) cerrar(); });

  // caminando, el mensaje va debajo de la barra de arriba, mida lo que mida
  function ponerBajoLaBarra() { document.documentElement.style.setProperty("--bajo-barra", Math.ceil(document.querySelector(".hud").getBoundingClientRect().bottom + 8) + "px"); }
  new ResizeObserver(() => { if (!actual) ponerBajoLaBarra(); }).observe(document.querySelector(".hud"));
  return {
    // la estación lo llama cada vez que cambia de vista; id nulo: está caminando
    mostrar(id) {
      actual = tabla[id] ? id : null;
      if (!actual) visitados = []; else if (visitados.at(-1) !== id) visitados.push(id);
      const g = $("globo"), a = $("aviso"), casa = actual ? $(actual) : document.body; if (actual) casa.prepend(casa.querySelector(":scope > .cabeza"));   // la cabeza va de primera, aunque otra pieza se haya puesto antes
      medir(null);
      for (const e of [a, g]) actual ? casa.querySelector(":scope > .cabeza").after(e) : casa.append(e);
      if (actual) $(actual).scrollTop = 0; else ponerBajoLaBarra(); rect = actual ? "pendiente" : rect || "x"; medir(null);
    },
    conMenus(lista) { menus = lista.filter(Boolean); menus.forEach(e => { observador.observe(e); new MutationObserver(() => medir()).observe(e, { attributes: true, attributeFilter: ["hidden"] }); }); },
    medir, cerrar, volver, get actual() { return actual; }, get rect() { return rect; }
  };
}

const MANDOS = "#globo,#aviso,#panelRecorrido .btn,.palanca-recorrido,.hud .mision-ficha,.hud .volver,.hud .engrane";
/* ---------- caminando: la escena se corre y se aleja un poco para que nada quede debajo de los mandos ----------
   cuerpos(): cajas (THREE.Box3) que deben verse enteras. Se mira qué franja queda libre entre el mensaje de arriba y los mandos. */
export function despejarVista({ THREE, mundo, cuerpos, activa, mandos = MANDOS }) {
  const estorbos = () => [...document.querySelectorAll(mandos)].filter(e => !e.hidden).map(e => e.getBoundingClientRect()).filter(r => r.width > 2).map(r => { const o = mundo.renderer.domElement.getBoundingClientRect(); return { left: r.left - o.left, right: r.right - o.left, top: r.top - o.top, bottom: r.bottom - o.top }; });
  const v = new THREE.Vector3(), PASO = 0.02, MINIMA = 0.62; let s = 1, y0 = 0, metaS = 1, metaY = 0;
  // dónde cae cada cuerpo si la vista normal se dibuja a escala k empezando en la altura y
  function cajas(k, y) {
    const c = mundo.camara, W = mundo.renderer.domElement.clientWidth, H = mundo.renderer.domElement.clientHeight, vista = c.view; c.clearViewOffset(); c.updateMatrixWorld();
    const l = cuerpos().map(b => { let x0 = 1e9, x1 = -1e9, a = 1e9, z = -1e9; for (let i = 0; i < 8; i++) { v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(c); const px = (v.x + 1) / 2 * W, py = (1 - v.y) / 2 * H; x0 = Math.min(x0, px); x1 = Math.max(x1, px); a = Math.min(a, py); z = Math.max(z, py); } return { left: x0, right: x1, top: a, bottom: z }; });
    if (vista) c.view = vista; const mx = W * (1 - k) / 2; return l.map(r => ({ left: r.left * k + mx, right: r.right * k + mx, top: r.top * k + y, bottom: r.bottom * k + y }));
  }
  const choca = (a, b) => a.left < b.right - 2 && a.right > b.left + 2 && a.top < b.bottom - 2 && a.bottom > b.top + 2;
  function buscar() {
    if (!activa()) { metaS = 1; metaY = 0; return; }
    const E = estorbos(), H = mundo.renderer.domElement.clientHeight, base = cajas(1, 0);
    if (!base.length) { metaS = 1; metaY = 0; return; }
    const W = mundo.renderer.domElement.clientWidth, sirve = (k, y) => !base.some(r => { const mx = W * (1 - k) / 2, q = { left: r.left * k + mx, right: r.right * k + mx, top: r.top * k + y, bottom: r.bottom * k + y }; return q.bottom > H || E.some(e => choca(q, e)); });
    if (sirve(metaS, metaY) && metaS > 0.999 && !metaY) return;
    // primero solo correr; si no alcanza, alejar de a poco
    for (let k = 1; k >= MINIMA; k -= 0.04) for (let d = 0; d <= H * 0.45; d += H * PASO) for (const y of d ? [d + H * (1 - k) / 2, -d + H * (1 - k) / 2] : [H * (1 - k) / 2]) if (sirve(k, y)) { metaS = k; metaY = y; return; }
  }
  setInterval(() => { if (!document.hidden) buscar(); }, 400);
  mundo.alAnimar.push((_, dt) => {
    const f = Math.min(1, dt * 5); s += (metaS - s) * f; y0 += (metaY - y0) * f;
    const c = mundo.camara, W = mundo.renderer.domElement.clientWidth, H = mundo.renderer.domElement.clientHeight;
    if (Math.abs(1 - s) < 0.002 && Math.abs(y0) < 0.5) { if (c.view && c.view.enabled) c.clearViewOffset(); return; }
    c.setViewOffset(W * s, H * s, -W * (1 - s) / 2, -y0, W, H);
  });
  return { buscar, cajas: () => cajas(s, y0), estorbos, choca, get estado() { return { s, y0, metaS, metaY }; } };
}

/* ---------- ajustes: calidad y pantalla completa ---------- */
export function crearAjustes({ mundo, recorrido = null, probarSonido = null, guardarTodo = () => {}, dibujada = false, lugar = null, clase = "hoja ajustes", alTocarPantalla = null }) {   // lugar: dónde van el botón y el panel; sin él, en la barra de la estación
  const hud = document.querySelector(".hud"), b = document.createElement("button"); b.type = "button"; b.className = "engrane"; b.setAttribute("aria-label", "Ajustes de imagen"); b.setAttribute("aria-expanded", "false");
  b.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/></svg>';
  lugar ? lugar.append(b) : hud.insertBefore(b, hud.querySelector(".volver"));
  const h = document.createElement("div"); h.className = clase; h.hidden = true; h.setAttribute("role", "dialog"); h.setAttribute("aria-label", "Ajustes de imagen"); (lugar || document.body).append(h);
  const cerrar = () => { h.hidden = true; b.setAttribute("aria-expanded", "false"); };
  const calidad = mundo && mundo.calidad;
  const cambiarA = aDibujada => { guardarTodo(); abrirVersion(aDibujada); };
  function elegir(q) {
    if (q === "dibujada") { cambiarA(true); return; }
    if (dibujada) { try { localStorage.setItem("livima_calidad", JSON.stringify({ pedida: q })); } catch (error) { console.warn("LIVIMA: no se pudo recordar la calidad", error); } cambiarA(false); return; }
    calidad.elegir(q); avisar(q === "auto" ? `Calidad automática: tu equipo va en ${NOMBRES[calidad.nivel].toLowerCase()}.` : `Calidad ${NOMBRES[q].toLowerCase()}.`, 4); pintar();
  }
  function pintar() {
    const ahora = dibujada ? "dibujada" : calidad.pedida === "fija" ? "auto" : calidad.pedida;
    const lista = document.createElement("div"); lista.className = "calidades";
    for (const q of ["auto", "alta", "media", "baja", "dibujada"]) { const o = document.createElement("button"); o.type = "button"; o.textContent = q === "auto" && !dibujada ? `Automática (ahora ${NOMBRES[calidad.nivel].toLowerCase()})` : NOMBRES[q]; o.setAttribute("aria-pressed", String(q === ahora)); o.onclick = () => elegir(q); lista.append(o); }
    const t = document.createElement("h3"); t.textContent = "Calidad de la imagen"; const p = document.createElement("p"); p.textContent = "La automática baja sola si el equipo va lento. La versión dibujada tiene las mismas actividades, sin 3D.";
    const t2 = document.createElement("h3"); t2.textContent = "Pantalla"; const pc = document.createElement("button"); pc.type = "button"; pc.className = "btn"; pc.textContent = document.fullscreenElement ? "Salir de pantalla completa" : "Ver en pantalla completa"; pc.onclick = pantallaCompleta;
    const sens = document.createElement("div"); sens.className = "calidades tres";
    if (recorrido) for (const [q, texto] of [["suave", "Suave"], ["normal", "Normal"], ["rapida", "Rápida"]]) { const o = document.createElement("button"); o.type = "button"; o.textContent = texto; o.setAttribute("aria-pressed", String(recorrido.sensibilidad === q)); o.onclick = () => { recorrido.ponerSensibilidad(q); pintar(); }; sens.append(o); }
    const t0 = document.createElement("h3"); t0.textContent = "Sensibilidad al mirar";
    const son = []; if (probarSonido) { const t3 = document.createElement("h3"), bs = document.createElement("button"), ps = document.createElement("p"); t3.textContent = "Sonido"; bs.type = "button"; bs.className = "btn"; bs.textContent = "Probar el sonido"; ps.setAttribute("aria-live", "polite"); bs.onclick = () => probarSonido(texto => { ps.textContent = texto; }); son.push(t3, bs, ps); }
    h.replaceChildren(cabeza("Ajustes", { volver: cerrar, cerrar }), ...son, ...(recorrido ? [t0, sens] : []), t, lista, p, t2, pc);
  }
  async function pantallaCompleta() {
    cerrar(); if (alTocarPantalla) { alTocarPantalla(); return; }
    if (document.fullscreenElement) { document.exitFullscreen(); return; }
    const raiz = document.documentElement, pedir = raiz.requestFullscreen || raiz.webkitRequestFullscreen;
    const iphone = /iPhone|iPod/.test(navigator.userAgent);
    if (!pedir) { avisar(iphone ? "El iPhone no deja usar pantalla completa desde el navegador. Toca Compartir y «Agregar a inicio»: LIVIMA se abre sin barras." : "Este navegador no permite la pantalla completa. Instala LIVIMA desde el menú del navegador para verla sin barras.", 12); return; }
    try { await pedir.call(raiz); } catch (error) { avisar("El navegador no dejó pasar a pantalla completa. Puedes seguir trabajando así, sin perder nada.", 9); }
  }
  document.addEventListener("fullscreenchange", () => { if (!h.hidden) pintar(); });
  b.onclick = () => { if (!h.hidden) { cerrar(); return; } pintar(); h.hidden = false; b.setAttribute("aria-expanded", "true"); };
  document.addEventListener("pointerdown", e => { if (!h.hidden && !h.contains(e.target) && !b.contains(e.target)) cerrar(); });
  addEventListener("keydown", e => { if (e.key === "Escape" && !h.hidden) cerrar(); });
  if (calidad) calidad.alCambiar(() => { if (!h.hidden) pintar(); });
  return { cerrar, pantallaCompleta };
}

/* ---------- el equipo no puede con el 3D: se pasa a la versión dibujada, con tiempo para decir que no ---------- */
const ESPERA_S = 10;
export function ofrecerDibujada({ motivo, guardarTodo, alSeguir, lugar = document.body }) {
  if (document.querySelector(".lento")) return;
  const c = document.createElement("div"); c.className = "lento"; c.setAttribute("role", "alertdialog"); c.setAttribute("aria-label", "Cambio a la versión dibujada"); let quedan = ESPERA_S;
  const pasar = () => { clearInterval(reloj); guardarTodo(); abrirVersion(true); };
  const seguir = () => { clearInterval(reloj); c.remove(); dispatchEvent(new Event("resize")); if (alSeguir) alSeguir(); };
  const p = document.createElement("p"), fila = document.createElement("div"); fila.className = "fila"; const si = document.createElement("button"), no = document.createElement("button");
  si.className = "btn principal"; no.className = "btn"; si.type = no.type = "button"; si.onclick = pasar; no.onclick = seguir; si.textContent = "Pasar ya a la dibujada"; no.textContent = "Seguir en 3D"; fila.append(si); if (alSeguir) fila.append(no);
  const decir = () => { p.textContent = `${motivo} En ${quedan} segundos pasas a la versión dibujada: tiene las mismas actividades y tu trabajo queda guardado.`; };
  c.append(cabeza("El 3D va muy lento", { texto: "‹ Volver", volver: alSeguir ? seguir : pasar, cerrar: alSeguir ? seguir : pasar }), p, fila); lugar.append(c); decir(); dispatchEvent(new Event("resize"));   // la escena le abre espacio
  const reloj = setInterval(() => { quedan--; if (quedan <= 0) pasar(); else decir(); }, 1000);
}
export const recuerdaDibujada = () => { try { return sessionStorage.getItem(VISITA) === "1"; } catch (error) { return false; } };
