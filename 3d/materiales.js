// Materiales que responden a la luz: madera, metal, tela, piedra y agua. Todo se calcula por código, sin imágenes.
// Cada uno trae relieve (mapa de normales) y qué tan áspero es en cada punto (mapa de aspereza).
import * as THREE from "three";
const N = 256;   // lado de cada textura; se repite sin costuras

const azarEn = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
// ruido que se repite cada px por py celdas
function ruido(u, v, px, py, s = 0) {
  const x = u * px, y = v * py, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), m = (n, p) => ((n % p) + p) % p;
  const e = (p, q) => azarEn(m(p, px), m(q, py), s);
  return (e(i, j) * (1 - a) + e(i + 1, j) * a) * (1 - b) + (e(i, j + 1) * (1 - a) + e(i + 1, j + 1) * a) * b;
}
const capas = (u, v, px, py, s) => ruido(u, v, px, py, s) * 0.5 + ruido(u, v, px * 2, py * 2, s + 1) * 0.3 + ruido(u, v, px * 4, py * 4, s + 2) * 0.2;

// receta: alto(u, v) y aspero(u, v, alto) entre 0 y 1; fuerza del relieve; color(alto): cuánto oscurece el fondo de las vetas
const RECETAS = {
  madera: { fuerza: 2.2, metal: 0, alto: (u, v) => { const onda = v + 0.03 * Math.sin(u * 6.283) + 0.02 * ruido(u, v, 3, 3, 9); return 0.55 * Math.abs(Math.sin(onda * 25.13 + 2.4 * capas(u, v, 2, 6, 3))) + 0.45 * ruido(u, v, 4, 90, 4); }, aspero: (u, v, h) => 0.82 - 0.3 * h, tinte: h => 0.66 + 0.4 * h },
  metal: { fuerza: 0.7, metal: 1, alto: (u, v) => 0.6 * ruido(u, v, 3, 128, 1) + 0.4 * capas(u, v, 5, 5, 6), aspero: (u, v, h) => 0.7 + 0.6 * capas(u, v, 4, 4, 8) * h, tinte: h => 0.93 + 0.1 * h },
  tela: { fuerza: 2.6, metal: 0, alto: (u, v) => { const a = u * 48, b = v * 48, par = (Math.floor(a) + Math.floor(b)) % 2; return (par ? Math.sin((a % 1) * Math.PI) : Math.sin((b % 1) * Math.PI)) * 0.75 + 0.25 * ruido(u, v, 60, 60, 2); }, aspero: () => 0.95, tinte: h => 0.8 + 0.24 * h },
  piedra: { fuerza: 2.0, metal: 0, alto: (u, v) => { const h = capas(u, v, 6, 6, 5), poro = ruido(u, v, 48, 48, 7); return Math.min(1, h * 1.1) - (poro > 0.8 ? (poro - 0.8) * 1.6 : 0); }, aspero: (u, v, h) => 0.98 - 0.22 * h, tinte: h => 0.74 + 0.42 * h }
};
const hechas = {};
function textura(datos, color) { const t = new THREE.DataTexture(datos, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; if (color) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }
function relieve(H, fuerza) {
  const n = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, dx = (H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N]) * fuerza, dy = (H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x]) * fuerza, l = 1 / Math.hypot(dx, dy, 1), k = i * 4;
    n[k] = 127.5 - dx * l * 127.5; n[k + 1] = 127.5 - dy * l * 127.5; n[k + 2] = 127.5 + l * 127.5; n[k + 3] = 255;
  }
  return textura(n);
}
function hornear(tipo) {
  if (hechas[tipo]) return hechas[tipo];
  const r = RECETAS[tipo], H = new Float32Array(N * N), asp = new Uint8Array(N * N * 4), tinte = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, h = r.alto(u, v), i = y * N + x, k = i * 4, c = Math.max(0, Math.min(255, r.tinte(h) * 255)); H[i] = h;
    asp[k] = 255; asp[k + 1] = Math.max(0, Math.min(255, r.aspero(u, v, h) * 255)); asp[k + 2] = r.metal * 255; asp[k + 3] = 255; tinte[k] = tinte[k + 1] = tinte[k + 2] = c; tinte[k + 3] = 255;
  }
  return hechas[tipo] = { relieve: relieve(H, r.fuerza), aspereza: textura(asp), tinte: textura(tinte, true) };
}

