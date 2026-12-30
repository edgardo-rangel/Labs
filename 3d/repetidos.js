// Lo que se repite se dibuja de una sola vez (instancias) y cada copia sale distinta: giro, tamaño, color y vaivén.
import * as THREE from "three";
import { mergeGeometries as unir } from "./three.addons.min.js";
import { materia } from "./materiales.js";

export function azarFijo(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const aux = new THREE.Object3D(), tinta = new THREE.Color();
// lista: [{ x, y, z, giro, s | [sx, sy, sz], tono, inclina }]
export function repetir(padre, geo, mat, lista, { sombra = true } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, lista.length));
  lista.forEach((p, i) => {
    aux.position.set(p.x, p.y, p.z); aux.rotation.set(p.inclina || 0, p.giro || 0, p.ladea || 0); Array.isArray(p.s) ? aux.scale.set(...p.s) : aux.scale.setScalar(p.s || 1); aux.updateMatrix(); m.setMatrixAt(i, aux.matrix);
    if (p.tono) m.setColorAt(i, tinta.set(p.tono));
  });
  m.count = lista.length; m.castShadow = sombra; m.receiveShadow = true; m.computeBoundingSphere(); padre.add(m); return m;
}
const mover = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { aux.position.set(x, y, z); aux.rotation.set(rx, ry, rz); aux.scale.setScalar(1); aux.updateMatrix(); return g.applyMatrix4(aux.matrix); };
const variar = (hex, azar, dl = 0.12, dh = 0.02) => { tinta.set(hex); tinta.offsetHSL((azar() - 0.5) * dh, (azar() - 0.5) * 0.08, (azar() - 0.5) * dl); return "#" + tinta.getHexString(); };
export { variar };

/* ---------- palmas: tres troncos distintos, hojas que se mecen cada una a su paso ---------- */
export function sembrarPalmas(mundo, { lugares, hoja, texHoja, azar }) {
  const { escena, reloj } = mundo, matTronco = materia("madera", "#A08158", { repetir: [2, 5] }), hojas = [], cocos = [], troncos = [[], [], []];
  const curvas = [0, 1, 2].map(k => new THREE.CatmullRomCurve3([[0, -0.4, 0], [0.1 + k * 0.12, 0.3, 0], [0.35 + k * 0.4, 0.65, 0.1 * k], [0.3 + k * 0.75, 1, 0.15 * k]].map(p => new THREE.Vector3(...p))));
  const geos = curvas.map(c => {
    const g = new THREE.TubeGeometry(c, 14, 0.3, 8), p = g.attributes.position, v = new THREE.Vector3(), eje = new THREE.Vector3();   // se adelgaza hacia arriba, con anillos
    for (let i = 0; i < p.count; i++) { const a = Math.floor(i / 9) / 14; c.getPointAt(a, eje); v.fromBufferAttribute(p, i).sub(eje).multiplyScalar((1.15 - a * 0.55) * (1 + 0.06 * (Math.floor(i / 9) % 2))).add(eje); p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); return g;
  });
  lugares.forEach(({ x, y, z }) => {
    const k = Math.floor(azar() * 3), giro = azar() * 6.28, alto = 6.6 + azar() * 2.8, punta = curvas[k].getPointAt(1), s = 0.85 + azar() * 0.25;
    troncos[k].push({ x, y, z, giro, s: [s, alto, s], tono: variar("#ffffff", azar, 0.2) });
    const cx = x + (punta.x * Math.cos(giro) + punta.z * Math.sin(giro)) * s, cz = z + (-punta.x * Math.sin(giro) + punta.z * Math.cos(giro)) * s, cy = y + alto, n = 12 + Math.floor(azar() * 5);
    for (let i = 0; i < n; i++) { const e = 0.85 + azar() * 0.5; hojas.push({ x: cx, y: cy, z: cz, giro: i / n * 6.283 + azar() * 0.35, s: [e, i % 3 === 0 ? 0.45 : 0.8 + azar() * 0.5, e], tono: variar("#F2F7DC", azar, 0.22, 0.06) }); }
    for (let i = 0; i < 3 + azar() * 4; i++) cocos.push({ x: cx + Math.cos(i * 1.7) * 0.3, y: cy - 0.28 - azar() * 0.12, z: cz + Math.sin(i * 1.7) * 0.3, s: 0.8 + azar() * 0.4, tono: variar("#7A6A2E", azar, 0.12, 0.08) });
  });
  const matHoja = mundo.conViento(new THREE.MeshStandardMaterial({ map: texHoja, alphaMap: texHoja.silueta, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.62 }), { base: 1.2, lento: 0.05, rapido: 0.02 }); matHoja.customProgramCacheKey = () => "palma";
  troncos.forEach((l, k) => { if (l.length) repetir(escena, geos[k], matTronco, l); });
  const H = repetir(escena, hoja, matHoja, hojas); H.receiveShadow = false;
  repetir(escena, new THREE.SphereGeometry(0.24, 10, 8), new THREE.MeshStandardMaterial({ roughness: 0.6 }), cocos);
}

