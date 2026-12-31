// Mati, Yine y Arte de cuerpo entero, para el mapa y las estaciones: cuerpo humano base (MakeHuman, CC0) vestido y con pesos, animado con capturas de movimiento de CMU.
// Las cabezas son las aprobadas (3d/cabezas.js). La falda de Yine es tela simulada (falda.js); camisas y pantalones cayeron en Blender. Los archivos de 3d/cuerpos vienen en dos pesos: completo y ligero.
// guias.js pone el esqueleto guía (el de siempre, invisible) y movimiento.js lo anima; aquí el cuerpo nuevo lo sigue al montar en bicicleta, saltar y hacer gestos,
// y usa las capturas para esperar, caminar, correr y saludar.
import * as THREE from "three";
import { crearCabeza } from "./cabezas.js";
import { crearFalda } from "./falda.js";

const FPS = 30, PARPADEO_S = 0.17;

/* ---------- telas pintadas al abrir la página ---------- */
function lienzo(w, h, pintar, color = true) { const c = document.createElement("canvas"); c.width = w; c.height = h; pintar(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); if (color) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
// normales a partir de una altura: alto(u, v) con u y v de 0 a 1, que se repite sin costura
function relieve(n, alto, fuerza) {
  return lienzo(n, n, x => { const d = x.createImageData(n, n), A = (i, j) => alto(((i + n) % n) / n, ((j + n) % n) / n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = new THREE.Vector3((A(i - 1, j) - A(i + 1, j)) * fuerza, (A(i, j + 1) - A(i, j - 1)) * fuerza, 1).normalize(), k = (j * n + i) * 4; d.data[k] = v.x * 127 + 128; d.data[k + 1] = v.y * 127 + 128; d.data[k + 2] = v.z * 127 + 128; d.data[k + 3] = 255; } x.putImageData(d, 0, 0); }, false);
}
const TAU = Math.PI * 2;
const CARACTER = {
  // cabeza: cuánto sube sobre la articulación, para que se vea el cuello; cuello: ancho; brazo: cuánto se abre al saludar
  yine: { piel: "#CB7335", sube: 0.056, abre: -0.52, cuello: 1.2, cuelloZ: -0.007, rayas: "#1F8A9A", ropa: {} },
  mati: { piel: "#D67830", sube: 0.084, abre: -0.12, cuello: 1.18, cuelloZ: -0.012, rayas: "#2F5E6E", ropa: { insignia: "#2E7D45", pantalon: "#C0AB70", bolsillo: "#B7A165", zapato: "#7F7136", suela: "#DCD2B4", cordon: "#3E4229", correa: "#7E6A34" } },
  arte: { piel: "#C26A2E", sube: 0.088, abre: -0.12, cuello: 1.3, cuelloZ: -0.012, rayas: "#6B4FA8", ropa: { insignia: "#7B4FC0", pantalon: "#263A68", bolsillo: "#22335C", zapato: "#F3ECDF", suela: "#F4EEDF", cordon: "#FBF8F0", reborde: "#6B4FA8", correa: "#6E5630" } }
};
const pintarRayas = rayasC => lienzo(8, 512, (x, w, h) => { x.fillStyle = "#FBFAF5"; x.fillRect(0, 0, w, h); x.fillStyle = rayasC; for (const y of [0.875, 0.815]) x.fillRect(0, h * (1 - y), w, h * 0.028); });
// salpicaduras de pintura en el frente de la camisa de Arte: tres unidades de ancho y 3,6 de alto (unos 27 por 30 cm)
function pintarManchas(manchas) {
  const pintura = lienzo(512, 614, (x, w, h) => { x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); let s = 7; const az = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const golpe = (cx, cy, r, col) => { x.fillStyle = x.strokeStyle = col; x.lineCap = "round"; x.globalAlpha = 0.9; x.beginPath(); for (let k = 0; k <= 40; k++) { const a = k / 40 * TAU, q = r * (0.42 + 0.16 * Math.sin(a * 5 + 1) + 0.1 * Math.sin(a * 9)); x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.fill(); for (let k = 0; k < 22; k++) { const a = az() * TAU, l = r * (0.6 + az() * 0.75); x.globalAlpha = 0.55 + az() * 0.4; x.lineWidth = 1.5 + az() * 4; x.beginPath(); x.moveTo(cx + Math.cos(a) * r * 0.3, cy + Math.sin(a) * r * 0.3); x.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l); x.stroke(); x.beginPath(); x.arc(cx + Math.cos(a) * l, cy + Math.sin(a) * l, 2 + az() * 5, 0, 7); x.fill(); x.beginPath(); x.arc(cx + Math.cos(a) * l * 1.25, cy + Math.sin(a) * l * 1.25, 1 + az() * 3, 0, 7); x.fill(); } x.globalAlpha = 1; };
    golpe(165, 330, 78, "#7B55B5"); golpe(320, 350, 84, "#F08A3C"); golpe(395, 250, 26, "#9B72D8"); }); pintura.wrapS = pintura.wrapT = THREE.ClampToEdgeWrapping; pintura.repeat.set(1 / 3, 1 / 3.6); pintura.offset.set(0.5, -manchas / 3.6); return pintura;
}
function telas(rayasC, manchas, ligera) {
  if (ligera) return { rayas: pintarRayas(rayasC), pintura: manchas ? pintarManchas(manchas) : null };   // sin relieve de hilos: en un celular no se alcanza a ver
  const pique = relieve(64, (u, v) => Math.pow(Math.abs(Math.sin(u * TAU * 2) * Math.sin(v * TAU * 2 + (Math.floor(u * 4) % 2) * 1.57)), 0.6), 0.9); pique.repeat.set(9, 9);
  const sarga = relieve(64, (u, v) => 0.5 + 0.5 * Math.sin((u + v) * TAU * 4), 0.7); sarga.repeat.set(26, 11);
  const canale = relieve(64, u => Math.pow(Math.abs(Math.sin(u * TAU)), 0.7), 1.6); canale.repeat.set(20, 1);
  const lona = relieve(64, (u, v) => 0.5 + 0.25 * Math.sin(u * TAU * 8) + 0.25 * Math.sin(v * TAU * 8), 0.8); lona.repeat.set(1, 1);
  const rayas = pintarRayas(rayasC);
  const jean = relieve(64, (u, v) => 0.5 + 0.5 * Math.sin((u + v) * TAU * 6), 0.6); jean.repeat.set(5, 5);
  const pintura = manchas ? pintarManchas(manchas) : null;
  return { pique, sarga, canale, lona, rayas, jean, pintura };
}
function materiales(T, C, ligera) {
  const tela = (color, o = {}) => ligera ? new THREE.MeshStandardMaterial({ color, roughness: 0.86, vertexColors: true, side: o.side ?? THREE.DoubleSide, map: o.map || null }) : new THREE.MeshPhysicalMaterial({ color, roughness: 0.88, vertexColors: true, sheen: 0.4, sheenRoughness: 0.7, sheenColor: new THREE.Color(color).lerp(new THREE.Color("#fff"), 0.4), side: THREE.DoubleSide, ...o });
  const R = C.ropa, piel = new THREE.Color(C.piel), n = v => new THREE.Vector2(v, v);
  return {
    piel: new THREE.MeshPhysicalMaterial({ color: C.piel, vertexColors: true, roughness: 0.6, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color("#FFB37A"), emissive: piel.clone().multiplyScalar(0.5), emissiveIntensity: 0.16 }),
    camisa: tela("#FBF9F3", { map: T.pintura, normalMap: T.pique, normalScale: n(0.35) }), cuello: tela("#F3EFE4", { normalMap: T.canale, normalScale: n(0.25) }), boton: new THREE.MeshStandardMaterial({ color: "#D8D2C2", roughness: 0.3, vertexColors: true }),
    insignia: tela(R.insignia || "#2E7FC8", { side: THREE.FrontSide, roughness: 0.7 }), media: tela("#ffffff", { map: T.rayas, normalMap: T.canale, normalScale: n(0.55) }), pantaloneta: tela("#1D2E60"), falda: tela("#24386F", { normalMap: T.sarga, normalScale: n(0.3), sheen: 0.3 }),
    pretina: tela("#1B2C5A"), zapato: tela(R.zapato || "#302A3A", { roughness: 0.8 }), suela: new THREE.MeshStandardMaterial({ color: R.suela || "#EDE6D6", roughness: 0.75, vertexColors: true }), cordon: tela(R.cordon || "#F7F4EC"), reborde: tela(R.reborde || "#3A3346"),
    pantalon: tela(R.pantalon || "#24386F", { normalMap: T.jean, normalScale: n(0.35), sheen: 0.2 }), bolsillo: tela(R.bolsillo || "#24386F", { normalMap: T.jean, normalScale: n(0.35), sheen: 0.2 }), chaleco: tela("#8F8045", { normalMap: T.jean, normalScale: n(0.4), sheen: 0.2 }),
    broche: new THREE.MeshStandardMaterial({ color: "#C9A24A", metalness: 0.75, roughness: 0.35 }), cinturon: tela("#5E3B22", { roughness: 0.6, sheen: 0 }), panoleta: tela("#2E7D45", { sheen: 0.6 }),
    correa: tela(R.correa || "#8A6A38", { roughness: 0.75, sheen: 0.1 }), cuenta: new THREE.MeshPhysicalMaterial({ color: "#fff", vertexColors: true, roughness: 0.3, clearcoat: 0.5 })
  };
}

