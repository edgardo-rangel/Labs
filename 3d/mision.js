// Lo que guía al estudiante en todas las estaciones: la misión siempre visible, las etapas de cada tablero en el celular
// y la predicción antes de ver el resultado. Cada estación dice sus pasos; aquí se dibujan, se guardan y se revisan.
const LATIDO_MS = 600;
const angosta = () => matchMedia("(max-width: 759px)").matches;
const leer = clave => { try { return JSON.parse(localStorage.getItem(clave) || "null"); } catch (error) { return null; } };
const guardar = (clave, valor) => { try { localStorage.setItem(clave, JSON.stringify(valor)); } catch (error) { /* la estación ya avisa que este navegador no guarda */ } };
const latidos = new Set();
setInterval(() => { if (!document.hidden) latidos.forEach(f => f()); }, LATIDO_MS);
// para lo que una estación quiera revisar cada tanto sin tocar sus controles
export const cadaLatido = f => { latidos.add(f); };
// al abrir un tablero: la pregunta aparece antes de que la cámara mida cuánto espacio queda libre
export const latir = () => latidos.forEach(f => f());

/* ---------- la misión ----------
   clave: con qué nombre se guarda; insignia: lo que se gana al final
   pasos: [{ texto, ayuda, hecho: () => boolean, ir: () => void, boton }]; un paso cumplido queda cumplido */
export function crearMision({ clave, insignia, pasos }) {
  const CLAVE = clave + "_mision", hechos = new Set((leer(CLAVE) || []).filter(i => i < pasos.length));
  const caja = document.createElement("div"); caja.className = "mision"; caja.innerHTML =
    `<button type="button" class="mision-ficha" aria-expanded="false" aria-controls="misionLista"><span class="mision-aro" aria-hidden="true"></span><span class="mision-txt"><small></small><b></b></span></button>
     <div class="mision-lista" id="misionLista" hidden></div>`;
  document.querySelector(".hud").prepend(caja);
  const ficha = caja.querySelector(".mision-ficha"), lista = caja.querySelector(".mision-lista"), chico = ficha.querySelector("small"), grande = ficha.querySelector("b"), aro = ficha.querySelector(".mision-aro");
  const actual = () => pasos.findIndex((_, i) => !hechos.has(i));
  let abierta = false;
  function pintar() {
    const k = actual(), n = pasos.length;
    chico.textContent = k < 0 ? "Misión cumplida" : `Paso ${k + 1} de ${n}`; grande.textContent = k < 0 ? insignia : pasos[k].texto;
    aro.style.setProperty("--van", hechos.size / n); aro.textContent = k < 0 ? "✓" : k + 1; caja.classList.toggle("lista", k < 0);
    ficha.setAttribute("aria-expanded", String(abierta)); lista.hidden = !abierta; if (!abierta) return;
    lista.replaceChildren(...pasos.map((p, i) => {
      const fila = document.createElement("div"); fila.className = "mision-paso" + (hechos.has(i) ? " hecho" : i === k ? " ahora" : "");
      fila.innerHTML = `<span aria-hidden="true">${hechos.has(i) ? "✓" : i + 1}</span><p><b>${p.texto}</b>${i === k && p.ayuda ? `<br>${p.ayuda}` : ""}</p>`;
      if (p.ir && (i === k || hechos.has(i))) { const b = document.createElement("button"); b.type = "button"; b.className = "btn"; b.textContent = p.boton || "Ir"; b.onclick = () => { cerrar(); p.ir(); }; fila.append(b); }
      return fila;
    }));
    const pie = document.createElement("p"); pie.className = "mision-pie"; pie.innerHTML = k < 0 ? `Ganaste la insignia <b>${insignia}</b>.` : `Al terminar ganas la insignia <b>${insignia}</b>. Puedes hacer los pasos en otro orden.`; lista.append(pie);
  }
  const cerrar = () => { abierta = false; pintar(); };
  ficha.onclick = () => { abierta = !abierta; pintar(); };
  document.addEventListener("pointerdown", e => { if (abierta && !caja.contains(e.target)) cerrar(); });
  function revisar() {
    let nuevo = false; pasos.forEach((p, i) => { if (hechos.has(i)) return; let ok = false; try { ok = !!p.hecho(); } catch (error) { console.warn("LIVIMA: no se pudo revisar el paso", i + 1, error); } if (ok) { hechos.add(i); nuevo = true; } });
    if (!nuevo) return; guardar(CLAVE, [...hechos]); pintar(); ficha.classList.remove("salta"); void ficha.offsetWidth; ficha.classList.add("salta");
  }
  latidos.add(revisar); revisar(); pintar();
  // con el registro del juego o el atril abiertos, la misión no estorba
  const quitar = ["registro", "panelGuia"].map(id => document.getElementById(id)).filter(Boolean);
  if (quitar.length) latidos.add(() => { caja.hidden = quitar.some(q => !q.hidden); });
  const mision = { pasos, get hechos() { return [...hechos]; }, revisar }; window.__mision = mision;   // para las pruebas automáticas
  return mision;
}

