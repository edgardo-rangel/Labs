// Motor de los juegos de 10° (paradas 1, 3, 4, 5 y 6): registro, mapa de niveles, casos, puntaje, cuaderno, tarjeta y guardado.
// Cada página trae solo lo suyo: sus niveles, sus casos y cómo se dibujan. Las reglas son las mismas de los demás juegos de LIVIMA.
import "./pista.js";
import { abrirSala, conectarColeccion } from "./sala-arcade.js";

const $ = id => document.getElementById(id);
export const UMBRAL_PASA = 70, UMBRAL_DOS = 85, UMBRAL_TRES = 95;
const CLAVE_DOCENTE = "4ZM-QPW";

/* ---------- números ---------- */
export const limitar = (v, a, b) => Math.max(a, Math.min(b, v));
export const entero = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
export const uno = lista => lista[Math.floor(Math.random() * lista.length)];
export const redondo = (v, d = 0) => Math.round(v * 10 ** d) / 10 ** d;
export const num = (v, d = 0) => redondo(v, d).toFixed(d).replace(".", ",").replace(/^-(0(,0+)?)$/, "$1").replace("-", "−");
export const corto = (v, d = 2) => num(v, d).replace(/(,\d*?)0+$/, "$1").replace(/,$/, "");
export const mezclar = lista => { const l = [...lista]; for (let i = l.length - 1; i > 0; i--) { const j = entero(0, i); [l[i], l[j]] = [l[j], l[i]]; } return l; };

// Una casilla que el jugador llena. libre: error que no descuenta; cero: error con el que la precisión llega a 0.
// Los dos van en la unidad de la casilla, o en proporción al valor si rel es true.
export function casilla(nom, { ini, min, max, paso, dec = 0, unidad = "", ideal, libre = 0.005, cero = 0.255, rel = true, color = "#FFA24A", vuelta = 0 }) {
  return { nom, val: ini ?? min, min, max, paso, dec, unidad, ideal, libre, cero, rel, color, vuelta, tocada: false };
}
function precisionDe(p) {
  if (!p.tocada) return 0;
  let e = Math.abs(p.val - p.ideal);
  if (p.vuelta) e = Math.min(e, p.vuelta - e);   // las horas dan la vuelta: de las 23 a la 1 hay dos horas
  if (p.rel) e /= Math.abs(p.ideal) || 1;
  return limitar(100 * (1 - Math.max(0, e - p.libre) / (p.cero - p.libre)), 0, 100);
}

