// Lo que cruza la ronda: carros y motos por el puente y la avenida, y las bicicletas que se pueden montar.
import * as THREE from "three";
import { mergeGeometries } from "./three.addons.min.js";
import { materia } from "./materiales.js";
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const caja = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
const unir = l => mergeGeometries(l.map(g => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!["position", "normal", "uv"].includes(k)) q.deleteAttribute(k); return q; }));
const tubo = (puntos, r, n = 12, l = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(puntos.map(p => V(...p))), n, r, l);
const barra = (a, b, r) => { const A = V(...a), B = V(...b), g = new THREE.CylinderGeometry(r, r, A.distanceTo(B), 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), B.clone().sub(A).normalize())); return g.translate(...A.add(B).multiplyScalar(0.5).toArray()); };
// arco de lata sobre una rueda: ángulo desde el frente (+z) hacia arriba
const arco = (r, ancho, desde, cuanto) => { const t = new THREE.TorusGeometry(r, ancho, 6, 22, cuanto); t.scale(1, 1, 1); t.rotateZ(desde); t.rotateY(-Math.PI / 2); const p = t.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i), l = Math.hypot(y, z), q = r + (l - r) * 0.22; p.setY(i, y / l * q); p.setZ(i, z / l * q); } t.computeVertexNormals(); return t; };
const malla = (geo, mat, padre) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; padre.add(m); return m; };
const mate = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o });

const M = {};   // materiales compartidos; se crean una vez
function materiales() {
  if (M.vidrio) return M;
  Object.assign(M, { vidrio: mate("#1C2A33", { roughness: 0.08, metalness: 0.5 }), caucho: mate("#1E1F22", { roughness: 0.95 }), cromo: mate("#C9CED2", { metalness: 0.9, roughness: 0.25 }), negro: mate("#25272B", { roughness: 0.55, metalness: 0.2 }),
    faro: mate("#FFF7DF", { emissive: "#FFF1C8", emissiveIntensity: 0.12, roughness: 0.3 }), stop: mate("#B3201C", { emissive: "#FF2A1E", emissiveIntensity: 0.1, roughness: 0.4 }), cuero: mate("#3A2A20", { roughness: 0.6 }) });
  return M;
}