/* ---------- el archivo ---------- */
async function traer(url) {
  const r = await fetch(url); if (!r.ok) throw new Error("No llegó " + url + ": " + r.status);
  let b = await r.arrayBuffer(); { const i = new Uint8Array(b, 0, 2); if (i[0] === 0x1f && i[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); }   // vienen comprimidos; si el servidor ya los abrió, se leen tal cual
  const largo = new DataView(b).getUint32(0, true), info = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, largo))), base = 4 + largo;
  const leer = (T, o, n) => new T(b.slice(base + o, base + o + n * T.BYTES_PER_ELEMENT));
  info.piezas.forEach(q => { const p = leer(Uint16Array, q.p, q.v * 3), P = new Float32Array(q.v * 3); for (let i = 0; i < p.length; i++) { const k = i % 3; P[i] = q.lo[k] + p[i] / 65535 * (q.hi[k] - q.lo[k]); }
    const g = new THREE.BufferGeometry(), at = (n, a, k, norma = false) => g.setAttribute(n, new THREE.BufferAttribute(a, k, norma)); at("position", P, 3); at("normal", leer(Int8Array, q.nor, q.v * 3), 3, true); { const c = leer(Uint16Array, q.uv, q.v * 2), u = new Float32Array(q.v * 2); for (let i = 0; i < c.length; i++) u[i] = q.ul[i % 2] + c[i] / 65535 * (q.uh[i % 2] - q.ul[i % 2]); at("uv", u, 2); } at("color", leer(Uint8Array, q.c, q.v * 3), 3, true); at("skinIndex", leer(Uint8Array, q.h, q.v * 4), 4); at("skinWeight", leer(Uint8Array, q.w, q.v * 4), 4, true); g.setIndex(new THREE.BufferAttribute(leer(Uint16Array, q.f, q.i), 1)); q.geo = g; });
  const H = info.huesos.length; for (const c of Object.values(info.clips)) { c.q = leer(Int16Array, c.q, c.n * H * 4); c.r = leer(Float32Array, c.r, c.n * 3); }
  return info;
}

const PEDIDOS = new Map();
// el archivo se pide una vez por página; info trae los datos y las geometrías, que comparten todas las copias
export function pedirCuerpo(quien, ligera) {
  const n = quien + (ligera ? "-ligera" : ""); if (!PEDIDOS.has(n)) { const p = traer(new URL("./cuerpos/" + n + ".bin", import.meta.url).href); PEDIDOS.set(n, p); p.catch(() => PEDIDOS.delete(n)); } return PEDIDOS.get(n);
}

/* ---------- menos dibujos por cuadro ---------- */
// junta mallas del mismo grupo; el color pasa a los vértices. Lo pintado, lo transparente y lo que se mueve aparte queda suelto
const COMUN = {}, comun = clave => COMUN[clave] ||= clave === "metal" ? new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.32 }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: clave === "tela" ? THREE.DoubleSide : THREE.FrontSide });
function vestirGeo(m, matriz) {
  let g = m.geometry.clone(); if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); for (const k of Object.keys(g.attributes)) if (!["position", "normal"].includes(k)) g.deleteAttribute(k); g.morphAttributes = {};
  const c = m.material.color, n = g.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; } g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.applyMatrix4(matriz); return g;
}
function juntar(grupo, aparte, unir) {
  const montones = new Map(), inv = new THREE.Matrix4(), M = new THREE.Matrix4(); grupo.updateMatrixWorld(true); inv.copy(grupo.matrixWorld).invert();
  const ver = o => { for (const h of [...o.children]) { if (aparte.has(h)) { juntar(h, aparte, unir); grupo.updateMatrixWorld(true); continue; } ver(h); if (!h.isMesh || Array.isArray(h.material) || h.material.map || h.material.transparent) continue; const k = h.material.metalness > 0.4 ? "metal" : h.material.side === THREE.DoubleSide ? "tela" : "liso"; if (!montones.has(k)) montones.set(k, []); montones.get(k).push(h); } };
  ver(grupo);
  for (const [k, L] of montones) { if (L.length < 2) continue; const geo = unir(L.map(m => vestirGeo(m, M.multiplyMatrices(inv, m.matrixWorld)))); if (!geo) continue; const n = new THREE.Mesh(geo, comun(k)); n.castShadow = n.receiveShadow = true; L.forEach(m => m.removeFromParent()); grupo.add(n); }
}