/* ---------- jugador, tarjeta y progreso: iguales en todos los juegos ---------- */
const normTxt = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const normGrp = s => normTxt(s).replace(/[°º\s.\-]/g, "");
const limpiar = s => String(s || "").replace(/\s+/g, " ").trim();
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
function fechaHora() {
  const d = new Date(), p = n => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
function makeCode(juego, nombre, grupo, puntos, fecha) {
  const s = [juego, normTxt(nombre), normGrp(grupo), String(puntos).trim(), limpiar(fecha), "LIVIMA-JXXIII"].join("|");
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  const c = h.toString(36).toUpperCase().padStart(7, "0").slice(-6);
  return c.slice(0, 3) + "-" + c.slice(3);
}
function revisarJugador(nombre, grupo) {
  if (limpiar(nombre).split(" ").filter(w => w.length >= 2).length < 2) return "Escribe tu nombre y tu apellido.";
  if (String(grupo || "").trim().length < 2) return "Escribe tu grado y grupo, por ejemplo 10°B.";
  return "";
}

function armarPagina(J) {
  document.title = J.titulo + ", LIVIMA";
  const T = J.textos;
  $("pantalla").innerHTML = `
  <div class="game">
    <div class="tablero">
      <div class="ywrap" id="yWrap">
        <div class="stage" id="yStage">
          <canvas id="ycv" width="960" height="560" aria-label="${T.lienzo}"></canvas>
          <div class="overlay" id="yOvReg"><div class="ovbox">
            <h3>${T.quien}</h3>
            <p>Tu nombre queda en tu tarjeta y en tu progreso. La tarjeta es personal: no se puede pasar a otra persona.</p>
            <label class="sr" for="yRegName">Nombre y apellido</label>
            <input id="yRegName" type="text" maxlength="40" placeholder="Nombre y apellido" autocomplete="off">
            <label class="sr" for="yRegGroup">Grado y grupo</label>
            <input id="yRegGroup" type="text" maxlength="8" placeholder="Grado y grupo (ej: 10°B)" autocomplete="off">
            <p class="regerr" id="yRegErr"></p>
            <div class="ovrow"><button class="btn-main" id="yBtnReg">${T.entrar}</button></div>
          </div></div>
          <div class="overlay hide" id="yOvMap"><div class="ovbox wide">
            <h3>${T.mapa}</h3>
            <p>Con ${UMBRAL_PASA} % de precisión pasas al siguiente nivel; con ${UMBRAL_DOS} % y ${UMBRAL_TRES} % ganas más estrellas.</p>
            <div class="lvgrid" id="yLevels"></div>
            <p class="mapfoot"><span id="yMapStars">0 de 30 estrellas</span>. <button class="linkbtn" id="yBtnKey">Docente</button></p>
            <p class="keyrow" id="yKeyRow" hidden><input id="yKeyIn" type="password" placeholder="Clave del docente" autocomplete="off" aria-label="Clave del docente"><button class="linkbtn" id="yBtnUnlock">Abrir todos los niveles</button><span id="yKeyMsg"></span></p>
          </div></div>
          <div class="overlay hide" id="yOvBrief"><div class="ovbox wide">
            <div id="yBriefRes"></div>
            <div class="mcard"><div class="k" id="yBriefK"></div><div class="hn" id="yBriefH"></div></div>
            <div class="ovrow"><button class="btn" id="yBtnQuit">Mapa de niveles</button><button class="btn-main" id="yBtnGo">${T.empezar}</button></div>
          </div></div>
          <div class="overlay hide" id="yOvPause"><div class="ovbox"><h3>Pausa</h3><p>El reloj está detenido.</p>
            <div class="ovrow"><button class="btn-main" id="yBtnResume">Seguir jugando</button></div></div></div>
          <div class="overlay hide" id="yOvOver"><div class="ovbox">
            <h3 id="yResTitle"></h3><div class="stars" id="yStars"></div><div class="big" id="yOvScore">0</div>
            <p id="yOvStats"></p><div class="pctbars" id="yOvBars"></div>
            <p id="yOvRecord" style="font-weight:700;color:#7CFF4F"></p><p class="cardnote" id="yCardNote"></p>
            <div class="ovrow"><button class="btn-main" id="yBtnNext">Siguiente nivel</button><button class="btn" id="yBtnRetry">Repetir</button>
              <button class="btn" id="yBtnMap">Mapa</button><button class="btn" id="yBtnCard">Descargar mi tarjeta</button></div>
          </div></div>
        </div>
        <div class="fpanel" id="fPanel" hidden>
          <div class="fhead"><span id="fRound"></span><span id="fTimer" class="ftimer"></span></div>
          <div class="fitems" id="fItems"></div>
          <div class="fsusp" id="fSusp"></div>
          <div class="fine" id="fFine"><div class="fadj prows" id="fAdj"></div></div>
          <div class="ffeed" id="fFeed" aria-live="polite"></div>
          <div class="ovrow" style="margin-top:10px"><button class="btn-main" id="fCheck"></button></div>
        </div>
      </div>
      <div class="tip" id="yTip"><img src="3d/arte-cara.webp" alt="Arte"><span id="yTipText">${T.saludo}</span></div>
    </div>
    <div class="side">
      <div class="box"><div class="stats">
        <div class="stat"><div class="v" id="yScore">0</div><div class="l">Puntos</div></div>
        <div class="stat"><div class="v" id="yCombo">x1</div><div class="l">Racha</div></div>
        <div class="stat"><div class="v" id="yLevel">-</div><div class="l">Nivel</div></div>
        <div class="stat"><div class="v" id="yPrec">-</div><div class="l">Precisión</div></div>
      </div></div>
      <div class="box who"><div id="yWho">Nadie registrado</div><button class="linkbtn" id="yBtnPlayer">Cambiar de jugador</button></div>
      <div class="box kbdbox"><h4>Cómo se juega</h4><ul class="keys">${T.reglas.map(r => `<li>${r}</li>`).join("")}</ul></div>
      <div class="box toggles">
        <label><input type="checkbox" id="yOptSound" checked> Sonido</label>
        <label><input type="checkbox" id="yOptHelp"> ${T.practica} (modo práctica, máximo 1 estrella)</label>
        <div class="btnrow" style="margin-top:8px"><button class="btn" id="yBtnPause">Pausa</button><button class="btn" id="yBtnMapSide">Niveles</button><button class="btn" id="btnColeccion">Cuaderno</button></div>
      </div>
    </div>
  </div>
  <section class="coleccion" id="coleccion" hidden aria-labelledby="colTitulo">
    <div class="cabeza"><h2 id="colTitulo">${T.cuaderno}</h2><button class="btn" id="cerrarColeccion">Volver al juego</button></div>
    <p>Cada regla que usas bien queda anotada aquí, con un ejemplo. Son ${J.cuaderno.length} reglas.</p>
    <div class="albumhead"><div class="yalbumcount" id="yAlbumCount"></div><div class="meter"><i id="yAlbumBar"></i></div></div>
    <div class="yalbum" id="yAlbum"></div>
    <div class="yreflect"><b>Para pensar:</b> ${T.pensar}</div>
    <div class="ybadge" id="yBadge"><h3>${J.insignia.titulo}</h3><p>${J.insignia.texto}</p></div>
  </section>`;
}

export function crearJuego(J) {
  armarPagina(J);
  const NIVELES = J.niveles, T = J.textos, PKEY = "livima_" + J.id + "_progreso_";
  const vacio = () => ({ unlocked: 1, stars: {}, best: {}, cuaderno: {} });
  let jugador = null, P = vacio(), avisoGuardado = false;
  let G = null, C = null;   // la partida del nivel y el caso en curso
  const nivel = () => NIVELES[G.lv - 1];

  /* ---------- guardar ---------- */
  function avisarSinGuardar() {
    if (avisoGuardado) return; avisoGuardado = true;
    consejo("Este navegador no deja guardar tu progreso (quizás está en modo privado). Puedes jugar, pero al cerrar la página se pierde.", "warn");
  }
  const llave = () => PKEY + normTxt(jugador.nombre).replace(/ /g, "_") + "_" + normGrp(jugador.grupo);
  function cargar() { P = vacio(); try { const v = JSON.parse(localStorage.getItem(llave()) || "null"); if (v && v.unlocked) P = Object.assign(P, v); } catch (e) { avisarSinGuardar(); } }
  function guardar() { if (!jugador) return; try { localStorage.setItem(llave(), JSON.stringify(P)); } catch (e) { avisarSinGuardar(); } }
  const estrellasTotales = () => Object.values(P.stars).reduce((a, b) => a + b, 0);

  /* ---------- sonido ---------- */
  let AC = null;
  function audio() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } } if (AC && AC.state === "suspended") AC.resume(); return AC; }
  function tono(f, dur, tipo = "sine", vol = 0.1, espera = 0) {
    if (!$("yOptSound").checked) return; const ac = audio(); if (!ac) return;
    const t0 = ac.currentTime + espera, o = ac.createOscillator(), g = ac.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f, t0); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  const SFX = {
    tick: () => tono(1200, 0.03, "square", 0.025), toma: () => tono(660, 0.07, "triangle", 0.06), inicio: () => tono(880, 0.1, "sine", 0.1),
    bien: () => [523, 659, 784, 1047].forEach((f, i) => tono(f, 0.15, "triangle", 0.11, i * 0.07)),
    casi: () => { tono(440, 0.14, "triangle", 0.08); tono(392, 0.2, "triangle", 0.07, 0.12); },
    mal: () => { tono(220, 0.16, "square", 0.08); tono(170, 0.22, "square", 0.07, 0.1); },
    fin: () => [523, 659, 784].forEach((f, i) => tono(f, 0.18, "triangle", 0.12, i * 0.1)), estrella: i => tono(880 + i * 220, 0.2, "triangle", 0.12, i * 0.25)
  };

  /* ---------- lienzo ---------- */
  const cv = $("ycv"), g = cv.getContext("2d"), tablero = $("yStage"), DPR = Math.min(2, window.devicePixelRatio || 1);
  const L = { g, W: 960, H: 560, movil: false, letra: 22, SFX, tono, audio, sonido: () => $("yOptSound").checked };
  let escala = 1;
  function medir() {
    const cw = tablero.clientWidth || 720; L.movil = cw < 600; L.W = L.movil ? 560 : 960; L.H = L.movil ? (J.altoMovil || 560) : 560; L.letra = L.movil ? 25 : 21;
    const ch = cw * L.H / L.W; cv.style.width = cw + "px"; cv.style.height = ch + "px"; cv.width = Math.round(cw * DPR); cv.height = Math.round(ch * DPR); escala = cv.width / L.W;
  }
  addEventListener("resize", medir);
  L.COLOR = { obj: "#33E0D6", ideal: "#7CFF4F", txt: "#E8FFFD", muted: "#9FB3D1", acc: "#FFA24A", mor: "#C38BFF", err: "#FF5A4A", azul: "#6FA8FF", noche: "#0B1A33" };
  L.texto = (t, x, y, color = L.COLOR.txt, tam = L.letra, donde = "left", grueso = 700) => { g.fillStyle = color; g.font = `${grueso} ${tam}px "Segoe UI", Roboto, Arial, sans-serif`; g.textAlign = donde; g.textBaseline = "middle"; g.fillText(t, x, y); };
  L.linea = (puntos, color, ancho = 3, { guion = null, brillo = 8, cierra = false, relleno = null } = {}) => {
    g.save(); if (guion) g.setLineDash(guion); g.strokeStyle = color; g.lineWidth = ancho; g.lineJoin = g.lineCap = "round"; g.shadowColor = color; g.shadowBlur = brillo;
    g.beginPath(); puntos.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); if (cierra) g.closePath(); if (relleno) { g.fillStyle = relleno; g.fill(); } if (ancho) g.stroke(); g.restore();
  };
  L.caja = (x, y, w, h, r, relleno, borde, ancho = 2) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); if (relleno) { g.fillStyle = relleno; g.fill(); } if (borde) { g.strokeStyle = borde; g.lineWidth = ancho; g.stroke(); } };
  L.disco = (x, y, r, relleno, borde, ancho = 2) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); if (relleno) { g.fillStyle = relleno; g.fill(); } if (borde) { g.strokeStyle = borde; g.lineWidth = ancho; g.stroke(); } };
  function fondo() {
    const gr = g.createLinearGradient(0, 0, 0, L.H); gr.addColorStop(0, "#0E2141"); gr.addColorStop(1, "#081329"); g.fillStyle = gr; g.fillRect(0, 0, L.W, L.H);
    g.strokeStyle = "rgba(111,168,255,.07)"; g.lineWidth = 1; g.beginPath();
    for (let x = 0; x < L.W; x += 24) { g.moveTo(x, 0); g.lineTo(x, L.H); } for (let y = 0; y < L.H; y += 24) { g.moveTo(0, y); g.lineTo(L.W, y); } g.stroke();
  }

  /* ---------- pantallas ---------- */
  const PANTALLAS = ["yOvReg", "yOvMap", "yOvBrief", "yOvPause", "yOvOver"];
  const ocultar = () => { PANTALLAS.forEach(id => $(id).classList.add("hide")); $("yWrap").classList.remove("jugando"); };
  const ver = id => $(id).classList.remove("hide");
  function consejo(html, tipo) { $("yTip").className = "tip" + (tipo ? " " + tipo : ""); $("yTipText").innerHTML = html; }
  function poner(id, v) { const e = $(id); if (e.textContent !== String(v)) { e.textContent = v; e.classList.remove("bump"); void e.offsetWidth; e.classList.add("bump"); } }
  const media = l => Math.round(l.reduce((a, b) => a + b, 0) / l.length);
  function alLado() { if (!G) return; poner("yScore", G.puntos); poner("yCombo", "x" + (1 + Math.min(2, G.racha))); poner("yLevel", G.lv + "/10"); poner("yPrec", G.precs.length ? media(G.precs) + "%" : "-"); }
  function abrirMapa() {
    G = C = null; ocultar(); $("fPanel").hidden = true;
    if (!jugador) { ver("yOvReg"); return; }
    pintarMapa(); ver("yOvMap"); ["yScore", "yCombo", "yLevel", "yPrec"].forEach((id, i) => { $(id).textContent = ["0", "x1", "-", "-"][i]; });
  }
  function pintarMapa() {
    const caja = $("yLevels"); caja.innerHTML = "";
    NIVELES.forEach((N, i) => {
      const n = i + 1, abierto = n <= P.unlocked, st = P.stars[n] || 0, b = document.createElement("button");
      b.className = "lv" + (abierto ? "" : " locked") + (N.jefe ? " boss" : "");
      b.innerHTML = `<span class="n">${n}</span><span class="nm">${N.nombre}</span><span class="st">${abierto ? "★".repeat(st) + "<i>" + "★".repeat(3 - st) + "</i>" : "bloqueado"}</span>`;
      b.setAttribute("aria-label", `Nivel ${n}: ${N.nombre}${abierto ? `, ${st} estrellas` : ", bloqueado"}`);
      if (abierto) b.onclick = () => { audio(); iniciar(n); }; else b.disabled = true; caja.appendChild(b);
    });
    $("yMapStars").textContent = estrellasTotales() + " de 30 estrellas";
  }
  function iniciar(n) {
    G = { estado: "mision", lv: n, ronda: 0, puntos: 0, racha: 0, precs: [], rondas: [], practica: $("yOptHelp").checked, fecha: null }; C = null; ocultar(); $("fPanel").hidden = true;
    const N = nivel();
    $("yBriefRes").innerHTML = `<h3 style="font-size:26px">Nivel ${n}: ${N.nombre}</h3><div class="res">${N.que}</div>`;
    $("yBriefK").textContent = `Nivel ${n}, ${N.rondas || 3} ${T.casos}${N.limite ? `, ${N.limite} s cada uno` : ""}`;
    $("yBriefH").innerHTML = "Pista de Arte: " + N.pista + (N.ejemplo ? " Ejemplo: " + N.ejemplo : "");
    ver("yOvBrief"); alLado(); consejo(`Nivel ${n}: ${N.nombre}${/[?!]$/.test(N.nombre) ? "" : "."} Lee la misión y empieza cuando quieras.`);
  }
  const rondas = () => nivel().rondas || 3;
  function siguiente() {
    G.ronda++; C = nivel().caso(); Object.assign(C, { t: 0, revisado: false, prec: null, L: null, nace: performance.now() }); C.casillas = C.casillas || [];
    C.actualizar = () => alDia(); C.mostrarPanel = () => pintarPanel(); C.practica = G.practica;
    G.estado = "juego"; SFX.inicio(); $("fFeed").innerHTML = ""; $("fCheck").textContent = T.entregar;
    $("fRound").textContent = `${T.caso} ${G.ronda} de ${rondas()}`; $("fPanel").hidden = false; $("yWrap").classList.add("jugando"); medir(); pintarPanel(); alLado();
    if (C.alEmpezar) C.alEmpezar(L);
    $("yStage").scrollIntoView({ block: "nearest" });
  }
  function pintarPanel() {
    const espera = !!C.espera;   // mientras dura una fase de acción no hay casillas que llenar
    $("fItems").innerHTML = `<div class="fmision"><div class="fq">${espera ? C.espera.titulo : C.pregunta}</div><div class="fp">${espera ? C.espera.texto : C.pide}</div>${!espera && !nivel().sinPista && C.pista ? Pista.html(C, nivel().pista || C.pista, nivel().pista ? C.pista : "") : ""}</div><div class="fmedidor" id="fViva"></div>`;
    $("fCheck").hidden = espera; $("fAdj").innerHTML = ""; $("fSusp").innerHTML = "";
    if (!espera) C.casillas.forEach((p, k) => {
      const fila = document.createElement("div"); fila.className = "prow"; fila.style.setProperty("--pc", p.color);
      fila.innerHTML = `<label for="pin_${k}"><span class="punto"></span>${p.nom}</label><div class="pctl"><button type="button" class="btn" data-d="-1" aria-label="Restar ${corto(p.paso, 3)}">−</button><input id="pin_${k}" class="color" type="text" inputmode="decimal" autocomplete="off" placeholder="?"><button type="button" class="btn" data-d="1" aria-label="Sumar ${corto(p.paso, 3)}">+</button><span class="pu">${p.unidad.trim()}</span></div>`;
      const inp = fila.querySelector("input");
      inp.addEventListener("input", () => { const v = parseFloat(inp.value.replace(",", ".").replace("−", "-")); if (isFinite(v) && !C.revisado) { p.val = limitar(v, p.min, p.max); p.tocada = true; alDia(); } });
      inp.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter") revisar(); });
      fila.querySelectorAll("button").forEach(b => repetir(b, () => ajustar(p, p.paso * +b.dataset.d)));
      $("fAdj").appendChild(fila);
    });
    (C.botones || []).forEach(b => { const e = document.createElement("button"); e.type = "button"; e.textContent = b.texto; e.onclick = () => { audio(); b.accion(L); }; $("fSusp").appendChild(e); });
    alDia();
  }
  // dejar el dedo sobre + o − sigue sumando, cada vez más rápido
  function repetir(b, f) {
    let reloj = null, k = 0; const parar = () => { clearTimeout(reloj); reloj = null; };
    const otra = () => { f(); k++; reloj = setTimeout(otra, k === 1 ? 380 : k < 14 ? 90 : 30); };
    b.addEventListener("pointerdown", e => { e.preventDefault(); audio(); k = 0; parar(); otra(); });
    ["pointerup", "pointerleave", "pointercancel"].forEach(n => b.addEventListener(n, parar));
    b.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); f(); } });
  }
  function ajustar(p, d) {
    if (!C || C.revisado || G.estado !== "juego") return;
    let v = redondo(p.val + d, p.dec); if (p.vuelta) v = redondo((v % p.vuelta + p.vuelta) % p.vuelta, p.dec);
    v = limitar(v, p.min, p.max); p.tocada = true; if (v !== p.val) { p.val = v; SFX.tick(); } alDia();
  }
  L.mover = (p, v) => { if (!C || C.revisado) return; v = limitar(redondo(Math.round(v / p.paso) * p.paso, p.dec), p.min, p.max); p.tocada = true; if (v !== p.val) p.val = v; alDia(); };
  function alDia() {
    if (!C) return;
    C.casillas.forEach((p, k) => { const inp = $("pin_" + k); if (inp && document.activeElement !== inp) inp.value = p.tocada || p.visible ? num(p.val, p.dec) : ""; });
    const v = $("fViva"); if (!v) return;
    v.innerHTML = C.revisado || C.espera ? "" : G.practica && C.ayuda ? `<div class="mtxt">Modo práctica: ${C.ayuda()}</div>` : C.enVivo ? `<div class="mtxt">${C.enVivo()}</div>` : "";
  }

  /* ---------- entregar ---------- */
  function revisar(porTiempo = false) {
    if (!C || G.estado !== "juego" || (C.espera && !porTiempo)) return;
    if (C.revisado) { if (G.ronda < rondas()) siguiente(); else terminar(); return; }
    if (!porTiempo && C.casillas.some(p => !p.tocada && !p.visible)) { consejo("Todavía hay una casilla sin llenar. Cuando no sepas, haz una estimación: la cuenta te dirá qué tan cerca quedaste.", "warn"); return; }
    if (C.espera) { C.espera = null; }
    C.casillas.forEach(p => { if (p.visible) p.tocada = true; });
    C.revisado = true; C.entrega = performance.now(); if (C.alEntregar) C.alEntregar(L);
    const partes = (C.calificar ? [C.calificar()] : C.casillas.map(precisionDe)).concat(C.extra ? [C.extra()] : []);   // un caso puede calificarse completo, como una fracción
    const prec = Math.round(partes.reduce((a, b) => a + b, 0) / partes.length); C.prec = prec;
    if (prec >= UMBRAL_DOS) [].concat(C.regla).forEach(anotar);
    const puntos = Pista.puntos(C, Math.round(prec * 10 * (1 + Math.min(2, G.racha))) + (prec >= UMBRAL_PASA ? Math.max(0, Math.round((45 - C.t) * 2)) : 0));
    G.puntos += puntos; G.precs.push(prec); G.racha = prec >= UMBRAL_TRES ? G.racha + 1 : 0; G.rondas.push(prec);
    prec >= UMBRAL_TRES ? SFX.bien() : prec >= UMBRAL_PASA ? SFX.casi() : SFX.mal();
    $("fFeed").innerHTML = `<b>Precisión: ${prec} %</b> (+${puntos} puntos${Pista.nota(C)})<br>${C.cuenta()}`;
    $("fCheck").hidden = false; $("fCheck").textContent = G.ronda < rondas() ? T.otro : "Ver el resultado del nivel";
    consejo(prec >= UMBRAL_TRES ? T.exacto : T.casi, prec >= UMBRAL_TRES ? "good" : "warn"); alDia(); alLado();
  }
  function terminar() {
    G.estado = "fin"; SFX.fin(); $("fPanel").hidden = true;
    const n = G.lv, p = media(G.precs), pasa = p >= UMBRAL_PASA; G.pasa = pasa; G.prec = p; G.fecha = fechaHora();
    let st = !pasa ? 0 : p >= UMBRAL_TRES ? 3 : p >= UMBRAL_DOS ? 2 : 1; if (G.practica && st > 1) st = 1;
    let nota = "";
    if (pasa) {
      if (n < 10 && P.unlocked < n + 1) { P.unlocked = n + 1; nota = `Desbloqueaste el nivel ${n + 1}. `; }
      P.stars[n] = Math.max(P.stars[n] || 0, st);
      if (!G.practica && G.puntos > (P.best[n] || 0)) { P.best[n] = G.puntos; nota += "¡Nuevo récord del nivel!"; }
      if (n === 10) P.insignia = true;
    }
    guardar(); pintarCuaderno(); if (G.practica) nota += (nota ? " " : "") + "Modo práctica: el nivel cuenta, pero con 1 estrella como máximo.";
    $("yResTitle").textContent = pasa ? `¡Nivel ${n} superado!` : `Nivel ${n}: casi lo logras`;
    $("yStars").innerHTML = [0, 1, 2].map(i => `<span class="${i < st ? "on" : ""}">★</span>`).join(""); for (let i = 0; i < st; i++) SFX.estrella(i);
    $("yOvScore").textContent = G.puntos; $("yOvStats").innerHTML = `Precisión del nivel: <b>${p} %</b>.` + (pasa ? "" : ` Necesitas ${UMBRAL_PASA} % para pasar.`);
    $("yOvBars").innerHTML = G.rondas.map((x, i) => { const col = x >= UMBRAL_TRES ? "#7CFF4F" : x >= UMBRAL_PASA ? "#FFA24A" : "#FF5A4A"; return `<div class="r"><span>${T.caso} ${i + 1}</span><div class="bar"><i style="width:${x}%;background:${col};box-shadow:0 0 8px ${col}"></i></div><span class="v">${x} %</span></div>`; }).join("");
    $("yOvRecord").textContent = nota; $("yBtnNext").style.display = pasa && n < 10 ? "" : "none"; $("yBtnRetry").textContent = pasa ? "Repetir" : "Intentar de nuevo"; $("yBtnCard").style.display = pasa ? "" : "none";
    $("yCardNote").textContent = pasa ? "Tu tarjeta personal de este nivel ya está lista." : "Supera el nivel para ganar tu tarjeta personal.";
    ocultar(); ver("yOvOver"); consejo(pasa ? "Mira tu cuaderno: ahí quedan las reglas que ya dominas." : "Repasa la pista y vuelve a intentarlo: los casos cambian en cada partida.", pasa ? "good" : "warn"); alLado();
  }
  function pausa() { if (!G) return; if (G.estado === "juego") { G.estado = "pausa"; ver("yOvPause"); } else if (G.estado === "pausa") { G.estado = "juego"; $("yOvPause").classList.add("hide"); } }
  const pausarSiJuega = () => { if (G && G.estado === "juego" && (nivel().limite || (C && C.espera))) pausa(); };

  /* ---------- cuaderno y tarjeta ---------- */
  function anotar(k) { if (k && !P.cuaderno[k]) { P.cuaderno[k] = 1; guardar(); pintarCuaderno(k); } }
  function pintarCuaderno(nueva) {
    let van = 0;
    $("yAlbum").innerHTML = J.cuaderno.map(a => { const si = !!P.cuaderno[a.k]; if (si) van++; return `<div class="ycard${si ? "" : " locked"}${nueva === a.k ? " fresh" : ""}"><div class="fx">${si ? a.fx : "?"}</div><div class="t">${si ? a.t : "Regla por descubrir"}</div><div class="n">${si ? a.n : "Úsala bien en un caso"}</div></div>`; }).join("");
    $("yAlbumCount").textContent = `${van} de ${J.cuaderno.length} reglas`; $("yAlbumBar").style.width = 100 * van / J.cuaderno.length + "%"; $("yBadge").classList.toggle("on", !!P.insignia);
  }
  function bajarTarjeta() {
    if (!G || !G.pasa || !jugador) return;
    const code = makeCode(J.id, jugador.nombre, jugador.grupo, G.puntos, G.fecha), out = document.createElement("canvas"); out.width = 1000; out.height = 1200;
    const x = out.getContext("2d"), bg = x.createLinearGradient(0, 0, 0, 1200); bg.addColorStop(0, "#15305C"); bg.addColorStop(1, "#081329"); x.fillStyle = bg; x.fillRect(0, 0, 1000, 1200);
    const t = (s, px, py, color, fuente) => { x.fillStyle = color; x.font = fuente; x.fillText(s, px, py); }, sans = '"Segoe UI", Roboto, sans-serif', serif = "Georgia, serif";
    const rr = (a, b, w, h, r) => { x.beginPath(); if (x.roundRect) x.roundRect(a, b, w, h, r); else x.rect(a, b, w, h); };
    ["#4A9B2E", "#1F8A8A", "#1B3A6B", "#D9701A", "#6B3FA0"].forEach((c, i) => { x.fillStyle = c; x.fillRect(i * 200, 0, 200, 12); }); x.textAlign = "center";
    t(`LIVIMA, Expedición ${J.expedicion}, 10°`, 500, 56, "#9FB3D1", `600 18px ${sans}`); t("Tarjeta personal e intransferible", 500, 86, "#FFA24A", `700 15px ${sans}`);
    x.shadowColor = "#33E0D6"; x.shadowBlur = 16; t(J.titulo, 500, 138, "#E8FFFD", `700 46px ${serif}`); x.shadowBlur = 0;
    t(jugador.nombre, 500, 190, "#fff", `700 36px ${serif}`); t("Grado y grupo: " + jugador.grupo, 500, 226, "#DDE8F7", `600 22px ${sans}`);
    const st = P.stars[G.lv] || 0; t(`Superó el nivel ${G.lv} (${nivel().nombre})  ${"★".repeat(st)}${"☆".repeat(3 - st)}`, 500, 272, "#7CFF4F", `700 24px ${sans}`);
    t(`Puntos: ${G.puntos}   Precisión: ${G.prec} %   Estrellas totales: ${estrellasTotales()} de 30`, 500, 306, "#DDE8F7", `600 20px ${sans}`);
    NIVELES.forEach((N, i) => {
      const n = i + 1, cx = 100 + (i % 5) * 200, cy = 372 + Math.floor(i / 5) * 92, s2 = P.stars[n] || 0; x.fillStyle = "rgba(255,255,255,.06)"; x.strokeStyle = n <= P.unlocked ? "rgba(51,224,214,.6)" : "rgba(159,179,209,.3)"; x.lineWidth = 2; rr(cx - 88, cy - 34, 176, 76, 12); x.fill(); x.stroke();
      t("Nivel " + n, cx, cy - 10, "#fff", `700 16px ${sans}`); for (let k = 0; k < 3; k++) t("★", cx - 30 + k * 30, cy + 24, k < s2 ? "#FFA24A" : "rgba(159,179,209,.35)", `700 24px ${sans}`);
    });
    t(T.cuaderno, 500, 560, "#33E0D6", `700 18px ${sans}`);
    const M = J.cuaderno.length, arriba = Math.ceil(M / 2);
    J.cuaderno.forEach((a, i) => {
      const f = i < arriba ? 0 : 1, enFila = f ? M - arriba : arriba, col = f ? i - arriba : i, cx = 500 + (col - (enFila - 1) / 2) * 240, cy = 590 + f * 230;
      if (P.cuaderno[a.k]) {
        x.fillStyle = "rgba(255,255,255,.07)"; x.strokeStyle = "rgba(124,255,79,.8)"; x.lineWidth = 2; rr(cx - 112, cy, 224, 200, 14); x.fill(); x.stroke();
        const fx = a.fx.replace(/<[^>]+>/g, ""); let tam = 25; do { x.font = `800 ${tam}px ${sans}`; tam--; } while (x.measureText(fx).width > 206 && tam > 11); x.fillStyle = "#fff"; x.fillText(fx, cx, cy + 86); t(a.t, cx, cy + 132, "#9FB3D1", `600 16px ${sans}`);
      } else { x.save(); x.strokeStyle = "rgba(159,179,209,.5)"; x.lineWidth = 2; x.setLineDash([8, 6]); rr(cx - 106, cy + 6, 212, 188, 12); x.stroke(); x.restore(); t("?", cx, cy + 112, "rgba(159,179,209,.6)", `700 40px ${serif}`); }
    });
    x.save(); x.strokeStyle = "rgba(255,162,74,.7)"; x.lineWidth = 2; x.setLineDash([8, 6]); rr(160, 1068, 680, 56, 12); x.stroke(); x.restore();
    t(`Expedida el ${G.fecha}.   Código de verificación: ${code}`, 500, 1103, "#fff", `600 19px ${sans}`); t('"Matemáticas que se ven, arte que se piensa"', 500, 1170, "#9FB3D1", `italic 18px ${serif}`);
    const a = document.createElement("a"); a.download = `tarjeta-${normTxt(J.titulo).replace(/[^a-z0-9 ]/g, "").replace(/ /g, "-")}-nivel${G.lv}-${normTxt(jugador.nombre).replace(/[^a-z0-9 ]/g, "").replace(/ /g, "-")}.png`; a.href = out.toDataURL("image/png"); a.click(); return code;
  }

  /* ---------- botones, dedo y teclado ---------- */
  $("fCheck").onclick = () => { audio(); revisar(); };
  $("yBtnGo").onclick = () => { audio(); $("yOvBrief").classList.add("hide"); siguiente(); };
  $("yBtnResume").onclick = $("yBtnPause").onclick = pausa; $("yBtnMapSide").onclick = $("yBtnQuit").onclick = $("yBtnMap").onclick = abrirMapa;
  $("yBtnRetry").onclick = () => iniciar(G.lv); $("yBtnNext").onclick = () => iniciar(Math.min(10, G.lv + 1)); $("yBtnCard").onclick = bajarTarjeta;
  $("yBtnKey").onclick = () => { const r = $("yKeyRow"); r.hidden = !r.hidden; $("yKeyMsg").textContent = ""; if (!r.hidden) $("yKeyIn").focus(); };
  function abrirTodo() {
    if (makeCode("clave", $("yKeyIn").value, "livima", 0, "docente") !== CLAVE_DOCENTE) { $("yKeyMsg").textContent = "Clave incorrecta."; $("yKeyIn").value = ""; return; }
    P.unlocked = 10; guardar(); $("yKeyIn").value = ""; $("yKeyRow").hidden = true; pintarMapa();
  }
  $("yBtnUnlock").onclick = abrirTodo; $("yKeyIn").addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter") abrirTodo(); });
  function registrar() {
    const nombre = limpiar($("yRegName").value), grupo = String($("yRegGroup").value || "").trim(), error = revisarJugador(nombre, grupo);
    $("yRegErr").textContent = error; if (error) return; jugador = { nombre, grupo }; cargar(); pintarCuaderno();
    $("yWho").innerHTML = `Jugando: <b>${esc(nombre)}</b>, ${esc(grupo)}`; consejo(T.bienvenida(esc(nombre.split(" ")[0]))); abrirMapa();
  }
  $("yBtnReg").onclick = () => { audio(); registrar(); }; ["yRegName", "yRegGroup"].forEach(id => $(id).addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter") registrar(); }));
  $("yBtnPlayer").onclick = () => { jugador = null; P = vacio(); pintarCuaderno(); $("yRegName").value = $("yRegGroup").value = $("yRegErr").textContent = ""; $("yWho").textContent = "Nadie registrado"; abrirMapa(); };
  document.addEventListener("visibilitychange", () => { if (document.hidden) pausarSiJuega(); });
  addEventListener("keydown", e => {
    if (!G || (e.target && e.target.tagName === "INPUT" && e.target.type !== "checkbox")) return;
    if (/^(p|escape)$/i.test(e.key)) { if (G.estado === "juego" || G.estado === "pausa") { e.preventDefault(); pausa(); } return; }
    if (G.estado !== "juego" || !C) return;
    if (C.tecla && !C.revisado && C.tecla(e.key, L)) { e.preventDefault(); return; }
    if (e.key === "Enter" && e.target === document.body) { revisar(); return; }
    if (C.revisado || C.espera || !C.casillas.length) return; const p = C.casillas[0], d = p.paso * (e.shiftKey ? 10 : 1);
    if (e.key === "ArrowUp" || e.key === "ArrowRight") { e.preventDefault(); ajustar(p, d); } else if (e.key === "ArrowDown" || e.key === "ArrowLeft") { e.preventDefault(); ajustar(p, -d); }
  });
  const punto = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * L.W / r.width, (e.clientY - r.top) * L.H / r.height]; };
  let dedo = false;
  cv.addEventListener("pointerdown", e => { if (!C || C.revisado || !G || G.estado !== "juego" || !C.tocar) return; e.preventDefault(); audio(); dedo = true; try { cv.setPointerCapture(e.pointerId); } catch (err) { /* sin captura el arrastre sigue con pointermove */ } C.tocar(...punto(e), "baja", L); });
  cv.addEventListener("pointermove", e => { if (dedo && C && !C.revisado && C.tocar) C.tocar(...punto(e), "mueve", L); });
  ["pointerup", "pointercancel"].forEach(n => cv.addEventListener(n, e => { if (dedo && C && !C.revisado && C.tocar) C.tocar(...punto(e), "sube", L); dedo = false; }));

  /* ---------- ciclo ---------- */
  let antes = performance.now();
  function ciclo(ahora) {
    requestAnimationFrame(ciclo);
    const dt = Math.min(0.1, (ahora - antes) / 1000); antes = ahora;
    if (!document.hidden) {
      if (G && C && G.estado === "juego" && !C.revisado) {
        C.t += dt; if (C.paso) C.paso(dt, L); const N = nivel();
        if (N.limite) { const falta = N.limite - C.t; $("fTimer").textContent = Math.max(0, Math.ceil(falta)) + " s"; $("fTimer").classList.toggle("low", falta < 10); if (falta <= 0) { revisar(true); consejo("¡Se acabó el tiempo! Entregué lo que había. Abajo está la cuenta.", "warn"); } } else $("fTimer").textContent = "";
      }
      g.setTransform(escala, 0, 0, escala, 0, 0); fondo(); L.t = ahora / 1000;
      if (G && C) { L.desde = C.revisado ? (ahora - C.entrega) / 1000 : 0; C.dibujar(L); } else J.reposo(L);
    }
  }
  pintarCuaderno(); pintarMapa(); medir(); requestAnimationFrame(ciclo);

  // quien llega por el portal ya escribió su nombre en la estación; si no, se le ofrece el último usado en este equipo
  let entrada = null, ultimo = null;
  try { entrada = JSON.parse(sessionStorage.getItem("livima_entrada") || "null"); } catch (e) { console.warn("LIVIMA: no se pudo leer la llegada desde la estación 3D", e); }
  try { ultimo = JSON.parse(localStorage.getItem("livima_jugador") || "null"); } catch (e) { console.warn("LIVIMA: no se pudo leer el último jugador", e); }
  const porPortal = entrada && entrada.destino === "juego", quien = porPortal ? entrada : ultimo; if (porPortal) sessionStorage.removeItem("livima_entrada");
  if (quien) { $("yRegName").value = quien.nombre || ""; $("yRegGroup").value = quien.grupo || ""; if (porPortal && !revisarJugador(quien.nombre, quien.grupo)) registrar(); }

  conectarColeccion({ pausar: pausarSiJuega });
  window.__sala = abrirSala({ titulo: J.titulo, slot: J.slot, pausar: pausarSiJuega, alArmar: medir });
  // para las pruebas automáticas
  window.__juego = { get G() { return G; }, get C() { return C; }, get P() { return P; }, NIVELES, iniciar, siguiente: () => { $("yOvBrief").classList.add("hide"); siguiente(); }, revisar, alDia, bajarTarjeta, L, abrirNiveles: () => { P.unlocked = 10; } };
  window.__listo = true;
  return window.__juego;
}