/* ---------- carros: el frente mira a +z, medidas en metros ---------- */
const PERFILES = {
  sedan: { L: 4.3, alto: 0.86, cabina: [[-1.55, 0.84], [-1.02, 1.38], [0.25, 1.42], [1.05, 0.86]], cola: 0.9, trompa: 0.8 },
  campero: { L: 4.2, alto: 1.02, cabina: [[-1.95, 1.0], [-1.8, 1.66], [0.35, 1.7], [1.0, 1.04]], cola: 1.02, trompa: 0.98 },
  corto: { L: 3.7, alto: 0.9, cabina: [[-1.7, 0.88], [-1.4, 1.46], [0.3, 1.5], [1.05, 0.9]], cola: 0.92, trompa: 0.84 }
};
const EJE = 0.32, ANCHO = 1.7;
function carro({ tipo, color, taxi }) {
  const m = materiales(), g = new THREE.Group(), P = PERFILES[tipo], z0 = -P.L / 2, z1 = P.L / 2, ejes = [z0 + 0.78, z1 - 0.8], pintura = new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, metalness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.15 });
  const acostar = q => q.rotateY(-Math.PI / 2);   // el perfil se dibuja en (z, y) y se le da el ancho
  const f = new THREE.Shape(); f.moveTo(z0 + 0.06, 0.32); f.lineTo(z0, 0.6); f.lineTo(z0 + 0.08, P.cola); f.lineTo(P.cabina[0][0], P.alto); f.lineTo(P.cabina[3][0], P.alto); f.quadraticCurveTo(z1 - 0.3, P.alto - 0.03, z1 - 0.06, P.trompa - 0.16); f.lineTo(z1, 0.5); f.lineTo(z1 - 0.06, 0.28);
  for (const e of [ejes[1], ejes[0]]) { f.lineTo(e + 0.4, 0.28); f.absarc(e, EJE, 0.4, 0, Math.PI, false); f.lineTo(e - 0.4, 0.28); } f.closePath();
  const cuerpo = new THREE.ExtrudeGeometry(f, { depth: ANCHO - 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.08, bevelSegments: 3, curveSegments: 10 }); cuerpo.translate(0, 0, -(ANCHO - 0.16) / 2); acostar(cuerpo);
  // cabina: vidrio oscuro que se cierra hacia arriba, con techo y parales de lata
  const c = P.cabina, cab = new THREE.Shape(c.map(p => new THREE.Vector2(...p))), vid = new THREE.ExtrudeGeometry(cab, { depth: ANCHO - 0.3, bevelEnabled: false }); vid.translate(0, 0, -(ANCHO - 0.3) / 2); acostar(vid);
  const cerrar = q => { const p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - 0.16 * Math.max(0, (p.getY(i) - P.alto) / (c[2][1] - P.alto)))); q.computeVertexNormals(); return q; };
  const x = (ANCHO - 0.3) / 2 + 0.005, lata = [cuerpo, cerrar(caja(ANCHO - 0.24, 0.07, c[2][0] - c[1][0] + 0.12, 0, c[1][1] + 0.03, (c[1][0] + c[2][0]) / 2))]; cerrar(vid);
  for (const s of [-1, 1]) for (const [a, b] of [[c[0], c[1]], [c[3], c[2]], [[(c[1][0] + c[2][0]) / 2 - 0.06, P.alto], [(c[1][0] + c[2][0]) / 2, c[1][1]]]]) lata.push(barra([s * x, a[1] - 0.02, a[0]], [s * x * 0.84, b[1], b[0]], 0.035));
  for (const s of [-1, 1]) lata.push(caja(0.2, 0.12, 0.1, s * (x + 0.15), P.alto + 0.1, c[3][0] - 0.18));
  malla(unir(lata), pintura, g); malla(vid, m.vidrio, g);
  const oscuro = [caja(ANCHO - 0.3, 0.16, 0.05, 0, 0.42, z1 + 0.01), caja(ANCHO - 0.1, 0.1, P.L - 1.9, 0, 0.3, 0)]; for (const s of [-1, 1]) { oscuro.push(caja(0.02, 0.012, 0.16, s * (ANCHO / 2 + 0.03), P.alto - 0.16, -0.32)); for (const z of [c[3][0] - 0.16, -0.1, c[0][0] + 0.35]) oscuro.push(caja(0.012, P.alto - 0.42, 0.014, s * (ANCHO / 2 + 0.026), (P.alto + 0.36) / 2, z)); } malla(unir(oscuro), m.negro, g);
  malla(unir([-1, 1].map(s => { const q = new THREE.SphereGeometry(0.15, 12, 8); q.scale(1.35, 0.72, 0.5); return q.translate(s * 0.6, P.trompa - 0.2, z1 - 0.03); })), m.faro, g).castShadow = false;
  malla(unir([-1, 1].map(s => caja(0.3, 0.15, 0.05, s * 0.64, P.cola - 0.16, z0 - 0.005))), m.stop, g).castShadow = false;
  malla(unir([caja(0.36, 0.15, 0.02, 0, 0.56, z0 - 0.03), caja(0.36, 0.15, 0.02, 0, 0.48, z1 + 0.05)]), mate("#F2C230"), g);   // placa
  if (taxi) malla(caja(0.62, 0.2, 0.2, 0, c[1][1] + 0.17, -0.35), m.faro, g);
  g.userData.ruedas = ejes.flatMap(z => [-1, 1].map(s => [s * (ANCHO / 2 - 0.08), EJE, z])); return g;
}
/* ---------- moto ---------- */
const R_MOTO = 0.3, EJES_MOTO = [-0.62, 0.66];
function moto(color) {
  const m = materiales(), g = new THREE.Group(), pinta = mate(color, { roughness: 0.3, metalness: 0.3 }), tanque = new THREE.SphereGeometry(0.17, 14, 10); tanque.scale(0.82, 0.72, 1.35); tanque.translate(0, 0.74, 0.12);
  const cola = new THREE.SphereGeometry(0.13, 12, 8); cola.scale(0.9, 0.5, 1.7); cola.translate(0, 0.72, -0.62); const tapa = new THREE.SphereGeometry(0.16, 12, 8); tapa.scale(0.9, 0.9, 0.5); tapa.translate(0, 0.86, 0.5);
  malla(unir([tanque, cola, tapa, arco(R_MOTO + 0.05, 0.065, 0.75, 1.9).translate(0, R_MOTO, EJES_MOTO[1]), arco(R_MOTO + 0.07, 0.065, 1.1, 1.8).translate(0, R_MOTO, EJES_MOTO[0])]), pinta, g);
  const silla = caja(0.24, 0.1, 0.78, 0, 0.78, -0.4); malla(silla, m.cuero, g);
  malla(unir([caja(0.26, 0.28, 0.34, 0, 0.36, 0.08), new THREE.CylinderGeometry(0.1, 0.12, 0.26, 12).translate(0, 0.56, 0.14), barra([0, 0.62, -0.1], [0, R_MOTO, EJES_MOTO[0]], 0.035), barra([0, 0.68, 0.36], [0, 0.3, 0.2], 0.035), caja(0.5, 0.03, 0.06, 0, 0.27, 0.02)]), m.negro, g);
  malla(unir([...[-1, 1].map(s => barra([s * 0.08, 0.92, 0.4], [s * 0.08, R_MOTO, EJES_MOTO[1]], 0.026)), tubo([[-0.36, 1.0, 0.24], [-0.2, 1.02, 0.34], [0, 0.96, 0.38], [0.2, 1.02, 0.34], [0.36, 1.0, 0.24]], 0.018), barra([0.15, 0.26, 0.2], [0.17, 0.3, -0.72], 0.045), ...[-1, 1].flatMap(s => [barra([s * 0.24, 0.99, 0.3], [s * 0.3, 1.2, 0.33], 0.009), new THREE.SphereGeometry(0.055, 8, 6).scale(1.2, 0.8, 0.3).translate(s * 0.3, 1.22, 0.33)])]), m.cromo, g);
  malla(new THREE.SphereGeometry(0.1, 12, 8).scale(1, 1, 0.6).translate(0, 0.86, 0.57), m.faro, g).castShadow = false; malla(caja(0.13, 0.07, 0.04, 0, 0.72, -0.84), m.stop, g).castShadow = false;
  g.userData.ruedas = EJES_MOTO.map(z => [0, R_MOTO, z]); return g;
}
function rueda(radio, ancho, radios) {   // el eje va en x
  const llanta = new THREE.TorusGeometry(radio - ancho * 0.42, ancho * 0.42, 10, 26), rin = [new THREE.TorusGeometry(radio * 0.68, radio * 0.05, 6, 24), new THREE.CylinderGeometry(radio * 0.16, radio * 0.16, ancho * 0.9, 12).rotateX(Math.PI / 2)]; llanta.scale(1, 1, 1.15);
  for (let k = 0; k < radios; k++) { const a = k / radios * TAU; rin.push(caja(radio * 0.68, radio * 0.13, ancho * 0.35, radio * 0.34, 0, 0).rotateZ(a)); } return [llanta.rotateY(Math.PI / 2), unir(rin).rotateY(Math.PI / 2)];
}

