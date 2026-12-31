// La falda de prenses como tela de verdad: 18 prenses, 72 columnas por 11 filas de puntos con masa unidos por hilos.
// Se calcula en el mundo, así que correr, frenar o girar la mueven sola. Integración de Verlet con pasos fijos.
const PRENSES = 18, POR_PRENSE = 4, COL = PRENSES * POR_PRENSE, FIL = 12, LARGO = 0.355, VUELO = 0.62, TAU = Math.PI * 2;
const GRAVEDAD = -9.8, AIRE = 0.985, ACOMPANA = 0.88;   // ACOMPANA: qué parte del aire se mueve con el cuerpo; el resto echa la tela hacia atrás
const SUELTA = 0.13, SUBE = 0.035;   // hasta dónde se aparta el ruedo de su lugar, en metros. La falda se mueve, pero siempre cubre
const PLIEGUE = [0, 1, 1, 0], AVANCE = [0, 0.1, 0.74, 0.86];   // la cara del prense sale y el doblez entra

export function crearFalda(THREE, { info, huesos, enReposo, material, raiz, ligera = false }) {
  const PASO = ligera ? 1 / 60 : 1 / 90, VUELTAS = ligera ? 3 : 5;   // en el celular, menos cuentas por segundo
  const N = COL * FIL, reposo = new Float32Array(N * 3), P = new Float32Array(N * 3), A = new Float32Array(N * 3), W = new Float32Array(N), cadera = huesos("cadera"), C0 = enReposo("cadera"), talle = info.talle, K = talle.length;
  const radio = a => { const f = ((a / TAU) % 1 + 1) % 1 * K, i = Math.floor(f), k = f - i; return talle[i % K] * (1 - k) + talle[(i + 1) % K] * k; };
  for (let f = 0; f < FIL; f++) for (let c = 0; c < COL; c++) {
    const t = f / (FIL - 1), a = (Math.floor(c / POR_PRENSE) + AVANCE[c % POR_PRENSE]) / PRENSES * TAU, hondo = (0.0035 + 0.017 * t) * PLIEGUE[c % POR_PRENSE], r = radio(a) + 0.002 + LARGO * VUELO * 0.55 * Math.pow(t, 0.85) + hondo, i = (f * COL + c) * 3;
    reposo[i] = Math.sin(a) * r - C0.x; reposo[i + 1] = info.cintura - 0.004 - t * LARGO - C0.y; reposo[i + 2] = 0.02 + Math.cos(a) * r - C0.z; W[f * COL + c] = f === 0 ? 0 : 1;
  }
  /* hilos: [a, b, largo, cuánto cede al encogerse] */
  const hilos = [], une = (a, b, cede) => { const x = reposo[a * 3] - reposo[b * 3], y = reposo[a * 3 + 1] - reposo[b * 3 + 1], z = reposo[a * 3 + 2] - reposo[b * 3 + 2]; hilos.push([a, b, Math.hypot(x, y, z), cede]); };
  for (let f = 0; f < FIL; f++) for (let c = 0; c < COL; c++) { const i = f * COL + c, d = f * COL + (c + 1) % COL; if (f) une(i, d, 0.35); if (f < FIL - 1) { une(i, i + COL, 1); une(i, d + COL, 0.3); une(d, i + COL, 0.3); } if (f < FIL - 2) une(i, i + 2 * COL, 0.5); }
  const hA = Uint16Array.from(hilos, h => h[0]), hB = Uint16Array.from(hilos, h => h[1]), hL = Float32Array.from(hilos, h => h[2]), hC = Float32Array.from(hilos, h => h[3]), H = hilos.length;

  /* ---------- el cuerpo que empuja la tela ---------- */
  const cuerpos = [["musloI", "rodillaI", 0.102, 0.08], ["musloD", "rodillaD", 0.102, 0.08], ["rodillaI", "tobilloI", 0.056, 0.05], ["rodillaD", "tobilloD", 0.056, 0.05]].map(([a, b, ra, rb]) => ({ a: huesos(a), b: huesos(b), ra: ra + 0.008, rb: rb + 0.008, p: new THREE.Vector3(), q: new THREE.Vector3() }));
  const M = new THREE.Matrix4(), v = new THREE.Vector3();

  /* ---------- la malla: la columna se repite al cerrar para que la tela no tenga costura en la textura ---------- */
  const geo = new THREE.BufferGeometry(), NV = (COL + 1) * FIL, pos = new Float32Array(NV * 3), nor = new Float32Array(NV * 3), uv = new Float32Array(NV * 2), col = new Float32Array(NV * 3), idx = [];
  for (let f = 0; f < FIL; f++) for (let c = 0; c <= COL; c++) { const i = f * (COL + 1) + c, s = (0.6 + 0.4 * PLIEGUE[c % POR_PRENSE]) * (0.8 + 0.2 * f / (FIL - 1)); uv[i * 2] = c / COL * 4; uv[i * 2 + 1] = 1 - f / (FIL - 1); col.set([s, s, s], i * 3); if (f < FIL - 1 && c < COL) { const a = i, b = i + 1, d = i + COL + 1, e = d + 1; idx.push(a, d, b, b, d, e); } }
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); geo.setAttribute("color", new THREE.BufferAttribute(col, 3)); geo.setIndex(idx);
  const malla = new THREE.Mesh(geo, material); malla.frustumCulled = false; malla.castShadow = malla.receiveShadow = true; malla.name = "falda"; malla.matrixAutoUpdate = false; malla.matrixWorldAutoUpdate = false;   // sus puntos ya están en el mundo

  let resto = 0, lista = false, viva = true, tiempo = 0;
  /* al pedalear, saltar o sentarse el muslo sube: la tela que lo tapa gira con él, poco en la pretina y del todo en el ruedo. Así siempre cubre */
  const doblada = new Float32Array(N * 3), SUBE_MUSLO = [0.3, 0.85], paso01 = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }; let rep = reposo;
  const piernas = ["I", "D"].map(l => { const j = enReposo("muslo" + l).clone().sub(C0), d = enReposo("rodilla" + l).clone().sub(enReposo("muslo" + l)).normalize(); return { hueso: huesos("muslo" + l), j, d, q: null, s: 0, v: new THREE.Vector3() }; });
  function doblar() {
    let algo = 0; for (const p of piernas) { const q = p.hueso.quaternion; p.q = q; p.v.copy(p.d).applyQuaternion(q); p.s = paso01(...SUBE_MUSLO, Math.atan2(p.v.z, -p.v.y)); algo = Math.max(algo, p.s); }
    if (algo < 0.001) { rep = reposo; return; } rep = doblada; const [I, D] = piernas;
    for (let n = 0; n < N; n++) {
      const i = n * 3, f = Math.floor(n / COL) / (FIL - 1), x = reposo[i], y = reposo[i + 1], z = reposo[i + 2], a = paso01(0.02, 0.6, f) * (0.4 + 0.6 * paso01(-0.09, 0.05, z + C0.z)), lado = paso01(-0.05, 0.05, x), wI = a * lado * I.s, wD = a * (1 - lado) * D.s;
      let qx = I.q.x * wI + D.q.x * wD, qy = I.q.y * wI + D.q.y * wD, qz = I.q.z * wI + D.q.z * wD, qw = 1 - wI - wD + I.q.w * wI + D.q.w * wD; const l = 1 / Math.hypot(qx, qy, qz, qw); qx *= l; qy *= l; qz *= l; qw *= l;
      const jx = D.j.x + (I.j.x - D.j.x) * lado, jy = I.j.y, jz = I.j.z, px = x - jx, py = y - jy, pz = z - jz, tx = 2 * (qy * pz - qz * py), ty = 2 * (qz * px - qx * pz), tz = 2 * (qx * py - qy * px);
      doblada[i] = jx + px + qw * tx + qy * tz - qz * ty; doblada[i + 1] = jy + py + qw * ty + qz * tx - qx * tz; doblada[i + 2] = jz + pz + qw * tz + qx * ty - qy * tx;
    }
  }
  const alReposo = (i, m) => { const e = m.elements, x = rep[i], y = rep[i + 1], z = rep[i + 2]; v.set(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); };
  function empujar(i, c, esc) {   // saca el punto de una pierna, que es una cápsula que se adelgaza
    const x = P[i], y = P[i + 1], z = P[i + 2], a = c.p, b = c.q, bx = b.x - a.x, by = b.y - a.y, bz = b.z - a.z, t = Math.max(-0.1, Math.min(1, ((x - a.x) * bx + (y - a.y) * by + (z - a.z) * bz) / (bx * bx + by * by + bz * bz))), dx = x - a.x - bx * t, dy = y - a.y - by * t, dz = z - a.z - bz * t, r = (c.ra + (c.rb - c.ra) * Math.max(0, t)) * esc, d2 = dx * dx + dy * dy + dz * dz;
    if (d2 >= r * r || d2 < 1e-10) return; const d = Math.sqrt(d2), k = (r - d) / d; P[i] += dx * k; P[i + 1] += dy * k; P[i + 2] += dz * k; A[i] += (P[i] - A[i]) * 0.25; A[i + 2] += (P[i + 2] - A[i + 2]) * 0.25;   // roce con la piel
  }
  // la falda se aparta de su forma hasta un límite que crece hacia el ruedo
  function sujetar(esc) {
    for (let n = COL; n < N; n++) { const i = n * 3, f = Math.floor(n / COL) / (FIL - 1); alReposo(i, M); const dx = P[i] - v.x, dz = P[i + 2] - v.z, d = Math.hypot(dx, dz), m = (0.012 + SUELTA * f) * esc, alto = v.y + SUBE * f * esc; if (d > m) { P[i] = v.x + dx * m / d; P[i + 2] = v.z + dz * m / d; } if (P[i + 1] > alto) P[i + 1] = alto; }
  }
  const vel = new THREE.Vector3(), antes = new THREE.Vector3();
  function unPaso(viento, esc) {
    tiempo += PASO; const h2 = PASO * PASO, vx = viento ? viento.x : 0, vz = viento ? viento.z : 0, q = (1 - AIRE) * ACOMPANA * PASO, ax = vel.x * q, ay = vel.y * q, az = vel.z * q;
    for (let n = COL; n < N; n++) { const i = n * 3, f = Math.floor(n / COL) / (FIL - 1), x = P[i], y = P[i + 1], z = P[i + 2], r = 0.6 + 0.4 * Math.sin(tiempo * 2.3 + x * 5 + z * 4);
      P[i] = x + (x - A[i]) * AIRE + ax + vx * r * h2; P[i + 1] = y + (y - A[i + 1]) * AIRE + ay + GRAVEDAD * esc * h2; P[i + 2] = z + (z - A[i + 2]) * AIRE + az + vz * r * h2; A[i] = x; A[i + 1] = y; A[i + 2] = z;
      alReposo(i, M); const k = 0.02 * (1 - f) + 0.0035; P[i] += (v.x - P[i]) * k; P[i + 1] += (v.y - P[i + 1]) * k; P[i + 2] += (v.z - P[i + 2]) * k; }   // la plancha: el prense recuerda su forma, más arriba que en el ruedo
    for (let u = 0; u < VUELTAS; u++) {
      for (let j = 0; j < H; j++) { const a = hA[j] * 3, b = hB[j] * 3, dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, L = hL[j] * esc; let e = (d - L) / d; if (e < 0) e *= hC[j]; const wa = W[hA[j]], wb = W[hB[j]], s = wa + wb; if (!s) continue; e /= s; P[a] += dx * e * wa; P[a + 1] += dy * e * wa; P[a + 2] += dz * e * wa; P[b] -= dx * e * wb; P[b + 1] -= dy * e * wb; P[b + 2] -= dz * e * wb; }
      if (u === VUELTAS - 2) sujetar(esc);
      if (u % 2 === 0 || u === VUELTAS - 1) for (let n = COL; n < N; n++) for (const c of cuerpos) empujar(n * 3, c, esc);
    }
  }
  function pintar() {
    for (let f = 0; f < FIL; f++) for (let c = 0; c <= COL; c++) { const i = (f * (COL + 1) + c) * 3, k = (f * COL + c % COL) * 3; pos[i] = P[k]; pos[i + 1] = P[k + 1]; pos[i + 2] = P[k + 2]; }
    geo.computeVertexNormals(); for (let f = 0; f < FIL; f++) { const a = f * (COL + 1) * 3, b = a + COL * 3; for (let k = 0; k < 3; k++) { const s = nor[a + k] + nor[b + k]; nor[a + k] = nor[b + k] = s; } }
    geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
  }
  return {
    malla, puntos: P, hilos: H, get viva() { return viva; }, set viva(x) { viva = x; lista = false; },
    paso(dt, viento) {
      M.copy(cadera.matrixWorld); const esc = raiz.getWorldScale(v).x;
      doblar(); cuerpos.forEach(c => { c.a.getWorldPosition(c.p); c.b.getWorldPosition(c.q); });
      v.setFromMatrixPosition(M); if (lista && dt > 0) vel.copy(v).sub(antes).divideScalar(dt); else vel.set(0, 0, 0); antes.copy(v);
      alReposo(0, M); if (lista && Math.hypot(v.x - P[0], v.y - P[1], v.z - P[2]) > 0.6 * esc) lista = false;   // un salto de lugar no es viento
      if (!lista || !viva) { for (let i = 0; i < N * 3; i += 3) { alReposo(i, M); P[i] = A[i] = v.x; P[i + 1] = A[i + 1] = v.y; P[i + 2] = A[i + 2] = v.z; } lista = true; resto = 0; if (viva) for (let k = 0; k < 40; k++) unPaso(null, esc); pintar(); return; }
      resto = Math.min(resto + dt, PASO * 6); const n = Math.floor(resto / PASO); resto -= n * PASO;
      const de = []; for (let c = 0; c < COL; c++) de.push(P[c * 3], P[c * 3 + 1], P[c * 3 + 2]);
      for (let k = 1; k <= n; k++) { for (let c = 0; c < COL; c++) { const i = c * 3, q = k / n; alReposo(i, M); P[i] = de[i] + (v.x - de[i]) * q; P[i + 1] = de[i + 1] + (v.y - de[i + 1]) * q; P[i + 2] = de[i + 2] + (v.z - de[i + 2]) * q; } unPaso(viento, esc); }
      pintar();
    }
  };
}