/* ---------- del esqueleto guía al cuerpo ---------- */
// en el guía cada brazo y cada pierna cuelgan derechos; en el cuerpo nuevo reposan un poco abiertos. Por hueso, un giro fijo lleva de uno a otro
const marco = (d, h) => { d = d.clone().normalize(); h = h.clone().addScaledVector(d, -h.dot(d)).normalize(); return new THREE.Matrix4().makeBasis(d, h, new THREE.Vector3().crossVectors(d, h)); };
function calces(en) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), ABAJO = V(0, -1, 0), Q = {}, calza = (a, b) => new THREE.Quaternion().setFromRotationMatrix(a.multiply(b.transpose())), menos = (a, b) => en(a).clone().sub(en(b));
  for (const [l, x] of [["I", 1], ["D", -1]]) {
    Q["muslo" + l] = calza(marco(ABAJO, V(1, 0, 0)), marco(menos("rodilla" + l, "muslo" + l), V(1, 0, 0))); Q["rodilla" + l] = calza(marco(ABAJO, V(1, 0, 0)), marco(menos("tobillo" + l, "rodilla" + l), V(1, 0, 0)));
    const pie = menos("punta" + l, "tobillo" + l).setY(0); Q["tobillo" + l] = Q["punta" + l] = calza(marco(V(0, 0, 1), V(0, 1, 0)), marco(pie, V(0, 1, 0)));
    const br = menos("codo" + l, "brazo" + l), an = menos("mano" + l, "codo" + l), eje = V(0, 0, 0).crossVectors(br, an); Q["brazo" + l] = calza(marco(ABAJO, V(-1, 0, 0)), marco(br, eje)); Q["codo" + l] = Q["giro" + l] = calza(marco(ABAJO, V(-1, 0, 0)), marco(an, eje));
    const pal = V(0, 0, 0).crossVectors(menos("dedo21" + l, "mano" + l), menos("dedo51" + l, "mano" + l)).multiplyScalar(-x); Q["mano" + l] = calza(marco(ABAJO, V(-x, 0, 0)), marco(menos("dedo31" + l, "mano" + l), pal));
  }
  return Q;
}
// medidas del cuerpo que necesita el esqueleto guía, para que los pies lleguen a los pedales y las manos al manubrio
export function medidas(info) {
  const en = n => new THREE.Vector3(...info.pos[info.huesos.indexOf(n)]), largo = (a, b) => en(a).distanceTo(en(b)), m = en("musloI"), b = en("brazoI");
  return { cadera: m.y + 0.02, muslo: m.x, pierna: largo("musloI", "rodillaI"), canilla: largo("rodillaI", "tobilloI"), torso: b.y - 0.44, hombro: b.x, brazo: largo("brazoI", "codoI"), antebrazo: largo("codoI", "manoI"), cabeza: en("cabeza").y };
}