/* Quien va en la moto: una persona de la ronda, sentada una vez y convertida en una pieza quieta que se repite */
function figura(R) {
  R.raiz.position.set(0, 0, 0); R.raiz.rotation.set(0, 0, 0); R.raiz.scale.setScalar(1); R.raiz.updateMatrixWorld(true); const g = new THREE.Group(), v = V(), n = V(), q = V();
  R.raiz.traverse(o => { if (!o.isMesh || !o.visible) return; const geo = o.geometry.clone(), p = geo.attributes.position, N = geo.attributes.normal; if (o.isSkinnedMesh) o.skeleton.update();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(o.geometry.attributes.position, i); n.fromBufferAttribute(o.geometry.attributes.normal, i).multiplyScalar(0.01).add(v); if (o.isSkinnedMesh) { o.applyBoneTransform(i, v); o.applyBoneTransform(i, n); } v.applyMatrix4(o.matrixWorld); n.applyMatrix4(o.matrixWorld); q.copy(n).sub(v).normalize(); p.setXYZ(i, v.x, v.y, v.z); N.setXYZ(i, q.x, q.y, q.z); }
    geo.deleteAttribute("skinIndex"); geo.deleteAttribute("skinWeight"); geo.computeBoundingSphere(); const m = new THREE.Mesh(geo, o.material); m.castShadow = true; g.add(m); });
  return g;
}