/* ---------- piedras: tres formas, giradas y achatadas ---------- */
export function ponerPiedras(padre, lista) {
  const mat = materia("piedra", "#ffffff", { repetir: 1.5 }), grupos = [[], [], []]; lista.forEach((p, i) => grupos[i % 3].push(p));
  grupos.forEach((l, k) => {
    if (!l.length) return; const g = new THREE.SphereGeometry(1, 14, 10), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = 1 + 0.16 * Math.sin(x * 3.1 + k * 2) * Math.cos(z * 2.7 + k) + 0.09 * Math.sin(y * 5 + x * 4 + k * 5); p.setXYZ(i, x * q, y * q * 0.72, z * q); }
    g.computeVertexNormals(); repetir(padre, g, mat, l);
  });
}

/* ---------- taburete de cuero y madera, el de los patios de Córdoba ---------- */
export function ponerTaburetes(padre, lista) {   // lista: { x, y, z, giro, s, tono, cuero }
  const caja = (sx, sy, sz, x, y, z, rx = 0, rz = 0) => mover(new THREE.BoxGeometry(sx, sy, sz), x, y, z, rx, 0, rz);
  const madera = unir([...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => b < 0 ? caja(0.045, 0.98, 0.045, a * 0.19, 0.49, -0.2, -0.1) : caja(0.045, 0.47, 0.045, a * 0.19, 0.235, 0.17)),
    ...[-1, 1].map(a => caja(0.03, 0.03, 0.36, a * 0.19, 0.2, -0.01)), caja(0.38, 0.03, 0.03, 0, 0.24, 0.17), caja(0.4, 0.05, 0.035, 0, 0.94, -0.245, -0.1)]);
  const cuero = unir([caja(0.42, 0.03, 0.4, 0, 0.46, -0.01), caja(0.38, 0.26, 0.018, 0, 0.77, -0.232, -0.1)]);
  repetir(padre, madera, materia("madera", "#ffffff", { metros: true }), lista);
  return repetir(padre, cuero, new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0 }), lista.map(p => ({ ...p, tono: p.cuero })));
}

/* ---------- banderines de tela: cuelgan de una cuerda y el viento los mueve ---------- */
export function colgarBanderines(mundo, padre, tramos, colores) {   // tramos: [[desde], [hasta], cuántos]
  const azar = azarFijo(77), lista = [], cuerdas = [];
  for (const [a, b, n] of tramos) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), cae = A.distanceTo(B) * 0.09, en = t => A.clone().lerp(B, t).setY(A.y + (B.y - A.y) * t - cae * 4 * t * (1 - t)), giro = Math.atan2(-(B.z - A.z), B.x - A.x);
    cuerdas.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map(en)), 16, 0.012, 4));
    for (let i = 0; i < n; i++) { const p = en((i + 0.5) / n); lista.push({ x: p.x, y: p.y, z: p.z, giro: giro + (azar() - 0.5) * 0.2, s: [0.85 + azar() * 0.3, 0.8 + azar() * 0.5, 1], tono: variar(colores[i % colores.length], azar, 0.08) }); }
  }
  const s = new THREE.Shape([[-0.13, 0], [0.13, 0], [0.1, -0.3], [0, -0.2], [-0.1, -0.3]].map(p => new THREE.Vector2(...p))), geo = new THREE.ShapeGeometry(s, 1); { const p = geo.attributes.position, u = geo.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) * 2.5, p.getY(i) * 2.5); }
  const mat = materia("tela", "#ffffff", { side: THREE.DoubleSide, sheenColor: new THREE.Color("#ffffff"), sheen: 0.25 });
  mat.onBeforeCompile = sh => { sh.uniforms.uViento = mundo.reloj.viento; sh.vertexShader = "uniform float uViento;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n#ifdef USE_INSTANCING\n vec3 raizB=(instanceMatrix*vec4(0.0,0.0,0.0,1.0)).xyz; transformed.z+=position.y*-0.55*(0.5+0.5*sin(uViento*2.6+raizB.x*1.7+raizB.z*1.3))+position.y*0.12*sin(uViento*6.0+raizB.x*3.0+position.x*9.0);\n#endif"); };
  repetir(padre, geo, mat, lista); const hilo = new THREE.Mesh(unir(cuerdas), new THREE.MeshStandardMaterial({ color: "#5b4a36", roughness: 0.9 })); padre.add(hilo);
}