const VEL_CAMINA = [1.95, 2.75], PIERNAS = /^(muslo|rodilla|tobillo|punta)/, FUNDIDO_S = 0.35;
export function crearHumano(info, R, { unir, ligera = false }) {
  const quien = info.quien, C = CARACTER[quien], raiz = new THREE.Group(), T = telas(C.rayas, quien === "arte" ? (info.cintura - 0.17) * 12 : 0, ligera), M = materiales(T, C, ligera), V = (x, y, z) => new THREE.Vector3(x, y, z), POS = info.pos.map(p => V(...p));
  const huesos = info.huesos.map((n, i) => { const b = new THREE.Bone(); b.name = n; const p = info.padres[i]; b.position.copy(POS[i]); if (p !== null) b.position.sub(POS[p]); return b; }); huesos.forEach((b, i) => { const p = info.padres[i]; (p === null ? raiz : huesos[p]).add(b); });
  const IND = Object.fromEntries(info.huesos.map((n, i) => [n, i])), H = n => huesos[IND[n]], enReposo = n => POS[IND[n]]; raiz.updateMatrixWorld(true);
  const esqueleto = new THREE.Skeleton(huesos), poner = (geo, mat, n) => { const m = new THREE.SkinnedMesh(geo, mat); m.name = n; m.bind(esqueleto, new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; raiz.add(m); return m; };
  if (ligera) { // en el celular la ropa lisa es una sola malla, con el color en los vértices
    const sola = q => q.n === "piel" || q.n === "media" || (q.n === "camisa" && T.pintura), lisas = info.piezas.filter(q => !sola(q)); info.piezas.filter(sola).forEach(q => poner(q.geo, M[q.n], q.n));
    if (!info.lisa) info.lisa = unir(lisas.map(q => { const g = q.geo.clone(), c = M[q.n].color, a = g.attributes.color, n = a.count, col = new Uint16Array(n * 3); for (let i = 0; i < n; i++) { col[i * 3] = c.r * a.getX(i) * 65535; col[i * 3 + 1] = c.g * a.getY(i) * 65535; col[i * 3 + 2] = c.b * a.getZ(i) * 65535; } g.setAttribute("color", new THREE.BufferAttribute(col, 3, true)); return g; }));
    poner(info.lisa, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, side: THREE.DoubleSide }), "ropa");
  } else info.piezas.forEach(q => poner(q.geo, M[q.n], q.n));
  // algo que cuelga de un hueso, puesto en coordenadas del cuerpo en reposo
  const colgar = (hueso, o, x, y, z) => { const p = enReposo(hueso); o.position.set(x - p.x, y - p.y, z - p.z); H(hueso).add(o); return o; };
  const cabeza = crearCabeza(THREE, quien, { ligera }); colgar("cabeza", cabeza.raiz, 0, enReposo("cabeza").y + C.sube, enReposo("cabeza").z - 0.012);
  { const c = cabeza.raiz.getObjectByName("cuello"); c.position.z = C.cuelloZ; c.scale.set(C.cuello, 1, C.cuello); }   // cuello del ancho del cuerpo real
  const falda = quien !== "yine" ? null : crearFalda(THREE, { info, huesos: H, enReposo, material: M.falda, raiz, ligera }); if (falda) raiz.add(falda.malla);   // sus puntos ya están en el mundo: del grupo solo toma si se ve o no
  const cosas = armarUtiles(info, { colgar, H, V, unir, T, enReposo, raiz }); { const aparte = new Set(cosas.grupos); raiz.updateMatrixWorld(true); for (const g of cosas.raices) juntar(g, aparte, unir); }

  /* ---------- capturas ---------- */
  const N = huesos.length, CL = info.clips, qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qC = new THREE.Quaternion(), rA = V(0, 0, 0), rB = V(0, 0, 0), local = huesos.map(() => new THREE.Quaternion()), donde = V(0, 0, 0);
  const suave = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const leer = (c, b, i, j, k, q) => { const a = (i * N + b) * 4, d = (j * N + b) * 4; q.set(c.q[a], c.q[a + 1], c.q[a + 2], c.q[a + 3]).normalize(); qB.set(c.q[d], c.q[d + 1], c.q[d + 2], c.q[d + 3]).normalize(); return q.slerp(qB, k); };
  const cuadro = (c, t, unaVez) => { const f = t * FPS, i = Math.floor(f); return unaVez ? [Math.min(c.n - 1, i), Math.min(c.n - 1, i + 1), f - i] : [i % c.n, (i + 1) % c.n, f - i]; };
  function sumar(c, t, e) { const [i, j, k] = cuadro(c, t); for (let b = 0; b < N; b++) { leer(c, b, i, j, k, qA); if (e >= 1) local[b].copy(qA); else local[b].slerp(qA, e); } rA.fromArray(c.r, i * 3).lerp(rB.fromArray(c.r, j * 3), k); if (e >= 1) donde.copy(rA); else donde.lerp(rA, e); }
  // el saludo solo usa la captura en el tronco alto, la cabeza y el brazo derecho: las piernas siguen con lo suyo
  const DE_SALUDO = { pecho: 0.35, cuello: 0.6, cabeza: 0.6 }, saluda = info.huesos.map(n => DE_SALUDO[n] || (/D$/.test(n) && /^(clavicula|brazo|codo|giro|mano|dedo)/.test(n) ? 1 : 0));
  // la mano que lleva la lupa, el lápiz o el pincel va cerrada
  const puno = Object.entries(info.puno || {}).map(([n, q]) => [IND[n], new THREE.Quaternion(...q).normalize()]), esPierna = info.huesos.map(n => PIERNAS.test(n)), esDedo = info.huesos.map(n => n.startsWith("dedo"));

  /* ---------- seguir al esqueleto guía ---------- */
  const Q = calces(enReposo), G = huesos.map(() => new THREE.Quaternion()), uno = new THREE.Quaternion(), gC = new THREE.Quaternion(), gT = new THREE.Quaternion(), gH = new THREE.Quaternion(), pasoHueso = {};
  const desde = V(enReposo("cadera").x, enReposo("cadera").y - medidas(info).cadera, enReposo("cadera").z);
  function leerGuia() {
    gC.copy(R.cadera.quaternion); gT.copy(gC).multiply(R.torso.quaternion); gH.copy(gT).multiply(R.cabeza.quaternion);
    const pon = (n, q) => G[IND[n]].copy(q); pon("cadera", gC); G[IND.cintura].copy(gC).slerp(gT, 0.5); pon("pecho", gT); G[IND.cuello].copy(gT).slerp(gH, 0.4); pon("cabeza", gH);
    for (const [l, b, p] of [["I", R.bI, R.pI], ["D", R.bD, R.pD]]) {
      pon("clavicula" + l, gT); qA.copy(gT).multiply(b.hombro.quaternion); G[IND["brazo" + l]].copy(qA).multiply(Q["brazo" + l]); qA.multiply(b.codo.quaternion); G[IND["codo" + l]].copy(qA).multiply(Q["codo" + l]); G[IND["giro" + l]].copy(G[IND["codo" + l]]); qA.multiply(b.mano.quaternion); G[IND["mano" + l]].copy(qA).multiply(Q["mano" + l]);
      qA.copy(gC).multiply(p.muslo.quaternion); G[IND["muslo" + l]].copy(qA).multiply(Q["muslo" + l]); qA.multiply(p.rodilla.quaternion); G[IND["rodilla" + l]].copy(qA).multiply(Q["rodilla" + l]); qA.multiply(p.tobillo.quaternion); G[IND["tobillo" + l]].copy(qA).multiply(Q["tobillo" + l]); if (p.punta) qA.multiply(p.punta.quaternion); G[IND["punta" + l]].copy(qA).multiply(Q["punta" + l]);
    }
  }
  const deGuia = b => { const p = info.padres[b]; return p === null ? qC.copy(G[b]) : qC.copy(G[p]).invert().multiply(G[b]); };

  let fase = 0, reloj = Math.random() * 5, anda = 0, vel = 0, tSaludo = -1, wSaludo = 0, wTodo = 0, wPies = 0, wAlto = 0, wMira = 1, hasta = 0; const acercar = (v, m, k, dt) => v + (m - v) * (1 - Math.exp(-dt * k));
  // se llama después de animar el guía. M es su estado: qué gesto hace, si está en el aire, si gira parado
  function vestir(t, dt, v, P) {
    dt = Math.min(0.05, Math.max(0.001, dt || 0)); vel = acercar(vel, Math.max(0, v), 11, dt); anda = acercar(anda, vel > 0.25 ? 1 : 0, 9, dt);
    /* esperar, caminar o correr: la captura va más rápido o más despacio para que los pies no patinen */
    reloj += dt; const corre = suave(...VEL_CAMINA, vel), dC = CL.caminar.n / FPS, dR = CL.correr.n / FPS; fase = (fase + dt * ((1 - corre) * Math.max(0.55, vel / CL.caminar.vel) / dC + corre * Math.max(0.7, vel / CL.correr.vel) / dR)) % 1;
    sumar(CL.espera, reloj, 1); if (anda > 0.01) { if (corre < 0.99) sumar(CL.caminar, fase * dC, anda); if (corre > 0.01) sumar(CL.correr, fase * dR, corre >= 0.99 ? anda : corre * anda); }
    /* saludo */
    if (R.saludoHasta > t && R.saludoHasta !== hasta) { hasta = R.saludoHasta; tSaludo = 0; } const dS = CL.saludo.n / FPS; if (tSaludo >= 0) { tSaludo += dt; if (tSaludo > dS - FUNDIDO_S || anda > 0.5) tSaludo = -1; } wSaludo += Math.sign((tSaludo >= 0 ? 1 : 0) - wSaludo) * Math.min(Math.abs((tSaludo >= 0 ? 1 : 0) - wSaludo), dt / FUNDIDO_S);
    if (wSaludo > 0) { const s = suave(0, 1, wSaludo), [i, j, k] = cuadro(CL.saludo, tSaludo >= 0 ? tSaludo : dS - FUNDIDO_S * wSaludo, true); for (let b = 0; b < N; b++) if (saluda[b]) local[b].slerp(leer(CL.saludo, b, i, j, k, qA), saluda[b] * s); }
    /* lo que manda el guía: todo (bicicleta, salto, pose), las piernas (girar parado) o de la cintura para arriba (gestos) */
    leerGuia(); wTodo = P.todo >= 1 ? 1 : acercar(wTodo, P.todo, 16, dt); wPies = acercar(wPies, P.pies, 10, dt); wAlto = Math.min(1, P.gesto); wMira = acercar(wMira, (1 - 0.45 * anda) * (1 - wSaludo * 0.5), 6, dt);
    for (let b = 0; b < N; b++) { if (esDedo[b]) continue; const n = info.huesos[b]; let w = Math.max(wTodo, esPierna[b] ? wPies : n === "cadera" ? wPies : wAlto); if (n === "cabeza" || n === "cuello") w = Math.max(w, wMira); if (w > 0.002) local[b].slerp(deGuia(b), w); huesos[b].quaternion.copy(local[b]); }
    for (let b = 0; b < N; b++) if (esDedo[b]) huesos[b].quaternion.copy(local[b]); for (const [b, q] of puno) huesos[b].quaternion.copy(q);
    rA.copy(desde).applyQuaternion(gC).add(R.cadera.position); rA.y -= 0.012; const wR = Math.max(wTodo, wPies); donde.lerp(rA, wR); H("cadera").position.copy(donde);
    /* al saludar, el brazo se abre para que la mano no tape la cara, que es más grande que la de quien grabó la captura */
    cabeza.ojos.forEach((e, k) => { e.scale.y = R.ojos[k % 2].scale.y; });
    raiz.updateWorldMatrix(true, true);
    if (wSaludo > 0) { const b = H("brazoD"), esc = R.raiz.scale.x, alza = (H("manoD").getWorldPosition(rA).y - b.getWorldPosition(rB).y) / esc, k = suave(0, 1, wSaludo) * suave(-0.1, 0.2, alza); b.parent.getWorldQuaternion(qB); raiz.getWorldQuaternion(qA).invert(); qB.premultiply(qA); qA.setFromEuler(E.set(0, C.abre * k, 0.18 * k, "YXZ")); b.quaternion.premultiply(qA.premultiply(qC.copy(qB).invert()).multiply(qB)); b.updateMatrixWorld(true); }
    if (!sinCosas) { if (falda) falda.paso(dt, null); cosas.paso(dt); }
  }
  const E = new THREE.Euler(); let sinCosas = false;
  return { raiz, vestir, cabeza, falda, huesos: H, info, get quietas() { return sinCosas; }, set quietas(v) { sinCosas = v; } };
}