/* ---------- etapas de un tablero ----------
   En el celular un tablero con muchos controles se abre por partes. etapas: [{ nombre, ver: [selectores] }]
   Lo que no esté en ninguna etapa se ve siempre. En pantalla ancha se ve todo, como antes. */
export function porEtapas(panel, etapas, { alCambiar = () => {}, inicial = 0 } = {}) {
  const p = typeof panel === "string" ? document.getElementById(panel) : panel; let k = inicial;
  const fila = document.createElement("div"); fila.className = "etapas"; fila.setAttribute("role", "group"); fila.setAttribute("aria-label", "Partes de este tablero"); p.prepend(fila);
  const de = etapas.map(e => e.ver.flatMap(s => [...p.querySelectorAll(s)])), todos = new Set(de.flat());
  function pintar(avisa) {
    const chica = angosta(); fila.hidden = !chica;
    todos.forEach(e => e.toggleAttribute("data-oculta", chica && !de[k].includes(e)));
    fila.replaceChildren(...etapas.map((e, i) => { const b = document.createElement("button"); b.type = "button"; b.textContent = e.nombre; b.setAttribute("aria-pressed", String(i === k)); b.onclick = () => ir(i); return b; }));
    if (avisa) { latidos.forEach(f => f()); requestAnimationFrame(() => alCambiar(k)); }   // primero se acomodan las preguntas, después se encuadra
  }
  function ir(i) { if (i === k) return; k = i; pintar(true); }
  addEventListener("resize", () => pintar(false)); pintar(false);
  return { ir, get actual() { return k; } };
}

/* ---------- predecir antes de ver ----------
   La pregunta tapa lo que delata la respuesta (tapar: selectores). Se puede responder o saltar, y al responder se compara.
   caso(): texto que cambia cuando hay algo nuevo que predecir. real(): la respuesta. acierta(dijo, real), comenta(dijo, real).
   despues: true deja la comparación para cuando la estación llame a revelar(), por ejemplo al terminar una animación */