/* ---------- el tránsito: una sola ruta cerrada. Cada quien guarda distancia, cede el paso y frena si hay alguien en la vía ---------- */
const FLOTA = [["carro", { tipo: "corto", color: "#F2C230", taxi: true }], ["moto", "#C9302C"], ["carro", { tipo: "sedan", color: "#E9EBEC" }], ["moto", "#1F4F9E"], ["moto", "#1E1F22"], ["carro", { tipo: "campero", color: "#7E1F26" }], ["moto", "#2F8A4A"], ["carro", { tipo: "sedan", color: "#2B4C7E" }], ["carro", { tipo: "corto", color: "#F2C230", taxi: true }], ["moto", "#D9701A"], ["carro", { tipo: "campero", color: "#3B4045" }], ["moto", "#C9302C"], ["carro", { tipo: "corto", color: "#1F8A8A" }]];
const ESCALA_CARRO = 2.45, ESCALA_MOTO = 2.45, FRENO = 16, ARRANQUE = 6, SEPARACION = 4.4, MIRA_ADELANTE = 12;   // carros y motos, a la misma escala de la gente
export function crearTransito({ escena, ruta, via, cede, personas, peatones }) {   // cede: { desde, hasta, cruce: [x, z] }, tramo de la ruta (0 a 1) que espera a que pase el otro carril
  const m = materiales(), curva = new THREE.CatmullRomCurve3(ruta.map(p => V(p[0], 0, p[1])), true, "centripetal"); curva.arcLengthDivisions = 900; const largo = curva.getLength(), N = 900, tabla = curva.getSpacedPoints(N);
  const en = (s, r) => { const u = ((s % largo) + largo) % largo / largo * N, i = Math.floor(u); return r.lerpVectors(tabla[i], tabla[(i + 1) % (N + 1)], u - i); };
  const grupo = new THREE.Group(); grupo.userData.suelto = true; escena.add(grupo);
  const gente = personas.map(figura), autos = FLOTA.map(([clase, d], k) => { const g = clase === "carro" ? carro(d) : moto(d), esCarro = clase === "carro"; g.scale.setScalar(esCarro ? ESCALA_CARRO : ESCALA_MOTO); if (!esCarro && gente.length) g.add(gente[k % gente.length].clone()); g.userData.suelto = true; g.traverse(o => { o.userData.suelto = true; }); grupo.add(g);
    return { g, esCarro, s: largo * k / FLOTA.length, v: 0, tope: esCarro ? 13 + k % 3 : 15 + k % 3, medio: esCarro ? 5.3 : 2.4, ruedas: g.userData.ruedas, giro: 0, x: 0, z: 0, y: 0, rumbo: 0 }; });
  const hacerRuedas = (r, w, n, cuantas) => rueda(r, w, n).map((geo, k) => { const q = new THREE.InstancedMesh(geo, k ? m.cromo : m.caucho, cuantas); q.castShadow = !k; q.frustumCulled = false; q.userData.suelto = true; grupo.add(q); return q; });
  const deCarro = hacerRuedas(0.31, 0.2, 7, autos.filter(a => a.esCarro).length * 4), deMoto = hacerRuedas(R_MOTO, 0.11, 9, autos.filter(a => !a.esCarro).length * 2);
  const p = V(), a = V(), b = V(), o = new THREE.Object3D(), mr = new THREE.Matrix4(), cruce = cede ? V(cede.cruce[0], 0, cede.cruce[1]) : null; let visibles = autos.length;
  return {
    grupo, autos, largo,
    encender(f) { m.faro.emissiveIntensity = 0.12 + Math.min(1.6, f * 1.1); m.stop.emissiveIntensity = 0.1 + Math.min(1.1, f * 0.7); },
    cuantos(n) { visibles = Math.min(n, autos.length); autos.forEach((c, k) => { c.g.visible = k < visibles; }); },
    mover(t, dt) {
      const L = autos.filter(c => c.g.visible).sort((x, y) => x.s - y.s), gentes = peatones(); let ic = 0, im = 0;
      L.forEach((c, i) => {
        const otro = L[(i + 1) % L.length]; let libre = L.length > 1 ? ((otro.s - c.s) % largo + largo) % largo - c.medio - otro.medio - SEPARACION : 99;
        // alguien en la vía: se detiene antes de llegar
        for (let d = c.medio; d < c.medio + MIRA_ADELANTE; d += 1.5) { en(c.s + d, p); const y = via(p.x, p.z); if (gentes.some(q => Math.hypot(q.x - p.x, q.z - p.z) < (c.esCarro ? 3.4 : 2.1) && Math.abs(q.y - y) < 3)) { libre = Math.min(libre, d - c.medio - 1.2); break; } }
        if (cruce) { const u = c.s / largo; if (u > cede.desde && u < cede.hasta && L.some(q => q !== c && q.g.visible && (q.s / largo > cede.hasta + 0.02 || q.s / largo < cede.desde - 0.1) && Math.hypot(q.x - cruce.x, q.z - cruce.z) < 13)) libre = Math.min(libre, (cede.hasta - u) * largo - 1); }
        const meta = Math.max(0, Math.min(c.tope, libre * 1.3)); c.v += Math.max(-FRENO * dt, Math.min(ARRANQUE * dt, meta - c.v)); if (libre <= 0.05) c.v = 0; const paso = c.v * dt; c.s = (c.s + paso) % largo; c.giro += paso / (c.esCarro ? 0.31 * ESCALA_CARRO : R_MOTO * ESCALA_MOTO);
        const e = c.esCarro ? 3.2 : 1.55; en(c.s + e, a); en(c.s - e, b); a.y = via(a.x, a.z); b.y = via(b.x, b.z); const rumbo = Math.atan2(a.x - b.x, a.z - b.z), dr = Math.atan2(Math.sin(rumbo - c.rumbo), Math.cos(rumbo - c.rumbo)); c.rumbo = rumbo;
        c.x = (a.x + b.x) / 2; c.z = (a.z + b.z) / 2; c.y = (a.y + b.y) / 2; c.g.position.set(c.x, c.y, c.z); c.g.rotation.set(-Math.atan2(a.y - b.y, Math.hypot(a.x - b.x, a.z - b.z)), rumbo, c.esCarro ? 0 : Math.max(-0.35, Math.min(0.35, -dr / Math.max(dt, 0.01) * 0.25)), "YXZ"); c.g.updateMatrix();
        for (const q of c.ruedas) { o.position.set(...q); o.rotation.set(c.giro, 0, 0); o.updateMatrix(); mr.multiplyMatrices(c.g.matrix, o.matrix); if (c.esCarro) { deCarro.forEach(x => x.setMatrixAt(ic, mr)); ic++; } else { deMoto.forEach(x => x.setMatrixAt(im, mr)); im++; } }
      });
      deCarro.forEach(q => { q.count = ic; q.instanceMatrix.needsUpdate = true; }); deMoto.forEach(q => { q.count = im; q.instanceMatrix.needsUpdate = true; });
    },
    // el que camina no atraviesa un carro: solo frena cuando va hacia él
    choca(x0, z0, x, z, y) { for (const c of autos) { if (!c.g.visible || Math.abs(c.y - y) > 3.2) continue; const fx = Math.sin(c.rumbo), fz = Math.cos(c.rumbo); for (const d of c.esCarro ? [-3.5, 0, 3.5] : [0]) { const cx = c.x + fx * d, cz = c.z + fz * d, r = c.esCarro ? 2.9 : 1.9, n = Math.hypot(x - cx, z - cz); if (n < r && n < Math.hypot(x0 - cx, z0 - cz)) return true; } } return false; }
  };
}

