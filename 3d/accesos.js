// Rampas, escaleras y pasarelas: la pieza que se ve y, a la vez, por dónde se camina (3d/fisica.js).
import * as THREE from "three";
import { materia } from "./materiales.js";
import { repetir } from "./repetidos.js";
const ALTO_BARANDA = 0.85, GRUESO = 0.07, HUELLA = 0.3;
let MAT = null;
const materiales = () => MAT || (MAT = { piedra: materia("piedra", "#E4DCCB", { metros: true }), franja: materia("piedra", "#C9A15A", { metros: true }), hierro: materia("metal", "#2E3036", { metros: true, roughness: 0.42, metalness: 0.85 }), pasamano: materia("madera", "#7A5230", { metros: true }), tabla: materia("madera", "#ffffff", { metros: true }) });

// tipo: "rampa", "escalera" o "pasarela". De abajo [x, y, z] hasta arriba [x, y, z]. fondo: hasta dónde baja la obra
export function crearAcceso(mundo, fisica, { tipo, abajo, arriba, ancho, fondo, barandas = true }) {
  const M = materiales(), dx = arriba[0] - abajo[0], dz = arriba[2] - abajo[2], L = Math.hypot(dx, dz), giro = Math.atan2(dx, dz), sube = arriba[1] - abajo[1], base = (fondo ?? Math.min(abajo[1], arriba[1]) - 0.3) - abajo[1];
  const g = new THREE.Group(); g.position.set(...abajo); g.rotation.y = giro; mundo.escena.add(g);
  const alto = z => sube * z / L, poner = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  if (tipo === "rampa") {
    // una caja con la cara de arriba inclinada
    const geo = new THREE.BoxGeometry(ancho, 1, L), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const z = p.getZ(i) + L / 2; p.setY(i, p.getY(i) > 0 ? alto(z) + 0.012 : base); p.setZ(i, z); }
    geo.computeVertexNormals(); poner(geo, M.piedra);
    // franjas antideslizantes, para que se note la pendiente
    const n = Math.floor(L / 0.32), franjas = []; for (let i = 0; i < n; i++) { const z = (i + 0.5) * L / n; franjas.push({ x: 0, y: alto(z) + 0.014, z, inclina: -Math.atan2(sube, L) }); }
    repetir(g, new THREE.BoxGeometry(ancho - 0.24, 0.012, 0.05), M.franja, franjas, { sombra: false });
  } else if (tipo === "escalera") {
    const n = Math.max(2, Math.round(sube / 0.17)), h = L / n;
    for (let i = 0; i < n; i++) { const top = sube * (i + 1) / n, e = poner(new THREE.BoxGeometry(ancho, top - base, h), M.piedra); e.position.set(0, (top + base) / 2, (i + 0.5) * h); const f = poner(new THREE.BoxGeometry(ancho, 0.02, 0.05), M.franja); f.position.set(0, top + 0.002, i * h + 0.03); }
  } else {
    const n = Math.round(L / 0.17), tablas = []; for (let i = 0; i < n; i++) { const z = (i + 0.5) * L / n; tablas.push({ x: 0, y: alto(z) - 0.025, z, s: [0.98 + 0.04 * Math.abs(Math.sin(i * 7.3)), 1, 1], tono: ["#8F6238", "#9C6E42", "#83582F"][(i * 5) % 3], inclina: -Math.atan2(sube, L) }); }
    repetir(g, new THREE.BoxGeometry(ancho, 0.05, L / n - 0.015), M.tabla, tablas);
    for (const s of [-1, 1]) { const v = poner(new THREE.BoxGeometry(0.1, 0.16, Math.hypot(L, sube)), M.pasamano); v.position.set(s * (ancho / 2 - 0.12), alto(L / 2) - 0.13, L / 2); v.rotation.x = -Math.atan2(sube, L); for (const t of [0.25, 0.75]) { const q = poner(new THREE.BoxGeometry(0.12, alto(L * t) - base, 0.12), M.pasamano); q.position.set(s * (ancho / 2 - 0.12), (alto(L * t) + base) / 2 - 0.1, L * t); } }
  }
  const mundoDe = (lx, lz) => [abajo[0] + lx * Math.cos(giro) + lz * Math.sin(giro), abajo[2] - lx * Math.sin(giro) + lz * Math.cos(giro)];
  const local = (x, z) => { const a = x - abajo[0], b = z - abajo[2]; return [a * Math.cos(giro) - b * Math.sin(giro), a * Math.sin(giro) + b * Math.cos(giro)]; };
  fisica.superficie((x, z) => { const [a, b] = local(x, z); return Math.abs(a) <= ancho / 2 && b >= -0.05 && b <= L + 0.05; }, (x, z) => abajo[1] + Math.max(0, Math.min(sube > 0 ? sube : 0, alto(local(x, z)[1]))));
  if (barandas) for (const s of [-1, 1]) {
    const lx = s * (ancho / 2 + GRUESO / 2), n = Math.max(2, Math.ceil(L / 0.8) + 1), postes = [], angulo = -Math.atan2(sube, L), largo = Math.hypot(L, sube);
    for (let i = 0; i < n; i++) { const z = 0.04 + (L - 0.08) * i / (n - 1); postes.push({ x: lx, y: alto(z) + ALTO_BARANDA / 2, z, s: [1, ALTO_BARANDA, 1] }); }
    repetir(g, new THREE.BoxGeometry(0.045, 1, 0.045), M.hierro, postes);
    const mano = poner(new THREE.BoxGeometry(0.075, 0.06, largo), M.pasamano); mano.position.set(lx, alto(L / 2) + ALTO_BARANDA, L / 2); mano.rotation.x = angulo;
    const media = poner(new THREE.BoxGeometry(0.03, 0.03, largo), M.hierro); media.position.set(lx, alto(L / 2) + ALTO_BARANDA * 0.5, L / 2); media.rotation.x = angulo;
    const [cx, cz] = mundoDe(lx, L / 2); fisica.caja(cx, cz, GRUESO, L, giro, [abajo[1] - 0.6, Math.max(abajo[1], arriba[1]) + ALTO_BARANDA], { pasaVista: true });
  }
  return g;
}
// una rampa que baja hasta tocar el terreno, sin pasar de la pendiente dada
export function pieEnTerreno(mundo, [x, y, z], [ux, uz], pendiente, minimo = 1.2) {
  let L = minimo; for (; L < 9; L += 0.1) if (y - mundo.alturaLocal(x + ux * L, z + uz * L) <= L * pendiente) break;
  return [x + ux * L, mundo.alturaLocal(x + ux * L, z + uz * L), z + uz * L];
}