// Una caja se pinta en metros: la veta mide lo mismo en una pata que en una mesa, aunque la pieza esté estirada
function enMetros(mat, porMetro, aLoAlto) {
  mat.onBeforeCompile = sh => {
    const uso = `vec3 estira=vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));
      #ifdef USE_INSTANCING
      estira*=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      #endif
      vec3 pm=position*estira, an=abs(normal); vec3 tam=pm; vec2 uvm=an.x>0.8?vec2(pm.z,pm.y):an.y>0.8?vec2(pm.x,pm.z):vec2(pm.x,pm.y);${aLoAlto ? "\n      if(an.y<=0.8) uvm=uvm.yx;" : ""}
      uvm*=${porMetro.toFixed(2)};`;
    sh.vertexShader = sh.vertexShader.replace("#include <uv_vertex>", `#include <uv_vertex>\n${uso}\n #ifdef USE_MAP\n vMapUv=uvm;\n #endif\n #ifdef USE_NORMALMAP\n vNormalMapUv=uvm;\n #endif\n #ifdef USE_ROUGHNESSMAP\n vRoughnessMapUv=uvm;\n #endif\n #ifdef USE_METALNESSMAP\n vMetalnessMapUv=uvm;\n #endif`);
  };
  mat.customProgramCacheKey = () => "metros" + porMetro + (aLoAlto ? "alto" : ""); return mat;
}
const BASE = { madera: { roughness: 0.85, metalness: 0, fuerza: 0.7, porMetro: 1.6 }, metal: { roughness: 0.36, metalness: 0.95, fuerza: 0.25, porMetro: 3 }, tela: { roughness: 1, metalness: 0, fuerza: 0.6, porMetro: 3 }, piedra: { roughness: 1, metalness: 0, fuerza: 0.7, porMetro: 1.1 } };

// materia("madera", "#7A5230", { metros: true, ... }): o lleva cualquier propiedad de MeshStandardMaterial
export function materia(tipo, color, { metros = false, repetir = 1, tinte = true, fuerza = BASE[tipo].fuerza, aLoAlto = false, ...o } = {}) {   // aLoAlto: la veta corre de abajo arriba, como en un horcón
  const b = BASE[tipo], t = hornear(tipo), mapas = { normalMap: t.relieve, roughnessMap: t.aspereza }; if (tipo === "metal") mapas.metalnessMap = t.aspereza; if (tinte) mapas.map = t.tinte;
  if (!metros && repetir !== 1) for (const m in mapas) { const k = tipo + m + repetir; if (!hechas[k]) { hechas[k] = mapas[m].clone(); const [a, c] = [].concat(repetir); hechas[k].repeat.set(a, c || a); hechas[k].needsUpdate = true; } mapas[m] = hechas[k]; }
  const { fuerza: _, porMetro, ...resto } = b, clase = tipo === "tela" ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  const mat = new clase({ color, ...resto, ...mapas, normalScale: new THREE.Vector2(fuerza, fuerza), ...(tipo === "tela" ? { sheen: 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color(color) } : {}), ...o });
  if (!metros) return mat;
  // la pieza larga y delgada pide esta versión: en una pata o un poste la veta va a lo largo, no alrededor
  let parada = null; if (tipo === "madera" && !aLoAlto) mat.userData.parada = () => parada || (parada = materia(tipo, color, { metros, repetir, tinte, fuerza, aLoAlto: true, ...o }));
  return enMetros(mat, porMetro, aLoAlto);
}

// De un dibujo ya pintado (ladrillo, adoquín, teja, baldosa) salen su relieve y su aspereza: lo claro sobresale, la junta se hunde
export function relieveDe(tex, { fuerza = 1.6, liso = 0.55, aspero = 0.95 } = {}) {
  const c = document.createElement("canvas"); c.width = c.height = N; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(tex.image, 0, 0, N, N);
  const d = x.getImageData(0, 0, N, N).data, H = new Float32Array(N * N), a = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) { const k = i * 4, l = (d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11) / 255; H[i] = l + 0.05 * azarEn(i % N, i / N | 0, 3); a[k] = 255; a[k + 1] = (aspero + (liso - aspero) * l) * 255; a[k + 2] = 0; a[k + 3] = 255; }
  const normal = relieve(H, fuerza), aspereza = textura(a); for (const t of [normal, aspereza]) { t.repeat.copy(tex.repeat); t.flipY = false; }
  // el lienzo se lee de arriba abajo y la textura de abajo arriba
  [normal, aspereza].forEach(t => { const m = t.image.data, f = N * 4, tmp = new Uint8Array(f); for (let y = 0; y < N / 2; y++) { const p = y * f, q = (N - 1 - y) * f; tmp.set(m.subarray(p, p + f)); m.copyWithin(p, q, q + f); m.set(tmp, q); } t.needsUpdate = true; });
  const dn = normal.image.data; for (let i = 1; i < dn.length; i += 4) dn[i] = 255 - dn[i];
  return { normalMap: normal, roughnessMap: aspereza, roughness: 1 };
}

// Para lo que comparten las estaciones: por el color se sabe de qué está hecho. Los cafés son madera, los grises piedra
const tono = {};
export function segunColor(color, o = {}) {
  new THREE.Color(color).getHSL(tono);
  if (tono.h > 0.045 && tono.h < 0.125 && tono.s > 0.22 && tono.s < 0.75 && tono.l > 0.1 && tono.l < 0.5) return materia("madera", color, { metros: true, ...o });
  if (tono.s < 0.2 && tono.l > 0.12 && tono.l < 0.8) return materia("piedra", color, { metros: true, ...o });
  return null;
}