/* ---------- la bicicleta ---------- Las medidas coinciden con la postura de 3d/movimiento.js (PEDALEO) */
export const BICI = { radio: 0.33, atras: -0.5, delante: 0.56, centro: [0.3, 0.03], biela: 0.16 };
export function crearBicicleta(color) {
  const m = materiales(), g = new THREE.Group(), marco = materia("metal", color, { roughness: 0.5, metalness: 0.3, tinte: false }), { radio, atras, delante, centro: [cy, cz], biela } = BICI, dir = [0, 0.8, 0.36], silla = [0, 0.84, -0.16];
  malla(unir([barra([0, cy, cz], dir, 0.02), barra([0, 0.7, -0.115], [0, 0.74, 0.345], 0.018), barra([0, cy, cz], silla, 0.018), ...[-1, 1].flatMap(s => [barra([s * 0.05, cy, cz], [s * 0.05, radio, atras], 0.011), barra([s * 0.03, 0.68, -0.11], [s * 0.05, radio, atras], 0.011)]), barra([0, 0.86, 0.34], [0, 0.72, 0.385], 0.026)]), marco, g);
  malla(arco(radio + 0.035, 0.028, 0.35, 2.5).translate(0, radio, atras), marco, g);
  const asiento = new THREE.SphereGeometry(0.12, 14, 8); asiento.scale(0.85, 0.32, 1.25); asiento.translate(0, 0.865, -0.18); malla(unir([asiento, caja(0.26, 0.02, 0.36, 0, 0.7, -0.52)]), m.cuero, g);
  malla(unir([-1, 1].map(s => barra([s * 0.08, 0.69, -0.52], [s * 0.05, radio, atras], 0.008))), m.cromo, g);
  // dirección: horquilla, manubrio, timbre, canasto y rueda de adelante giran juntos
  const manubrio = new THREE.Group(); manubrio.position.set(0, 0, 0.38); g.add(manubrio); const rel = z => z - 0.38;
  malla(unir([...[-1, 1].map(s => barra([s * 0.045, 0.72, rel(0.385)], [s * 0.045, radio, rel(delante)], 0.012)), barra([0, 0.84, rel(0.345)], [0, 0.98, rel(0.31)], 0.014), tubo([[-0.29, 0.97, rel(0.16)], [-0.24, 1.0, rel(0.25)], [-0.1, 1.0, rel(0.31)], [0, 0.98, rel(0.31)], [0.1, 1.0, rel(0.31)], [0.24, 1.0, rel(0.25)], [0.29, 0.97, rel(0.16)]], 0.012, 24)]), m.cromo, manubrio);
  malla(unir([-1, 1].map(s => barra([s * 0.295, 0.967, rel(0.13)], [s * 0.262, 0.99, rel(0.22)], 0.019))), m.cuero, manubrio); malla(new THREE.SphereGeometry(0.03, 10, 6, 0, TAU, 0, Math.PI / 2).translate(0.13, 1.01, rel(0.3)), m.cromo, manubrio);
  { const cesta = [], a = 0.15, h = 0.2, z = rel(0.52); for (let k = 0; k <= 4; k++) { const y = 0.74 + h * k / 4, r = a * (0.82 + 0.18 * k / 4); cesta.push(tubo([[-r, y, z - r * 0.75], [r, y, z - r * 0.75], [r, y, z + r * 0.75], [-r, y, z + r * 0.75], [-r, y, z - r * 0.75]], 0.008, 28, 5)); } for (let k = 0; k < 14; k++) { const u = k / 14 * TAU, c = Math.cos(u), s = Math.sin(u), q = 1 / Math.max(Math.abs(c), Math.abs(s)); cesta.push(barra([c * q * a * 0.82, 0.74, z + s * q * a * 0.6], [c * q * a, 0.94, z + s * q * a * 0.75], 0.005)); } cesta.push(caja(0.24, 0.012, 0.18, 0, 0.74, z)); malla(unir(cesta), materia("madera", "#C49A5A"), manubrio); }
  malla(arco(radio + 0.035, 0.026, 0.9, 1.9).translate(0, radio, rel(delante)), marco, manubrio);
  const llantas = [[g, atras], [manubrio, rel(delante)]].map(([padre, z]) => { const r = new THREE.Group(); r.position.set(0, radio, z); padre.add(r); malla(new THREE.TorusGeometry(radio - 0.018, 0.018, 8, 36).rotateY(Math.PI / 2), m.caucho, r); const ray = [new THREE.TorusGeometry(radio - 0.042, 0.009, 6, 32).rotateY(Math.PI / 2), new THREE.CylinderGeometry(0.022, 0.022, 0.09, 10).rotateZ(Math.PI / 2)]; for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, l = radio - 0.04; ray.push(barra([(k % 2 ? 1 : -1) * 0.03, 0, 0], [0, Math.cos(a) * l, Math.sin(a) * l], 0.0025)); } malla(unir(ray), m.cromo, r); return r; });
  const bielas = new THREE.Group(); bielas.position.set(0, cy, cz); g.add(bielas); const plato = new THREE.TorusGeometry(0.085, 0.012, 6, 28).rotateY(Math.PI / 2).translate(-0.06, 0, 0); malla(unir([plato, barra([-0.09, 0, 0], [0.09, 0, 0], 0.014), barra([0.085, 0, 0], [0.085, biela, 0], 0.012), barra([-0.085, 0, 0], [-0.085, -biela, 0], 0.012), ...[0, 1, 2, 3, 4].map(k => barra([-0.06, 0, 0], [-0.06, Math.cos(k * 1.2566) * 0.085, Math.sin(k * 1.2566) * 0.085], 0.007))]), m.cromo, bielas);
  const pedales = [1, -1].map(s => { const p = malla(caja(0.09, 0.022, 0.085, 0, 0, 0), m.negro, g); p.userData.lado = s; return p; });
  malla(unir([0.085, -0.085].map(y => barra([-0.06, cy + y, cz], [-0.06, radio + y * 0.42, atras], 0.005))), m.negro, g); const pata = malla(barra([0.05, 0.3, -0.12], [0.2, 0.01, -0.2], 0.009), m.cromo, g);
  // luces: blanca adelante, roja atrás. Alumbran cuando alguien va montado de noche; quietas, apenas reflejan
  const blanca = mate("#FFF8E4", { emissive: "#FFEFC2", emissiveIntensity: 0.1, roughness: 0.25 }), roja = mate("#B3201C", { emissive: "#FF2A1E", emissiveIntensity: 0.1, roughness: 0.35 });
  malla(unir([new THREE.CylinderGeometry(0.045, 0.03, 0.08, 16).rotateX(Math.PI / 2).translate(0, 0.9, rel(0.4)), barra([0, 0.9, rel(0.36)], [0, 0.93, rel(0.33)], 0.01)]), m.negro, manubrio); malla(new THREE.SphereGeometry(0.043, 14, 8, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.5).translate(0, 0.9, rel(0.44)), blanca, manubrio).castShadow = false;
  malla(new THREE.SphereGeometry(0.032, 12, 8).scale(1.3, 1, 0.6).translate(0, 0.66, -0.71), roja, g).castShadow = false;
  let giro = 0, pedal = 0;
  // avance: metros que rodó; manda: cuánto gira el manubrio; pedalea: si quien va encima está dándole
  const mover = (avance, manda, pedalea) => { giro += avance / radio; if (pedalea) pedal += avance / radio * 0.42; llantas.forEach(r => { r.rotation.x = giro; }); manubrio.rotation.y = manda; bielas.rotation.x = pedal; for (const p of pedales) { const s = p.userData.lado; p.position.set(s * 0.135, cy + Math.cos(pedal) * biela * s, cz + Math.sin(pedal) * biela * s); } return pedal; }; mover(0, 0, false);
  return { grupo: g, mover, encender: f => { blanca.emissiveIntensity = 0.1 + f * 2.6; roja.emissiveIntensity = 0.1 + f * 2; }, estacionada: si => { pata.visible = si; g.rotation.z = si ? 0.07 : 0; if (si) manubrio.rotation.y = 0.35; } };
}
