/* LIVIMA en 2D y en 3D: el selector que pasa de una versión a la otra y recuerda la última que se usó.
   Se carga en el mapa, la cartelera, las 19 estaciones 3D, los 19 simuladores 2D, las guías y los juegos. */
(function () {
  "use strict";
  var CLAVE = "livima_version", CARTELERA = "cartelera.html", MAPA = "index.html";
  // estación 3D: [simulador 2D, grado]
  var PAREJAS = {
    "01-colegio-oculto": ["01-mapa-de-color-colegio-oculto", "g6"],
    "02-espejos-vivos": ["02-lienzo-simetria-espejos-vivos", "g6"],
    "03-baldosas-de-mi-tierra": ["03-mosaico-baldosas-de-mi-tierra", "g6"],
    "04-tejedor-de-pintas": ["04-tejedor-de-pintas-hilo-de-los-zenu", "g6"],
    "05-detector-de-simetrias": ["05-detector-de-simetrias", "g6"],
    "06-bosque-infinito": ["06-arbol-fractal-bosque-infinito", "g6"],
    "07-jardin-de-las-espirales": ["07-el-jardin-de-las-espirales", "g6"],
    "01-a-escala-humana": ["01-a-escala-humana", "g8"],
    "02-el-patio-de-tales": ["02-el-patio-de-tales", "g8"],
    "03-el-rectangulo-de-oro": ["03-el-rectangulo-de-oro", "g8"],
    "04-telar-de-la-trenza-exacta": ["04-telar-de-la-trenza-exacta", "g8"],
    "05-la-cocina-del-sinu": ["05-la-cocina-del-sinu", "g8"],
    "06-el-compas-del-porro": ["06-el-compas-del-porro", "g8"],
    "01-agrimensor-virtual": ["01-agrimensor-virtual", "g10"],
    "02-el-roseton-del-giro": ["02-el-roseton-del-giro", "g10"],
    "03-constructor-de-ondas": ["03-constructor-de-ondas", "g10"],
    "04-el-pulso-del-calor": ["04-el-pulso-del-calor", "g10"],
    "05-la-ciudad-en-colores": ["05-la-ciudad-en-colores", "g10"],
    "06-monteria-en-cifras": ["06-monteria-en-cifras", "g10"]
  };

  function leer() { try { return localStorage.getItem(CLAVE); } catch (error) { return null; } }   // sin memoria (modo privado) se queda en 3D
  function recordar(v) { try { localStorage.setItem(CLAVE, v); } catch (error) { console.warn("LIVIMA: no se pudo recordar la versión", error); } }

  var archivo = location.pathname.split("/").pop() || MAPA, base = archivo.replace(/\.html$/, "");
  var parte = (base.match(/-(3d|guia|juego)$/) || [])[1], raiz = base.replace(/-(3d|guia|juego)$/, "");
  var clase = archivo === MAPA ? "mapa" : archivo === CARTELERA ? "cartelera" : parte || "simulador";
  var estacion = clase === "simulador" ? Object.keys(PAREJAS).filter(function (k) { return PAREJAS[k][0] === base; })[0] : raiz;

  // la app abre donde se dejó: si fue en 2D, el mapa cede el paso a la cartelera antes de cargar el 3D
  if (clase === "mapa" && leer() === "2d" && !/[?&]version=3d/.test(location.search)) { location.replace(CARTELERA + location.hash); return; }
  if (clase === "mapa" || clase === "3d") recordar("3d");
  if (clase === "cartelera" || clase === "simulador") recordar("2d");

  var CSS = ".cambio-v{display:inline-flex;flex:none;padding:3px;border-radius:999px;background:#fffffff2;border:1.5px solid #1B3A6B;font:800 15px/1 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}" +
    ".cambio-v>*{min-width:42px;min-height:38px;padding:0 10px;display:inline-flex;align-items:center;justify-content:center;border-radius:999px;color:#1B3A6B;text-decoration:none;position:relative}" +
    ".cambio-v>a::after{content:'';position:absolute;inset:-5px -4px}.cambio-v>span{background:#1B3A6B;color:#fff}" +
    ".cambio-v>a:focus-visible,.volver-v:focus-visible,.hud .a-2d:focus-visible{outline:3px solid #D9701A;outline-offset:2px}" +
    ".barra-v{position:absolute;z-index:6;top:calc(14px + env(safe-area-inset-top,0px));left:12px;right:12px;display:flex;justify-content:space-between;align-items:center;pointer-events:none}.barra-v>*{pointer-events:auto}" +
    ".cambio-v.fijo{position:fixed;z-index:30;top:calc(16px + env(safe-area-inset-top,0px));right:max(12px,env(safe-area-inset-right,0px));box-shadow:0 2px 10px #0A1E3C55}@media(min-width:760px){header.barra{padding-right:132px}}" +
    ".volver-v{min-height:44px;padding:0 14px;display:inline-flex;align-items:center;border-radius:999px;background:#fffffff2;border:1.5px solid #1B3A6B;color:#1B3A6B;font:700 15px/1 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;text-decoration:none}" +
    ".hud .a-2d{margin-left:auto;flex:none;min-height:44px;padding:0 13px;display:inline-flex;align-items:center;border-radius:999px;background:#1B3A6B;color:#fff;font:800 14px/1 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;text-decoration:none}" +
    ".hud .a-2d~*,.hud .engrane~.a-2d{margin-left:0}.a-2d .v-largo{margin-right:.3em}" +
    "@media(max-width:759px){.a-2d .v-largo,.volver .v-largo{display:none}.hud .mision{flex:1 1 0;min-width:0;max-width:none}}" +
    "@media(max-width:350px){.hud .a-2d{padding:0 10px}.hud .volver{padding:6px 9px}.mision-txt small{display:none}}" +
    "@media print{.barra-v,.cambio-v,.a-2d{display:none!important}}";

  function nodo(tipo, clases, texto) { var e = document.createElement(tipo); if (clases) e.className = clases; if (texto) e.textContent = texto; return e; }
  function selector(actual, destino) {
    var g = nodo("div", "cambio-v"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "Versión de LIVIMA");
    ["2D", "3D"].forEach(function (v) {
      var es = v.toLowerCase() === actual, e = nodo(es ? "span" : "a", "", v);
      if (es) e.setAttribute("aria-current", "true");
      else { e.setAttribute("aria-label", "Cambiar a la versión " + v); e.href = destino(); ["pointerdown", "focus", "click"].forEach(function (t) { e.addEventListener(t, function () { e.href = destino(); }); }); }
      g.append(e);
    });
    return g;
  }
  // de la 2D a la 3D se pide el mapa de forma explícita, para que no devuelva a la cartelera
  function haciaMapa() { var tab = document.querySelector('.grado-btn[aria-pressed="true"]'); return MAPA + "?version=3d#" + (tab ? tab.id.replace("tab-", "") : "g6"); }

  function armar() {
    var estilo = nodo("style"); estilo.textContent = CSS; document.head.append(estilo);
    if (clase === "mapa") {
      document.querySelector("header.barra").append(selector("3d", function () {
        var b = document.querySelector('.grados-mapa [aria-pressed="true"],.grados [aria-pressed="true"]'), g = b && (b.textContent.match(/\d+/) || [])[0];
        return CARTELERA + (g ? "#g" + g : location.hash);
      }));
    } else if (clase === "cartelera") {
      var fijo = selector("2d", haciaMapa); fijo.classList.add("fijo"); document.body.append(fijo);   // se llega ya desplazado a la ruta del grado: por eso queda siempre a la vista
    } else if (clase === "simulador" && estacion) {
      var barra = nodo("div", "barra-v"), volver = nodo("a", "volver-v", "‹ Volver"); volver.href = CARTELERA + "#" + PAREJAS[estacion][1]; volver.setAttribute("aria-label", "Volver a las expediciones");
      barra.append(volver, selector("2d", function () { return estacion + (/^#(juego|guia)$/.test(location.hash) ? "-" + location.hash.slice(1) : "-3d") + ".html"; }));
      document.body.append(barra);
    } else if (clase === "3d" && PAREJAS[estacion]) {
      var v = document.querySelector(".hud .volver"), a = nodo("a", "a-2d"); a.href = PAREJAS[estacion][0] + ".html"; a.setAttribute("aria-label", "Cambiar a la versión 2D de esta expedición");
      a.append(nodo("span", "v-largo", "Ver en"), "2D"); v.before(a);
      if (!v.querySelector("span")) { v.setAttribute("aria-label", "Volver a la ronda"); v.textContent = "Volver"; v.append(nodo("span", "v-largo", "\u00a0a la ronda")); }
    } else if ((clase === "juego" || clase === "guia") && leer() === "2d" && PAREJAS[estacion]) {
      // quien viene de la 2D regresa a la 2D
      document.querySelectorAll('a[href*="-3d.html"]').forEach(function (e) { e.setAttribute("href", PAREJAS[estacion][0] + ".html"); if (/^Volver/.test(e.textContent.trim())) e.textContent = "Volver al simulador"; });
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", armar); else armar();
})();
