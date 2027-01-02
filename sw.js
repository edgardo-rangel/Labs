// Service Worker de LIVIMA
// Estrategia: el "cascaron" (index + manifest + iconos) se descarga de una vez al instalar.
// Cada simulador se guarda en cache la primera vez que un estudiante lo abre (no se
// fuerza la descarga de los 19 de entrada, para no pesar el primer uso). Con internet
// siempre se descarga la version mas reciente; sin internet se usa la copia guardada.

const CACHE_NAME = "livima-v136";

const APP_SHELL = [
  "./",
  "./index.html",
  "./version.js",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
];

// Lista de los 19 simuladores, para que el navegador pueda distinguirlos de
// otro tipo de peticiones (imagenes externas, fuentes, etc.) y aplicarles la
// estrategia de cache-primero-luego-actualiza.
const SIMULADORES = [
  "cartelera.html",
  "01-mapa-de-color-colegio-oculto.html",
  "01-colegio-oculto-3d.html",
  "01-colegio-oculto-juego.html",
  "01-colegio-oculto-guia.html",
  "02-lienzo-simetria-espejos-vivos.html",
  "02-espejos-vivos-3d.html",
  "02-espejos-vivos-juego.html",
  "02-espejos-vivos-guia.html",
  "3d/livima3d.js",
  "3d/atmosfera.js",
  "3d/calidad.js",
  "3d/materiales.js",
  "3d/repetidos.js",
  "3d/dedos.js", "3d/paneles.js", "3d/mapa.js", "3d/mapa.css", "3d/cruces.js",
  "3d/fisica.js",
  "3d/sonido.js",
  "3d/accesos.js",
  "3d/paneles.css",
  "3d/piezas.js",
  "3d/rincon.js",
  "3d/mision.js",
  "3d/sala-arcade.js",
  "3d/libro.js",
  "3d/estacion.css",
  "3d/sala.css",
  "3d/libro.css",
  "3d/three.addons.min.js",
  "3d/three.core.min.js",
  "3d/three.module.min.js",
  "3d/mati.webp",
  "3d/yine.webp",
  "3d/ronda.js",
  "3d/centro.js",
  "3d/fluidez.js",
  "3d/juego10.js",
  "3d/pista.js",
  "3d/juego10.css",
  "3d/panel-juego.css",
  "3d/arte-cara.webp",
  "3d/gente.js",
  "3d/movimiento.js",
  "3d/fibo.js",
  "3d/guias.js",
  "3d/humano.js", "3d/falda.js",
  "3d/cuerpos/mati.bin", "3d/cuerpos/mati-ligera.bin",
  "3d/cuerpos/yine.bin", "3d/cuerpos/yine-ligera.bin",
  "3d/cuerpos/arte.bin", "3d/cuerpos/arte-ligera.bin",
  "3d/cabezas.js",
  "3d/arte.webp",
  "03-mosaico-baldosas-de-mi-tierra.html",
  "03-baldosas-de-mi-tierra-3d.html",
  "03-baldosas-de-mi-tierra-juego.html",
  "03-baldosas-de-mi-tierra-guia.html",
  "04-tejedor-de-pintas-hilo-de-los-zenu.html",
  "04-tejedor-de-pintas-3d.html",
  "04-tejedor-de-pintas-juego.html",
  "04-tejedor-de-pintas-guia.html",
  "05-detector-de-simetrias.html",
  "05-detector-de-simetrias-3d.html",
  "05-detector-de-simetrias-juego.html",
  "05-detector-de-simetrias-guia.html",
  "06-arbol-fractal-bosque-infinito.html",
  "06-bosque-infinito-3d.html",
  "06-bosque-infinito-juego.html",
  "06-bosque-infinito-guia.html",
  "07-el-jardin-de-las-espirales.html",
  "07-jardin-de-las-espirales-3d.html",
  "07-jardin-de-las-espirales-juego.html",
  "07-jardin-de-las-espirales-guia.html",
  "07-jardin-piezas.js",
  "01-a-escala-humana.html",
  "01-a-escala-humana-3d.html",
  "01-a-escala-humana-juego.html",
  "01-a-escala-humana-guia.html",
  "02-el-patio-de-tales.html",
  "02-el-patio-de-tales-3d.html",
  "02-el-patio-de-tales-juego.html",
  "02-el-patio-de-tales-guia.html",
  "03-el-rectangulo-de-oro.html",
  "03-el-rectangulo-de-oro-3d.html",
  "03-el-rectangulo-de-oro-juego.html",
  "03-el-rectangulo-de-oro-guia.html",
  "04-telar-de-la-trenza-exacta.html",
  "04-telar-de-la-trenza-exacta-3d.html",
  "04-telar-de-la-trenza-exacta-juego.html",
  "04-telar-de-la-trenza-exacta-guia.html",
  "05-la-cocina-del-sinu.html",
  "05-la-cocina-del-sinu-3d.html",
  "05-la-cocina-del-sinu-juego.html",
  "05-la-cocina-del-sinu-guia.html",
  "06-el-compas-del-porro.html",
  "06-el-compas-del-porro-3d.html",
  "06-el-compas-del-porro-juego.html",
  "06-el-compas-del-porro-guia.html",
  "3d/porro-audio.js",
  "01-agrimensor-virtual.html",
  "01-agrimensor-virtual-3d.html",
  "01-agrimensor-virtual-juego.html",
  "01-agrimensor-virtual-guia.html",
  "02-el-roseton-del-giro.html",
  "02-el-roseton-del-giro-3d.html",
  "02-el-roseton-del-giro-juego.html",
  "02-el-roseton-del-giro-guia.html",
  "03-constructor-de-ondas.html",
  "03-constructor-de-ondas-3d.html",
  "03-constructor-de-ondas-juego.html",
  "03-constructor-de-ondas-guia.html",
  "04-el-pulso-del-calor.html",
  "04-el-pulso-del-calor-3d.html",
  "04-el-pulso-del-calor-juego.html",
  "04-el-pulso-del-calor-guia.html",
  "05-la-ciudad-en-colores.html",
  "05-la-ciudad-en-colores-3d.html",
  "05-la-ciudad-en-colores-juego.html",
  "05-la-ciudad-en-colores-guia.html",
  "06-monteria-en-cifras.html",
  "06-monteria-en-cifras-3d.html",
  "06-monteria-en-cifras-juego.html",
  "06-monteria-en-cifras-guia.html",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      // la portada 2D se guarda aparte: si falla la descarga, la app igual se instala
      cache.add("./cartelera.html").catch((error) => console.warn("LIVIMA: la portada 2D se guardara al abrirla", error));
      return cache.addAll(APP_SHELL);
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(
        names
          .filter((n) => n !== CACHE_NAME)
          .map((n) => caches.delete(n))
      )
    )
  );
  self.clients.claim();
});