export function pedirPrediccion({ panel, antesDe, pregunta, unidad = "", opciones = null, tapar = [], caso = () => "1", real, acierta, comenta, activa = () => true, despues = false, alResponder = () => {} }) {
  const p = typeof panel === "string" ? document.getElementById(panel) : panel, listos = new Set();
  const caja = document.createElement("form"); caja.className = "prediccion"; caja.setAttribute("aria-label", "Predicción");
  const ancla = antesDe ? p.querySelector(antesDe) : null; ancla ? ancla.before(caja) : p.prepend(caja);
  let ultimo = null, dijo = null, estado = "pide", respondidas = 0; const porCaso = new Map();   // lo dicho en cada caso, para volver a él
  const tapados = () => tapar.flatMap(s => [...document.querySelectorAll(s)]);
  function pintar() {
    const ver = activa(); caja.hidden = !ver; tapados().forEach(e => e.toggleAttribute("data-tapado", ver && estado !== "ya"));
    porCaso.set(ultimo, { estado, dijo }); if (!ver) return; caja.className = "prediccion " + estado;
    if (estado === "pide") {
      const q = typeof pregunta === "function" ? pregunta() : pregunta;
      caja.innerHTML = `<p><b>Antes de ver:</b> ${q}</p><div class="prediccion-fila"></div>`; const fila = caja.lastElementChild;
      if (opciones) (typeof opciones === "function" ? opciones() : opciones).forEach(o => { const b = document.createElement("button"); b.type = "button"; b.className = "opcion"; b.textContent = o.texto ?? o; b.onclick = () => responder(o.valor ?? o); fila.append(b); });
      else fila.innerHTML = `<label><input type="text" inputmode="decimal" autocomplete="off" aria-label="Mi predicción" placeholder="?"> ${unidad}</label><button class="opcion" type="submit">Esto creo</button>`;
      const s = document.createElement("button"); s.type = "button"; s.className = "saltar"; s.textContent = "Saltar"; s.onclick = () => { dijo = null; revelar(true); }; caja.append(s);
    } else if (estado === "espera") caja.innerHTML = `<p>Tu predicción: <b>${String(dijo).replace(".", ",")}${unidad ? " " + unidad : ""}</b>. Ahora compruébala.</p>`;
    else if (dijo === null) caja.hidden = true;
    else { const r = real(), ok = acierta ? acierta(dijo, r) : dijo === r; caja.classList.add(ok ? "bien" : "lejos"); caja.innerHTML = `<p>${comenta(dijo, r, ok)}</p>`; }
  }
  function responder(v) { dijo = v; respondidas++; alResponder(v); if (despues) { estado = "espera"; pintar(); } else revelar(); }
  function revelar(salto) { if (estado === "ya") return; if (!salto && estado === "pide" && despues) return; estado = "ya"; listos.add(ultimo); pintar(); requestAnimationFrame(() => dispatchEvent(new Event("resize"))); }   // el tablero cambió de alto: la estación vuelve a encuadrar
  caja.onsubmit = e => { e.preventDefault(); const v = parseFloat(caja.querySelector("input").value.replace(",", ".")); if (isFinite(v)) responder(v); else caja.querySelector("input").focus(); };
  caja.addEventListener("keydown", e => e.stopPropagation());
  let veia = null;
  function revisar() { const c = caso(), v = activa(); if (c !== ultimo) { ultimo = c; ({ estado, dijo } = porCaso.get(c) || { estado: listos.has(c) ? "ya" : "pide", dijo: null }); veia = v; pintar(); } else if (v !== veia) { veia = v; pintar(); } }
  latidos.add(revisar); revisar();
  return { revisar, revelar: () => { if (estado === "pide") { dijo = null; revelar(true); } else revelar(false); }, de: c => porCaso.get(c)?.dijo ?? null, get respondidas() { return respondidas; }, get estado() { return estado; }, get dijo() { return dijo; }, reiniciar() { listos.clear(); porCaso.clear(); ultimo = null; revisar(); } };
}

/* ---------- el globo no tapa el trabajo ----------
   Con un tablero abierto en el celular, la pista queda en dos renglones; al tocarla se lee entera */
{
  const globo = document.getElementById("globo"), panelLibre = document.getElementById("panelRecorrido");
  if (globo && panelLibre) {
    const mirar = () => document.body.classList.toggle("trabajando", panelLibre.hidden); new MutationObserver(mirar).observe(panelLibre, { attributes: true, attributeFilter: ["hidden"] }); mirar();
    const texto = document.getElementById("globoTexto"); new MutationObserver(() => globo.classList.remove("entero")).observe(texto, { childList: true, characterData: true, subtree: true });
    globo.addEventListener("click", e => { if (!e.target.closest(".cerrar")) globo.classList.toggle("entero"); });
  }
}