/* ---------- lo que lleva cada uno ---------- */
function armarUtiles(info, { colgar, H, V, unir, T, enReposo, raiz }) {
  const std = (c, r = 0.6, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...o }), poner = (p, g, m, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; p.add(q); return q; };
  const cojin = (w, h, d, e = 0.35) => { const g = new THREE.SphereGeometry(1, 28, 20), p = g.attributes.position, f = v => Math.sign(v) * Math.pow(Math.abs(v), e); for (let i = 0; i < p.count; i++) p.setXYZ(i, f(p.getX(i)) * w / 2, f(p.getY(i)) * h / 2, f(p.getZ(i)) * d / 2); g.computeVertexNormals(); return g; };
  const pendulos = [];
  /* pendulo: gira sobre su enganche y siempre busca la vertical, con inercia */
  const pendulo = (hueso, grupo, largo, { freno = 1.6, tope = 0.9 } = {}) => { pendulos.push({ grupo, largo, freno, tope, p: V(0, 0, 0), v: V(0, 0, 0), listo: false }); return grupo; };
  const raices = [], plata = std("#C3C7CC", 0.25, { metalness: 0.85 }), laton = std("#C9A24A", 0.3, { metalness: 0.75 }), lonaM = c => std(c, 0.92, { normalMap: T.lona || null, normalScale: new THREE.Vector2(0.4, 0.4) }), CI = info.cintura, [ZC, ZI, ZD, ZL, XL] = info.frente;
  // bolso de lona con solapa y dos hebillas, en la cadera izquierda
  const bolsoGrande = (x, y, z, k, [c1, c2, c3]) => { const bo = new THREE.Group(); colgar("cadera", bo, x, y, z); const b2 = new THREE.Group(); b2.rotation.y = Math.PI / 2 - 0.1; b2.scale.setScalar(k); bo.add(b2); poner(b2, cojin(0.19, 0.17, 0.075), lonaM(c1), 0, -0.1, 0.012); poner(b2, cojin(0.198, 0.1, 0.085, 0.3), lonaM(c2), 0, -0.058, 0.014); poner(b2, cojin(0.12, 0.062, 0.02), lonaM(c1), 0, -0.147, 0.052); for (const u of [-0.05, 0.05]) { poner(b2, cojin(0.02, 0.09, 0.009), std(c3, 0.7), u, -0.098, 0.057); poner(b2, new THREE.TorusGeometry(0.0095, 0.0019, 8, 20), laton, u, -0.112, 0.063); } pendulo("cadera", bo, 0.16, { freno: 6, tope: 0.2 }); raices.push(bo); return b2; };
  // algo que se empuña con la mano derecha: el eje y del grupo va del meñique al índice
  const empunar = (fuera = 0.024) => { const m = enReposo("manoD"), a = enReposo("dedo21D"), b = enReposo("dedo51D"), y = a.clone().sub(b).normalize(), d = a.clone().add(b).multiplyScalar(0.5).sub(m).normalize(), x = V(0, 0, 0).crossVectors(d, y).normalize(), palma = info.palma || 1, g = new THREE.Group(), c = a.clone().add(b).multiplyScalar(0.5).addScaledVector(d, 0.008).addScaledVector(x, fuera * palma); colgar("manoD", g, c.x, c.y, c.z); d.crossVectors(x, y); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, d)); raices.push(g); return g; };
  // punta de tela: ancha abajo y recogida en el nudo
  const punta = (l, a, col, onda = 0.004) => { const g = new THREE.PlaneGeometry(1, 1, 10, 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, t = 0.5 - p.getY(i), an = a * (0.16 + 0.84 * Math.sin(Math.min(1, t * 1.25) * 1.75)) * (t > 0.72 ? 1 - (t - 0.72) / 0.28 * Math.abs(u) * 0.55 : 1); p.setXYZ(i, u * an / 2, -t * l * (1 - 0.18 * Math.abs(u) * (t > 0.6 ? 1 : 0)), onda * Math.sin(u * 5 + t * 3) * (0.4 + t) + 0.006 * (1 - u * u)); } g.computeVertexNormals(); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: col, roughness: 0.85, side: THREE.DoubleSide })); };
  if (info.quien === "yine") {
  const pintado = lienzo(512, 256, (x, w, h) => { x.fillStyle = "#F3E8CC"; x.beginPath(); x.arc(256, 226, 222, Math.PI, 0); x.lineTo(478, 254); x.lineTo(34, 254); x.closePath(); x.fill(); x.globalCompositeOperation = "destination-out"; x.beginPath(); x.arc(256, 206, 104, Math.PI, 0); x.closePath(); x.fill(); x.globalCompositeOperation = "source-over"; x.strokeStyle = "#5A4630"; x.fillStyle = "#5A4630"; x.lineWidth = 3; x.font = "600 19px Georgia"; x.textAlign = "center";
    for (let g = 0; g <= 180; g += 5) { const a = Math.PI + g * Math.PI / 180, r = g % 10 ? 204 : g % 30 ? 196 : 188; x.beginPath(); x.moveTo(256 + Math.cos(a) * 218, 226 + Math.sin(a) * 218); x.lineTo(256 + Math.cos(a) * r, 226 + Math.sin(a) * r); x.stroke(); if (g % 30 === 0) { x.save(); x.translate(256 + Math.cos(a) * 168, 226 + Math.sin(a) * 168); x.rotate(a + Math.PI / 2); x.fillText(180 - g, 0, 6); x.restore(); } } });
  const [cI, cD] = info.cordon, medio = cI[cI.length - 1], tr = new THREE.Group(); colgar("pecho", tr, 0, medio[1] - 0.052, medio[2] + 0.014); tr.rotation.x = 0.05;
  const forma = new THREE.Shape(); forma.absarc(0, 0, 0.083, 0, Math.PI); forma.lineTo(-0.083, -0.011); forma.lineTo(0.083, -0.011); forma.closePath(); const hueco = new THREE.Path(); hueco.absarc(0, 0.0065, 0.039, 0, Math.PI); hueco.closePath(); forma.holes.push(hueco);
  const placa = new THREE.ExtrudeGeometry(forma, { depth: 0.0035, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.0008, bevelSegments: 2, curveSegments: 40 }), uv = placa.attributes.uv, pp = placa.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + pp.getX(i) / 0.0864 * 222 / 512, (30 + pp.getY(i) / 0.0864 * 222) / 256);
  poner(tr, placa, new THREE.MeshPhysicalMaterial({ map: pintado, color: "#fff", roughness: 0.4, clearcoat: 0.5, side: THREE.DoubleSide }));
  const cuero = std("#6B4426", 0.75), baseP = V(0, medio[1] - 0.052, medio[2] + 0.014);
  for (const [k, l] of [[1, cI], [-1, cD]]) { const puntos = l.map(p => V(...p).sub(baseP)); puntos.push(V(k * 0.036, 0.074, 0.006)); poner(tr, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(puntos), 30, 0.0017, 6), cuero); }
  const pl = new THREE.Group(); pl.position.set(0, 0.004, 0.0075); tr.add(pl); poner(pl, new THREE.CylinderGeometry(0.0009, 0.0009, 0.13, 6), cuero, 0, -0.065, 0); poner(pl, new THREE.SphereGeometry(0.0075, 14, 10), std("#C8324A", 0.35), 0, -0.132, 0); poner(pl, new THREE.ConeGeometry(0.0088, 0.034, 16).rotateX(Math.PI), new THREE.MeshPhysicalMaterial({ color: "#5FC6C0", roughness: 0.15, clearcoat: 1 }), 0, -0.156, 0); pendulo("pecho", pl, 0.15, { freno: 1.5, tope: 0.9 });
  // bolso de lona con solapa y dos hebillas
  const bo = new THREE.Group(); colgar("cadera", bo, 0.168, info.cintura - 0.04, -0.045); const b2 = new THREE.Group(); b2.rotation.y = Math.PI / 2 - 0.1; bo.add(b2);
  poner(b2, cojin(0.19, 0.155, 0.07), lonaM("#9A7A44"), 0, -0.1, 0.012); poner(b2, cojin(0.198, 0.092, 0.079, 0.3), lonaM("#86683A"), 0, -0.062, 0.014); poner(b2, cojin(0.12, 0.062, 0.02), lonaM("#8F7040"), 0, -0.142, 0.05);
  for (const u of [-0.05, 0.05]) { poner(b2, cojin(0.02, 0.09, 0.009), std("#6E5230", 0.7), u, -0.098, 0.055); poner(b2, new THREE.TorusGeometry(0.0095, 0.0019, 8, 20), laton, u, -0.112, 0.061); }
  poner(b2, new THREE.CylinderGeometry(0.0045, 0.0045, 0.11, 6), std("#E8B53A", 0.5), -0.07, -0.015, 0.03).rotation.z = 0.12; poner(b2, new THREE.ConeGeometry(0.0045, 0.016, 6), std("#EBD6B0"), -0.0775, 0.047, 0.03).rotation.z = 0.12;
  pendulo("cadera", bo, 0.16, { freno: 6, tope: 0.22 });
  const ll = new THREE.Group(); colgar("cadera", ll, 0.098, info.cintura - 0.006, 0.112); poner(ll, new THREE.TorusGeometry(0.0095, 0.002, 8, 18), std("#C3C7CC", 0.25, { metalness: 0.85 })); poner(ll, new THREE.SphereGeometry(0.0105, 14, 12).scale(0.8, 1.6, 0.8), new THREE.MeshPhysicalMaterial({ color: "#D9822E", roughness: 0.3, clearcoat: 0.8 }), 0, -0.028, 0); const cc = ["#1F8A8A", "#F4C542", "#D9533B", "#2E7FC8", "#7B4FC0"]; for (let k = 0; k < 3; k++) for (let j = 0; j < 5; j++) poner(ll, new THREE.SphereGeometry(0.0036, 8, 6), std(cc[(k * 2 + j) % 5], 0.35), (k - 1) * 0.0085, -0.05 - j * 0.0072, 0); pendulo("cadera", ll, 0.07, { freno: 1.6 });
    raices.push(tr, bo, ll);
    const lz = empunar(0.02); poner(lz, new THREE.CylinderGeometry(0.0048, 0.0048, 0.13, 6), std("#E8B53A", 0.5), 0, 0.012, 0); poner(lz, new THREE.ConeGeometry(0.0048, 0.018, 6), std("#EBD6B0"), 0, 0.086, 0); poner(lz, new THREE.ConeGeometry(0.0019, 0.007, 6), std("#2A2420"), 0, 0.0925, 0); poner(lz, new THREE.CylinderGeometry(0.0051, 0.0051, 0.014, 10), std("#C8324A"), 0, -0.06, 0);
  } else if (info.quien === "mati") {
    // pañoleta: aro dorado y dos puntas que se mecen al andar
    const n = info.nudo, nu = new THREE.Group(); colgar("pecho", nu, n[0], n[1] - 0.004, n[2] + 0.012); raices.push(nu); const an = poner(nu, new THREE.TorusGeometry(0.0135, 0.0062, 12, 24).rotateX(Math.PI / 2 - 0.25), std("#D9B45A", 0.35, { metalness: 0.6 })); an.scale.set(1.2, 1.7, 1);
    for (const [x, l, a, g, c] of [[-0.012, 0.125, 0.062, -0.2, "#256B3A"], [0.012, 0.145, 0.066, 0.13, "#2E7D45"]]) { const p = new THREE.Group(); p.position.set(x, -0.008, 0.003 + (x > 0 ? 0.004 : 0)); nu.add(p); const m = punta(l, a, c); m.rotation.z = g; m.castShadow = m.receiveShadow = true; p.add(m); pendulo("pecho", p, l * 0.7, { freno: 5, tope: 0.2 }); }
    { const c = colgar("pecho", new THREE.Group(), 0, n[1] - 0.105, n[2] + 0.036); poner(c, new THREE.TorusGeometry(0.011, 0.003, 10, 22), laton); poner(c, new THREE.SphereGeometry(0.0075, 14, 10).scale(1, 1, 0.5), new THREE.MeshPhysicalMaterial({ color: "#F1E3B0", roughness: 0.2, clearcoat: 1 })); raices.push(c); }
    // hebilla
    { const h = new THREE.Group(); colgar("cadera", h, 0, CI - 0.014, ZC + 0.006); const f = new THREE.Shape(); f.moveTo(-0.023, -0.021); f.lineTo(0.023, -0.021); f.lineTo(0.023, 0.021); f.lineTo(-0.023, 0.021); f.closePath(); const q = new THREE.Path(); q.moveTo(-0.015, -0.013); q.lineTo(-0.015, 0.013); q.lineTo(0.015, 0.013); q.lineTo(0.015, -0.013); q.closePath(); f.holes.push(q); poner(h, new THREE.ExtrudeGeometry(f, { depth: 0.004, bevelEnabled: true, bevelSize: 0.0012, bevelThickness: 0.0012, bevelSegments: 2 }), laton); poner(h, new THREE.CylinderGeometry(0.0018, 0.0018, 0.036, 8).rotateZ(Math.PI / 2), laton, 0.002, 0, 0.005); raices.push(h); }
    // brújula de chaquiras
    { const b = new THREE.Group(); colgar("cadera", b, 0.072, CI - 0.034, ZI + 0.014); poner(b, new THREE.TorusGeometry(0.008, 0.002, 8, 18), laton); ["#C9A24A", "#1F8A8A", "#2E7D45", "#B23A2E", "#1F8A8A", "#C9A24A"].forEach((c, k) => poner(b, new THREE.SphereGeometry(k % 5 ? 0.0056 : 0.0068, 12, 10), std(c, 0.3), 0, -0.013 - k * 0.011, 0)); const e = new THREE.Group(); e.position.set(0, -0.107, 0); b.add(e); poner(e, new THREE.CylinderGeometry(0.03, 0.03, 0.011, 32).rotateX(Math.PI / 2), laton); poner(e, new THREE.TorusGeometry(0.0285, 0.0032, 10, 34), std("#8A5A2A", 0.4), 0, 0, 0.006);
      const cara = lienzo(256, 256, (x, w) => { x.fillStyle = "#EAF0D2"; x.fillRect(0, 0, w, w); x.translate(w / 2, w / 2); x.strokeStyle = x.fillStyle = "#3b3320"; x.font = "700 34px Georgia"; x.textAlign = "center"; ["N", "E", "S", "O"].forEach((q, k) => { x.save(); x.rotate(k * TAU / 4); x.fillText(q, 0, -76); x.restore(); }); x.lineWidth = 4; for (let k = 0; k < 24; k++) { x.rotate(TAU / 24); x.beginPath(); x.moveTo(0, -120); x.lineTo(0, -110); x.stroke(); } x.rotate(0.5); x.fillStyle = "#B23A2E"; x.beginPath(); x.moveTo(0, -66); x.lineTo(13, 0); x.lineTo(-13, 0); x.fill(); x.fillStyle = "#2b4a5a"; x.beginPath(); x.moveTo(0, 66); x.lineTo(13, 0); x.lineTo(-13, 0); x.fill(); });
      poner(e, new THREE.CircleGeometry(0.027, 30), new THREE.MeshPhysicalMaterial({ map: cara, roughness: 0.25, clearcoat: 1 }), 0, 0, 0.0062); pendulo("cadera", b, 0.11, { freno: 1.8, tope: 0.7 }); raices.push(b); }
    // hojas atadas al cinturón
    { const h = new THREE.Group(); colgar("cadera", h, 0.112, CI - 0.036, ZL + 0.012); ["#3E8E4C", "#5FAE55", "#2E7D45", "#7DB85A", "#4F9E50"].forEach((c, k) => { const m = punta(0.13 + (k % 3) * 0.018, 0.034, c, 0.003); m.position.set(k * 0.004, -0.002, k * 0.003); m.rotation.set(0, 0.3, -0.28 + k * 0.15); m.castShadow = true; h.add(m); }); pendulo("cadera", h, 0.09, { freno: 4, tope: 0.4 }); raices.push(h); }
    bolsoGrande(0.166, CI - 0.052, -0.05, 1.02, ["#84753B", "#746632", "#4E4320"]);
    // lupa
    const l = empunar(0.026); poner(l, new THREE.CylinderGeometry(0.0095, 0.0125, 0.115, 16), std("#3E4A2C", 0.55), 0, 0, 0); poner(l, new THREE.CylinderGeometry(0.0105, 0.0105, 0.014, 16), laton, 0, 0.063, 0); poner(l, new THREE.TorusGeometry(0.047, 0.0066, 14, 44), std("#6B4426", 0.4), 0, 0.117, 0); poner(l, new THREE.TorusGeometry(0.0425, 0.0026, 10, 44), laton, 0, 0.117, 0);
    const v = poner(l, new THREE.SphereGeometry(0.043, 28, 16).scale(1, 1, 0.13), new THREE.MeshPhysicalMaterial({ color: "#E4F6FA", transparent: true, opacity: 0.28, roughness: 0.03, clearcoat: 1, depthWrite: false }), 0, 0.117, 0); v.castShadow = false;
  } else {
    { const n = info.nudo, c = colgar("pecho", new THREE.Group(), 0, n[1] - 0.052, n[2] + 0.079); poner(c, new THREE.TorusGeometry(0.0095, 0.0024, 10, 22), plata); raices.push(c); }
    // bolso con manchas, pañoleta morada y cuaderno asomado
    const b = bolsoGrande(0.186, CI - 0.125, -0.03, 1.12, ["#7A5F36", "#6A512C", "#46351C"]);
    for (const [x, y, r, c] of [[-0.05, -0.05, 0.011, "#7B55B5"], [-0.035, -0.062, 0.005, "#9B72D8"], [0.03, -0.045, 0.009, "#F08A3C"], [0.045, -0.035, 0.004, "#F08A3C"], [0.0, -0.15, 0.007, "#F08A3C"], [-0.062, -0.038, 0.004, "#7B55B5"]]) poner(b, new THREE.SphereGeometry(r, 12, 8).scale(1, 0.8, 0.14), std(c, 0.6), x, y, y < -0.1 ? 0.0625 : 0.0555);
    { const p = new THREE.Group(); colgar("cadera", p, XL + 0.008, CI - 0.105, 0.035); poner(p, new THREE.SphereGeometry(0.0135, 16, 12), std("#8E63D0", 0.85)); [[1.0, 0.085, 0.4], [-0.35, 0.1, -0.2], [0.35, 0.115, 0.25], [-1.1, 0.07, -0.5]].forEach(([g, l, y], k) => { const m = punta(l, 0.05, k % 2 ? "#5E3A9A" : "#7B4FC0", 0.005); m.rotation.set(0, Math.PI / 2 + y, 0); const e = new THREE.Group(); e.rotation.x = g; e.add(m); m.castShadow = true; p.add(e); }); pendulo("cadera", p, 0.09, { freno: 5, tope: 0.25 }); raices.push(p); }
    const hoja = lienzo(384, 480, (x, w, h) => { x.fillStyle = "#F6EEDC"; x.fillRect(0, 0, w, h); const m = (cx, cy, r0, col, n) => { x.fillStyle = col; for (let k = 0; k < n; k++) { const a = k * 2.4, d = r0 * Math.sqrt(k / n); x.globalAlpha = 0.28 + (k % 5) * 0.1; x.beginPath(); x.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.85, 5 + (k * 13) % 17, 0, 7); x.fill(); } x.globalAlpha = 1; }; m(200, 150, 112, "#7B4FC0", 150); m(110, 375, 66, "#F08A3C", 60); m(265, 390, 40, "#9B72D8", 30); x.strokeStyle = "#4A2E1C"; x.lineCap = "round"; const rama = (a, b, l, an, g) => { if (g < 1.5) return; const c = a + Math.cos(an) * l, d = b + Math.sin(an) * l; x.lineWidth = g; x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); rama(c, d, l * 0.74, an - 0.42, g * 0.66); rama(c, d, l * 0.74, an + 0.46, g * 0.66); }; rama(198, 390, 92, -Math.PI / 2, 17); });
    { const q = new THREE.Group(); q.position.set(0.012, 0.03, -0.012); q.rotation.set(-0.06, 0, -0.12); b.add(q); const pa = std("#E9DFC8", 0.95); poner(q, new THREE.BoxGeometry(0.135, 0.17, 0.012), [pa, pa, pa, pa, new THREE.MeshStandardMaterial({ map: hoja, roughness: 0.9 }), std("#4A2E1C", 0.7)]); for (let k = 0; k < 11; k++) poner(q, new THREE.TorusGeometry(0.0072, 0.0013, 6, 14).rotateX(Math.PI / 2), plata, -0.067, -0.072 + k * 0.0145, 0); }
    // cadena con mosquetón, en el lado derecho del pantalón
    { const c = new THREE.Group(); colgar("cadera", c, -0.088, CI - 0.14, ZD + 0.02); const n = 11; for (let k = 0; k < n; k++) { const e = poner(c, new THREE.TorusGeometry(0.0062, 0.0017, 7, 14), plata, 0, -0.006 - k * 0.0098, 0); e.scale.y = 1.35; e.rotation.y = k % 2 ? Math.PI / 2 : 0.2; } const m = poner(c, new THREE.TorusGeometry(0.0135, 0.0036, 10, 26), std("#E8742A", 0.35, { metalness: 0.45 }), 0, -0.006 - n * 0.0098 - 0.022, 0); m.scale.y = 1.8; pendulo("cadera", c, 0.14, { freno: 1.4, tope: 0.8 }); raices.push(c); }
    // pinceles en el bolsillo de la pierna izquierda
    { const m = enReposo("musloI"), g = new THREE.Group(); colgar("musloI", g, info.lado[0] + 0.004, m.y - 0.17, info.lado[1]); g.rotation.z = info.lado[2]; ["#E8742A", "#7B4FC0", "#F4C542", "#1F8A8A"].forEach((c, k) => { const z = -0.03 + k * 0.02, h = (k * 7 % 3) * 0.008; poner(g, new THREE.CylinderGeometry(0.0048, 0.0052, 0.085, 10), std(c, 0.4), 0.004, h, z); poner(g, new THREE.CylinderGeometry(0.0054, 0.005, 0.014, 10), plata, 0.004, 0.048 + h, z); poner(g, new THREE.ConeGeometry(0.0055, 0.022, 10), std("#3A2A1A", 0.9), 0.004, 0.066 + h, z); }); raices.push(g); }
    // pincel
    const l = empunar(0.023); poner(l, new THREE.CylinderGeometry(0.0072, 0.0046, 0.2, 16), std("#C9682A", 0.35), 0, 0.01, 0); poner(l, new THREE.CylinderGeometry(0.0062, 0.0078, 0.032, 16), plata, 0, 0.125, 0); poner(l, new THREE.LatheGeometry([[0.0062, 0], [0.0105, 0.013], [0.0088, 0.028], [0.001, 0.05]].map(q => new THREE.Vector2(...q)), 18), std("#7B4FC0", 0.35), 0, 0.14, 0);
  }
  const O = V(0, 0, 0), D = V(0, 0, 0), qP = new THREE.Quaternion(), ABAJO = V(0, -1, 0), G = 9.8;
  return {
    raices, grupos: pendulos.map(q => q.grupo),
    paso(dt) {
      if (this.viva === false) { for (const q of pendulos) { q.grupo.quaternion.identity(); q.listo = false; } return; }
      if (dt <= 0) return;
      const esc = raiz.getWorldScale(D).x; for (const q of pendulos) {   // las cuentas van en medidas del cuerpo, no del mapa. Un punto con masa atado al enganche: el largo no cambia
        const g = q.grupo; g.parent.updateWorldMatrix(true, false); O.copy(g.position).applyMatrix4(g.parent.matrixWorld).divideScalar(esc); if (!q.listo || q.p.distanceTo(O) > q.largo * 3) { q.p.copy(O).addScaledVector(ABAJO, q.largo); q.v.set(0, 0, 0); q.listo = true; }
        const n = 4, h = Math.min(dt, 0.05) / n; for (let k = 0; k < n; k++) { q.v.y -= G * h; q.v.multiplyScalar(Math.exp(-q.freno * h)); D.copy(q.p).addScaledVector(q.v, h).sub(O).setLength(q.largo).add(O); q.v.copy(D).sub(q.p).divideScalar(h); q.p.copy(D); }
        D.copy(q.p).sub(O).normalize(); g.parent.getWorldQuaternion(qP); D.applyQuaternion(qP.invert()); // no se mete en el cuerpo ni da la vuelta
        if (D.z < 0.0 && q.largo < 0.155) D.z = 0; const a = Math.min(q.tope, D.angleTo(ABAJO)); D.lerp(ABAJO, D.angleTo(ABAJO) > a ? 1 - a / D.angleTo(ABAJO) : 0).normalize(); g.quaternion.setFromUnitVectors(ABAJO, D);
      }
    }
  };
}