function esCascaron(pathname) {
  return (
    pathname === "/" ||
    pathname.endsWith("/index.html") ||
    pathname.endsWith("/version.js") ||
    pathname.endsWith("/manifest.json") ||
    pathname.endsWith("/icon-192.png") ||
    pathname.endsWith("/icon-512.png") ||
    pathname.endsWith("/icon-maskable-512.png")
  );
}

function esSimulador(pathname) {
  return SIMULADORES.some((f) => pathname.endsWith("/" + f));
}

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return; // no tocar peticiones externas
  if (event.request.method !== "GET") return;

  // cascaron de la app: red primero (asi el index siempre llega actualizado).
  // "no-cache" obliga a preguntarle a GitHub si hay version nueva, sin esperar los 10 minutos de su cache.
  // y, si no hay internet, se usa la copia guardada.
  if (esCascaron(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        fetch(new Request(event.request.url, { cache: "no-cache", credentials: "same-origin" }))
          .then((response) => {
            if (response && response.ok) cache.put(event.request, response.clone());
            return response;
          })
          .catch(() => cache.match(event.request, { ignoreSearch: true }))
      )
    );
    return;
  }

  // simuladores: red primero, para que siempre se vea la version mas reciente
  // que se haya subido. La copia guardada solo se usa si no hay internet.
  if (esSimulador(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        fetch(new Request(event.request.url, { cache: "no-cache", credentials: "same-origin" }))
          .then((response) => {
            if (response && response.ok) cache.put(event.request, response.clone());
            return response;
          })
          .catch(() => cache.match(event.request, { ignoreSearch: true }))
      )
    );
  }
});

// Mensajes desde el index:
//  "estado"        responde cuantos simuladores ya estan guardados en este equipo
//  "descargar-todo" descarga los que falten y va avisando el progreso
self.addEventListener("message", (event) => {
  const data = event.data || {};
  const cliente = event.source;
  const avisar = (msg) => { if (cliente) cliente.postMessage(msg); };
  if (data.tipo === "estado") {
    event.waitUntil(
      caches.open(CACHE_NAME).then((cache) =>
        Promise.all(SIMULADORES.map((f) => cache.match(new URL(f, self.registration.scope).href)))
      ).then((r) => avisar({ tipo: "estado", guardados: r.filter(Boolean).length, total: SIMULADORES.length }))
    );
  }
  if (data.tipo === "descargar-todo") {
    event.waitUntil((async () => {
      const cache = await caches.open(CACHE_NAME);
      await cache.addAll(APP_SHELL).catch(() => {});
      let listos = 0, fallos = 0;
      for (const f of SIMULADORES) {
        const url = new URL(f, self.registration.scope).href;
        try {
          const resp = await fetch(url, { cache: "reload" });
          if (!resp.ok) throw new Error(resp.status);
          await cache.put(url, resp);
          listos++;
        } catch (e) { fallos++; }
        avisar({ tipo: "progreso", listos, fallos, total: SIMULADORES.length });
      }
      avisar({ tipo: "fin", listos, fallos, total: SIMULADORES.length });
    })());
  }
});
