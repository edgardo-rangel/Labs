// Cabezas de los guías de LIVIMA (Mati, Yine y Arte), esculpidas al abrir la página.
// No se descarga ningún modelo: la forma sale de medidas tomadas de las ilustraciones oficiales.
// Medidas en metros, con el origen en la articulación del cuello. +x es la izquierda del personaje y +z el frente.

const RASGOS = {
  mati: {
    piel: "#D67830", rubor: "#D2502E", sombraPiel: "#9A4A20", pelo: "#24150D", peloClaro: "#85522A", iris: ["#24120A", "#7A431C"], peinado: "rizos",
    ojo: { x: 0.0395, y: -0.013, ancho: 0.0226, alto: 0.0208, iris: 0.88, pestana: 1 }, ceja: { y: 0.027, grosor: 0.0078, arco: 0.0115 },
    nariz: { y: -0.043, ancho: 0.0085 }, boca: { y: -0.0715, ancho: 0.029, alto: 0.018, gesto: "risa" }, oreja: 1, cara: { ancho: 0.086, largo: 0.1195, filo: 1.62, lleno: 2.05 }, cuello: 1
  },
  yine: {
    piel: "#CB7335", rubor: "#CC4A30", sombraPiel: "#8E4520", pelo: "#21140D", peloClaro: "#85552F", iris: ["#2A150B", "#8A4E22"], peinado: "mono",
    ojo: { x: 0.0385, y: -0.012, ancho: 0.0225, alto: 0.0183, iris: 0.95, pestana: 1.45 }, ceja: { y: 0.0245, grosor: 0.0082, arco: 0.0085 },
    nariz: { y: -0.043, ancho: 0.0078 }, boca: { y: -0.073, ancho: 0.0235, alto: 0.014, gesto: "sonrisa" }, oreja: 0.86, cara: { ancho: 0.083, largo: 0.1175, filo: 1.62, lleno: 2.0 }, cuello: 0.94
  },
  arte: {
    piel: "#C26A2E", rubor: "#C04A26", sombraPiel: "#84401C", pelo: "#1C110B", peloClaro: "#633D22", iris: ["#24130A", "#80481F"], peinado: "ondas",
    ojo: { x: 0.0375, y: -0.006, ancho: 0.0198, alto: 0.0152, iris: 1.0, pestana: 0.85 }, ceja: { y: 0.0215, grosor: 0.0092, arco: 0.0085 },
    nariz: { y: -0.044, ancho: 0.0092 }, boca: { y: -0.077, ancho: 0.028, alto: 0.0125, gesto: "dientes" }, oreja: 0.9, cara: { ancho: 0.083, largo: 0.1265, filo: 1.7, lleno: 2.15 }, cuello: 1.14
  }
};

const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const suave = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
function elipsoide(x, y, z, cx, cy, cz, rx, ry, rz) {
  const px = x - cx, py = y - cy, pz = z - cz, k0 = Math.hypot(px / rx, py / ry, pz / rz), k1 = Math.hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
  return k1 < 1e-9 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1;
}
function cono(x, y, z, a, b, ra, rb) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t);
}
function azarCon(semilla) { return () => { semilla = semilla + 0x6D2B79F5 | 0; let t = Math.imul(semilla ^ semilla >>> 15, 1 | semilla); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export function crearCabeza(THREE, quien = "mati", { ligera = false } = {}) {
  const R = RASGOS[quien], V = (x, y, z) => new THREE.Vector3(x, y, z), raiz = new THREE.Group(), azar = azarCon(77);

  /* ---------- la forma del rostro ---------- */
  function rostro(x, y, z) {
    const ax = Math.abs(x);
    let d = elipsoide(x, y, z, 0, 0.042, -0.014, 0.091, 0.108, 0.104);                 // cráneo
    // de los pómulos al mentón el ancho sigue una sola curva, siempre hacia afuera: sin hundirse entre el cachete y el mentón
    const F = R.cara, t = y < 0 ? -y / F.largo : y / 0.125, centro = 0.033 + (y < 0 ? 0.013 * t : 0);
    const seccion = Math.pow(Math.hypot(x / F.ancho, (z - centro) / 0.064), F.filo) + Math.pow(t, y < 0 ? F.lleno : 2.2) - 1;
    d = smin(d, seccion * 0.056, 0.03);
    d = smin(d, elipsoide(ax, y, z, 0.031, -0.046, 0.054, 0.029, 0.03, 0.033), 0.022);      // cachete: un volumen suave al frente
    d = smin(d, elipsoide(x, y, z, 0, 0.021 - F.largo, 0.06, 0.0125, 0.012, 0.014), 0.02);             // mentón: apenas adelantado
    d += 0.0045 * Math.exp(-(((ax - R.ojo.x) / 0.03) ** 2 + ((y - R.ojo.y - 0.004) / 0.024) ** 2)) * suave(0.03, 0.07, z);   // cuencas
    d = smin(d, cono(x, y, z, [0, R.nariz.y + 0.026, 0.09], [0, R.nariz.y, 0.1045], 0.003, R.nariz.ancho), 0.014);           // nariz corta
    return d;
  }
  const normalDe = (f, x, y, z, e = 0.0012) => V(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize();
  function radio(f, dx, dy, dz, tope = 0.24) { let a = 0, b = tope; for (let i = 0; i < 26; i++) { const m = (a + b) / 2; if (f(dx * m, dy * m, dz * m) < 0) a = m; else b = m; } return a; }
  const frenteEn = (x, y) => { let a = 0, b = 0.2; for (let i = 0; i < 26; i++) { const m = (a + b) / 2; if (rostro(x, y, m) < 0) a = m; else b = m; } return a; };

  const cPiel = new THREE.Color(R.piel), cRubor = new THREE.Color(R.rubor), cSombra = new THREE.Color(R.sombraPiel);
  const matPiel = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.62, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color("#FFB37A"), emissive: cPiel.clone().multiplyScalar(0.5), emissiveIntensity: 0.16 });

  function mallaPolar(f, nA, nP, colorDe) {
    const pos = [], nor = [], col = [], idx = [], c = new THREE.Color();
    for (let j = 0; j <= nP; j++) for (let i = 0; i <= nA; i++) {
      const u = i / nA * 2 - 1, az = Math.PI * (0.55 * u + 0.45 * u * u * u), po = Math.PI * Math.min(0.9995, Math.max(0.0005, j / nP));
      const dx = Math.sin(po) * Math.sin(az), dy = Math.cos(po), dz = Math.sin(po) * Math.cos(az), r = radio(f, dx, dy, dz), x = dx * r, y = dy * r, z = dz * r, n = normalDe(f, x, y, z);
      pos.push(x, y, z); nor.push(n.x, n.y, n.z); colorDe(c, x, y, z, n); col.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < nP; j++) for (let i = 0; i < nA; i++) { const a = j * (nA + 1) + i, b = a + nA + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
  }
  const poner = (geo, mat, padre = raiz) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; padre.add(m); return m; };
  poner(mallaPolar(rostro, ligera ? 56 : 88, ligera ? 44 : 72, (c, x, y, z, n) => {
    c.copy(cPiel);
    const ax = Math.abs(x);
    c.lerp(cRubor, 0.34 * Math.exp(-(((ax - 0.056) / 0.022) ** 2 + ((y + 0.046) / 0.016) ** 2)) * suave(0.02, 0.06, z));
    c.lerp(cRubor, 0.3 * Math.exp(-((x / 0.011) ** 2 + ((y - R.nariz.y) / 0.01) ** 2)) * suave(0.09, 0.11, z));
    c.lerp(cSombra, 0.5 * suave(-0.35, -1, n.y) + 0.35 * suave(0.045, 0.085, y));   // bajo el mentón y junto al pelo
  }), matPiel);

  /* cuello */
  {
    const perf = [[0.043, -0.2], [0.038, -0.18], [0.035, -0.155], [0.035, -0.125], [0.038, -0.09], [0.042, -0.06], [0.044, -0.03]].map(p => new THREE.Vector2(...p));
    const g = new THREE.LatheGeometry(new THREE.SplineCurve(perf).getPoints(16), 28), p = g.attributes.position, col = [], c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { c.copy(cPiel).lerp(cSombra, 0.25 + 0.45 * suave(-0.165, -0.105, p.getY(i))); col.push(c.r, c.g, c.b); }
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); const cu = poner(g, matPiel); cu.position.z = -0.012; cu.scale.set(R.cuello, 1, R.cuello); cu.name = "cuello";
  }

  /* orejas: un disco ovalado con borde, pliegue y hueco */
  for (const s of [1, -1]) {
    const nA = 36, nR = 14, pos = [], col = [], idx = [], c = new THREE.Color();
    const perfil = (r, a) => {
      const x = Math.cos(a) * r, y = Math.sin(a) * r, helice = suave(-0.95, -0.35, Math.sin(a) - 0.25 * Math.cos(a)), hx = (x - 0.3) * 1.25, hy = (y + 0.02) * 0.8;   // la hélice se pierde en el lóbulo
      return { z: 0.0058 * helice * Math.exp(-(((r - 0.86) / 0.1) ** 2)) - 0.0065 * Math.exp(-(hx * hx / 0.09 + hy * hy / 0.14)) + 0.003 * Math.exp(-(((Math.hypot(hx + 0.12, hy) - 0.52) / 0.1) ** 2)) * suave(0.35, -0.1, x), s: 0.95 * Math.exp(-(hx * hx / 0.08 + hy * hy / 0.13)) + 0.45 * helice * Math.exp(-(((r - 0.68) / 0.07) ** 2)) };
    };
    for (const cara of [1, -1]) for (let j = 0; j <= nR; j++) for (let i = 0; i <= nA; i++) {
      const r = j / nR, a = i / nA * Math.PI * 2, arriba = Math.sin(a), ancho = 0.0225 * (1 + 0.16 * arriba), x = Math.cos(a) * r * ancho, y = Math.sin(a) * r * 0.034;
      const canto = Math.sqrt(Math.max(0, 1 - r * r)), z = cara > 0 ? perfil(r, a).z * suave(1.0, 0.9, r) + 0.0022 * canto : -0.006 * canto - 0.0012 * canto;
      pos.push(x * s, y, z);
      c.copy(cPiel).lerp(cRubor, 0.18); if (cara > 0) c.lerp(cSombra, Math.min(0.9, perfil(r, a).s)); col.push(c.r, c.g, c.b);
    }
    const por = (nR + 1) * (nA + 1);
    for (let k = 0; k < 2; k++) for (let j = 0; j < nR; j++) for (let i = 0; i < nA; i++) { const q = k * por + j * (nA + 1) + i, b = q + nA + 1; if ((k === 0) === (s > 0)) idx.push(q, b, q + 1, b, b + 1, q + 1); else idx.push(q, q + 1, b, b, q + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const o = poner(g, matPiel); o.position.set(s * (0.082 + 0.018 * R.oreja), -0.027, -0.006); o.rotation.set(0, s * 0.95, 0); o.rotation.z = -s * 0.12; o.scale.setScalar(R.oreja);
  }

  /* ---------- lo pintado: ojos, cejas, nariz y boca sobre parches que siguen la cara ---------- */
  const lienzo = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  function parche(cx, cy, mx, my, dibujar, { px = 512, bulto = 0, alza = 0.0007, mat = {} } = {}) {
    const cn = lienzo(px, Math.round(px * my / mx)), q = cn.getContext("2d"), e = cn.width / (2 * mx);
    q.setTransform(e, 0, 0, -e, cn.width / 2, cn.height / 2);   // desde aquí se dibuja en metros, con y hacia arriba
    q.lineCap = q.lineJoin = "round"; dibujar(q);
    const tx = new THREE.CanvasTexture(cn); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
    const N = 20, pos = [], nor = [], uv = [], idx = [], z0 = frenteEn(cx, cy);
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const u = i / N, v = j / N, x = (u * 2 - 1) * mx, y = (v * 2 - 1) * my, z = frenteEn(cx + x, cy + y), n = normalDe(rostro, cx + x, cy + y, z, 0.003), r2 = Math.min(1, (x / mx) ** 2 + (y / my) ** 2);
      const b = alza + bulto * (1 - r2) ** 2; pos.push(x + n.x * b, y + n.y * b, z - z0 + n.z * b); if (bulto) n.add(V(x / mx * 0.35, y / my * 0.35, 0)).normalize(); nor.push(n.x, n.y, n.z); uv.push(u, v);
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial(Object.assign({ map: tx, transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, mat)));
    m.position.set(cx, cy, z0); m.receiveShadow = true; const grupo = new THREE.Group(); grupo.position.copy(m.position); m.position.set(0, 0, 0); grupo.add(m); raiz.add(grupo); return grupo;
  }
  const ojos = [], O = R.ojo;
  for (const s of [1, -1]) {
    // contorno del ojo: redondeado, con la esquina de afuera un poco más alta
    const A = O.ancho, B = O.alto;
    const forma = q => { q.beginPath(); q.moveTo(-A * 0.94 * s, -B * 0.22); q.bezierCurveTo(-A * 0.86 * s, B * 0.78, -A * 0.35 * s, B * 0.98, A * 0.08 * s, B * 0.98); q.bezierCurveTo(A * 0.6 * s, B * 0.98, A * 0.95 * s, B * 0.55, A * 0.97 * s, B * 0.12); q.bezierCurveTo(A * 0.86 * s, -B * 0.6, A * 0.45 * s, -B * 0.98, 0, -B * 0.98); q.bezierCurveTo(-A * 0.5 * s, -B * 0.98, -A * 0.85 * s, -B * 0.72, -A * 0.94 * s, -B * 0.22); q.closePath(); };
    ojos.push(parche(s * O.x, O.y, A * 1.35, B * 1.4, q => {
      q.save(); forma(q); q.clip();
      q.fillStyle = "#FFFDF8"; q.fillRect(-1, -1, 2, 2);
      const ix = -s * A * 0.05, iy = B * 0.02, ri = B * O.iris;
      let g = q.createLinearGradient(0, iy + ri, 0, iy - ri); g.addColorStop(0, R.iris[0]); g.addColorStop(0.5, R.iris[0]); g.addColorStop(1, R.iris[1]);
      q.fillStyle = g; q.beginPath(); q.ellipse(ix, iy, ri * 0.95, ri, 0, 0, 7); q.fill();
      q.globalAlpha = 0.5; q.strokeStyle = "#A8642C"; q.lineWidth = B * 0.03;   // vetas claras abajo del iris
      for (let k = 0; k < 15; k++) { const a = -Math.PI * (0.18 + 0.64 * k / 14); q.beginPath(); q.moveTo(ix + Math.cos(a) * ri * 0.52, iy + Math.sin(a) * ri * 0.58); q.lineTo(ix + Math.cos(a) * ri * 0.76, iy + Math.sin(a) * ri * 0.86); q.stroke(); }
      q.globalAlpha = 1; q.fillStyle = "#0E0603"; q.beginPath(); q.ellipse(ix, iy + B * 0.03, ri * 0.46, ri * 0.52, 0, 0, 7); q.fill();
      q.strokeStyle = "#160A05"; q.lineWidth = B * 0.075; q.beginPath(); q.ellipse(ix, iy, ri * 0.92, ri * 0.97, 0, 0, 7); q.stroke();
      g = q.createLinearGradient(0, B, 0, B * 0.3); g.addColorStop(0, "rgba(60,26,12,.55)"); g.addColorStop(1, "rgba(60,26,12,0)"); q.fillStyle = g; q.fillRect(-1, -1, 2, 2);   // sombra del párpado
      q.fillStyle = "#FFFFFF"; q.beginPath(); q.ellipse(ix + B * 0.2, iy + B * 0.36, B * 0.19, B * 0.22, 0, 0, 7); q.fill();
      q.globalAlpha = 0.75; q.beginPath(); q.arc(ix - B * 0.3, iy - B * 0.42, B * 0.085, 0, 7); q.fill();
      q.restore();
      // pestaña superior: trazo que engorda hacia afuera, y línea fina abajo
      q.fillStyle = "#1C0F09"; q.beginPath(); q.moveTo(-A * 0.98 * s, -B * 0.24); q.bezierCurveTo(-A * 0.92 * s, B * 0.82, -A * 0.4 * s, B * 1.11, A * 0.08 * s, B * 1.12); const W = O.pestana; q.bezierCurveTo(A * 0.68 * s, B * 1.12, A * 0.98 * s, B * 0.84, A * (0.98 + 0.1 * W) * s, B * (0.2 + 0.24 * W));
      q.bezierCurveTo(A * 1.04 * s, B * 0.3, A * 1.0 * s, B * 0.18, A * 0.97 * s, B * 0.02); q.bezierCurveTo(A * 0.9 * s, B * 0.5, A * 0.56 * s, B * 0.88, A * 0.08 * s, B * 0.88); q.bezierCurveTo(-A * 0.34 * s, B * 0.88, -A * 0.78 * s, B * 0.7, -A * 0.98 * s, -B * 0.24); q.fill();
      q.strokeStyle = "rgba(110,52,24,.75)"; q.lineWidth = B * 0.055; q.beginPath(); q.moveTo(A * 0.9 * s, -B * 0.25); q.bezierCurveTo(A * 0.76 * s, -B * 0.74, A * 0.42 * s, -B * 1.0, 0, -B * 1.0); q.bezierCurveTo(-A * 0.36 * s, -B * 1.0, -A * 0.66 * s, -B * 0.86, -A * 0.84 * s, -B * 0.55); q.stroke();
      q.strokeStyle = "rgba(130,64,28,.6)"; q.lineWidth = B * 0.05; q.beginPath(); q.moveTo(-A * 0.6 * s, B * 1.14); q.bezierCurveTo(-A * 0.2 * s, B * 1.33, A * 0.4 * s, B * 1.34, A * 0.84 * s, B * 1.08); q.stroke();   // pliegue del párpado
    }, { bulto: 0.0035, mat: { roughness: 0.5, specularIntensity: 0.25, envMapIntensity: 0.15, emissive: "#ffffff", emissiveIntensity: 0.12 } }));
    const c = R.ceja; ojos[ojos.length - 1].children[0].material.emissiveMap = ojos[ojos.length - 1].children[0].material.map;
    parche(s * (O.x + 0.002), c.y, 0.036, 0.018, q => {   // ceja: gruesa cerca de la nariz y afilada afuera
      q.fillStyle = "#23140C"; const G = c.grosor, K = c.arco; q.beginPath(); q.moveTo(-0.0265 * s, -0.004); q.bezierCurveTo(-0.021 * s, K * 0.52, -0.008 * s, K, 0.006 * s, K); q.bezierCurveTo(0.018 * s, K, 0.027 * s, K * 0.35, 0.0315 * s, -0.0085);
      q.bezierCurveTo(0.024 * s, -0.001, 0.016 * s, K - G * 0.8, 0.005 * s, K - G * 0.92); q.bezierCurveTo(-0.007 * s, K - G, -0.017 * s, 0.0005, -0.0215 * s, -0.0065); q.quadraticCurveTo(-0.0255 * s, -0.0085, -0.0265 * s, -0.004); q.closePath(); q.fill();
    }, { bulto: 0.0022, mat: { roughness: 0.8 } });
  }
  parche(0, R.nariz.y - 0.004, 0.022, 0.016, q => {
    q.strokeStyle = "rgba(122,52,20,.8)"; q.lineWidth = 0.0016;
    q.beginPath(); q.moveTo(-0.0085, 0.0008); q.quadraticCurveTo(-0.0072, -0.0034, -0.0035, -0.0028); q.stroke(); q.beginPath(); q.moveTo(0.0085, 0.0008); q.quadraticCurveTo(0.0072, -0.0034, 0.0035, -0.0028); q.stroke();
  }, { px: 256 });
  {
    const b = R.boca, A = b.ancho, B = b.alto;
    parche(0, b.y, A * 1.35, B * 1.35, q => {
      if (b.gesto === "sonrisa") {   // labios cerrados, con una comisura más alta que la otra
        q.fillStyle = "rgba(176,66,44,.5)"; q.beginPath(); q.moveTo(-A * 0.55, B * 0.02); q.bezierCurveTo(-A * 0.25, B * 0.2, -A * 0.08, B * 0.12, 0, B * 0.06); q.bezierCurveTo(A * 0.08, B * 0.12, A * 0.25, B * 0.24, A * 0.55, B * 0.08); q.bezierCurveTo(A * 0.3, -B * 0.62, -A * 0.3, -B * 0.66, -A * 0.55, B * 0.02); q.fill();
        q.strokeStyle = "#5A2413"; q.lineWidth = B * 0.12; q.beginPath(); q.moveTo(-A * 0.98, B * 0.36); q.bezierCurveTo(-A * 0.55, -B * 0.3, A * 0.45, -B * 0.32, A * 0.98, B * 0.6); q.stroke();
        q.lineWidth = B * 0.09; q.beginPath(); q.moveTo(-A * 1.05, B * 0.52); q.lineTo(-A * 0.94, B * 0.26); q.moveTo(A * 1.05, B * 0.78); q.lineTo(A * 0.93, B * 0.46); q.stroke();
        q.strokeStyle = "rgba(140,62,30,.55)"; q.beginPath(); q.moveTo(-A * 0.24, -B * 0.86); q.quadraticCurveTo(0, -B * 0.98, A * 0.24, -B * 0.84); q.stroke(); return;
      }
      const forma = () => { q.beginPath(); q.moveTo(-A, B * 0.44); q.bezierCurveTo(-A * 0.55, B * 0.12, A * 0.55, B * 0.12, A, B * 0.44); q.bezierCurveTo(A * 0.72, -B * 0.52, A * 0.36, -B * 0.92, 0, -B * 0.92); q.bezierCurveTo(-A * 0.36, -B * 0.92, -A * 0.72, -B * 0.52, -A, B * 0.44); q.closePath(); };
      q.save(); forma(); q.clip(); q.fillStyle = "#6E1F18"; q.fillRect(-1, -1, 2, 2);
      q.fillStyle = "#E4664C"; q.beginPath(); q.ellipse(0, -B * 0.86, A * 0.56, B * 0.56, 0, 0, 7); q.fill(); q.strokeStyle = "rgba(150,40,30,.55)"; q.lineWidth = B * 0.05; q.beginPath(); q.moveTo(0, -B * 0.42); q.lineTo(0, -B * 0.8); q.stroke();
      const D = b.gesto === "dientes" ? 0.98 : 0.2;   // hasta dónde bajan los dientes
      q.fillStyle = "#FFFBF2"; q.beginPath(); q.moveTo(-A, B * 0.6); q.lineTo(-A * 0.86, B * 0.2); q.bezierCurveTo(-A * 0.5, -B * D, A * 0.5, -B * D, A * 0.86, B * 0.2); q.lineTo(A, B * 0.6); q.closePath(); q.fill();
      const g = q.createLinearGradient(0, B * 0.35, 0, 0); g.addColorStop(0, "rgba(90,30,16,.35)"); g.addColorStop(1, "rgba(90,30,16,0)"); q.fillStyle = g; q.fillRect(-1, -1, 2, 2); q.restore();
      q.strokeStyle = "#5A2413"; q.lineWidth = B * 0.085; forma(); q.stroke();
      q.lineWidth = B * 0.12; for (const s of [1, -1]) { q.beginPath(); q.moveTo(s * A * 0.93, B * 0.36); q.quadraticCurveTo(s * A * 1.05, B * 0.46, s * A * 1.09, B * 0.66); q.stroke(); }
      q.strokeStyle = "rgba(150,72,34,.5)"; q.lineWidth = B * 0.075; q.beginPath(); q.moveTo(-A * 0.2, -B * 1.2); q.quadraticCurveTo(0, -B * 1.27, A * 0.2, -B * 1.2); q.stroke();
    }, { mat: { roughness: 0.45 } });
  }

  /* ---------- el pelo: volumen oscuro por dentro y rizos de mechón encima ---------- */
  // qué tan adentro del pelo está una dirección: positivo hay pelo, negativo piel
  const PELO = {
    rizos: { linea: 0.058, desde: 0.055, sube: 0.10, patilla: -0.012, nuca: -0.1, vol: [0.137, 0.165, 0.15, 0.134, 0.138], pega: 0.006 },
    mono: { linea: 0.073, desde: 0.012, sube: -0.38, patilla: 0.0, nuca: -0.088, vol: null, pega: 0 },
    ondas: { linea: 0.084, desde: 0.01, sube: -0.5, patilla: -0.018, nuca: -0.112, vol: [0.133, 0.168, 0.15, 0.124, 0.142], pega: 0.004 }
  }[R.peinado];
  function zonaPelo(x, y, z) {   // punto sobre el cráneo
    const lado = Math.abs(x), frente = y - (PELO.linea + PELO.sube * Math.max(0, lado - PELO.desde)), atras = y - PELO.nuca;
    const patilla = y - PELO.patilla;   // delante de la oreja
    const f = suave(0.035, -0.005, z);   // 0 al frente, 1 atrás
    const p = suave(0.07, 0.085, lado) * suave(0.055, 0.02, z);
    const alFrente = frente * (1 - p) + patilla * p; const oreja = (Math.hypot((z + 0.004) / 0.03, (y + 0.032) / 0.04) - 1) * 0.03;   // la oreja queda despejada
    return Math.min(alFrente * (1 - f) + atras * f, lado > 0.05 ? oreja : 1);
  }
  const volumen = (dx, dy, dz) => { const v = PELO.vol; return 1 / Math.hypot(dx / v[0], dy / (dy > 0 ? v[1] : v[2]), dz / (dz > 0 ? v[3] : v[4])); };
  function superficiePelo(dx, dy, dz) {
    const rc = radio(rostro, dx, dy, dz), en = zonaPelo(dx * rc, dy * rc, dz * rc), w = suave(-0.012, 0.03, en), bajo = suave(0.12, -0.6, dy);
    const extra = PELO.vol ? (volumen(dx, dy, dz) - rc - PELO.pega) * (1 - 0.72 * bajo) : 0.0045;   // recogido: el pelo va pegado al cráneo
    return { r: rc - 0.012 * (1 - w) + extra * w, en };
  }
  const cPelo = new THREE.Color(R.pelo), cClaro = new THREE.Color(R.peloClaro);
  {
    const nA = 56, nP = 40, pos = [], idx = [];
    for (let j = 0; j <= nP; j++) for (let i = 0; i <= nA; i++) { const az = i / nA * Math.PI * 2, po = Math.PI * Math.min(0.999, Math.max(0.001, j / nP)), dx = Math.sin(po) * Math.sin(az), dy = Math.cos(po), dz = Math.sin(po) * Math.cos(az), { r } = superficiePelo(dx, dy, dz); pos.push(dx * r, dy * r, dz * r); }
    for (let j = 0; j < nP; j++) for (let i = 0; i < nA; i++) { const a = j * (nA + 1) + i, b = a + nA + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    poner(g, new THREE.MeshStandardMaterial({ color: cPelo.clone().lerp(cClaro, PELO.vol ? 0 : 0.14).multiplyScalar(PELO.vol ? 0.8 : 1.05), roughness: 0.95, envMapIntensity: 0.3 }));
  }
  const texHebras = (() => {
    const cn = lienzo(32, 256), q = cn.getContext("2d"); q.fillStyle = "#c9c9c9"; q.fillRect(0, 0, 32, 256);
    for (let i = 0; i < 260; i++) { const y = azar() * 256, v = azar(); q.strokeStyle = v < 0.5 ? `rgba(30,20,14,${0.08 + azar() * 0.22})` : `rgba(255,238,214,${0.08 + azar() * 0.24})`; q.lineWidth = 0.6 + azar() * 1.6; q.beginPath(); q.moveTo(0, y); q.lineTo(32, y); q.stroke(); }
    const t = new THREE.CanvasTexture(cn); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
  })();
  let interior = p => { const l = p.length(); return superficiePelo(p.x / l, p.y / l, p.z / l).r; };
  // altura del pelo también más allá de su borde: las puntas no se hunden en la piel
  const superficieAlta = d => { const q = superficiePelo(d.x, d.y, d.z), piso = radio(rostro, d.x, d.y, d.z) + 0.005; return Math.max(q.r, piso); };
  const P = { pos: [], nor: [], uv: [], col: [], idx: [] };
  // un mechón: tubo aplanado que sigue una curva; brillo es qué tanto se aclara hacia afuera
  function mechon(curva, grosor, { seg = 15, lados = 5, brillo = 0.5, punta = 0.25, afuera = null, plano = 1, raizG = 0.55, luzFija = null } = {}) {
    const base = P.pos.length / 3, c = new THREE.Color(), pts = []; for (let i = 0; i <= seg; i++) pts.push(curva(i / seg));
    let N = V(0.3, 1, 0.2); const tono = 0.75 + azar() * 0.5, vv = azar();
    for (let i = 0; i <= seg; i++) {
      const T = pts[Math.min(seg, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(); if (afuera) N.copy(afuera(pts[i])); N.addScaledVector(T, -N.dot(T)).normalize(); const Bn = V(0, 0, 0).crossVectors(T, N), t = i / seg;
      const g = grosor * (raizG + (1 - raizG) * suave(0, 0.22, t)) * (1 - (1 - punta) * suave(0.55, 1, t));
      for (let k = 0; k <= lados; k++) {
        const a = k / lados * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), n = N.clone().multiplyScalar(ca).addScaledVector(Bn, sa), q = N.clone().multiplyScalar(ca / plano).addScaledVector(Bn, sa * plano);   // plano > 1: mechón en forma de cinta
        P.pos.push(pts[i].x + q.x * g, pts[i].y + q.y * g, pts[i].z + q.z * g); P.nor.push(n.x, n.y, n.z); P.uv.push(t * 2.5, vv + k / lados);
        const luz = luzFija != null ? luzFija : suave(-0.006, 0.013, pts[i].length() - interior(pts[i])); c.copy(cPelo).lerp(cClaro, brillo * (0.1 + 0.9 * luz) * (0.35 + 0.65 * Math.sin(t * Math.PI))).multiplyScalar(tono * (0.45 + luz * 1.35)); P.col.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < seg; i++) for (let k = 0; k < lados; k++) { const a = base + i * (lados + 1) + k, b = a + lados + 1; P.idx.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  // rizo: hélice corta. eje es hacia dónde cuelga, afuera la normal del pelo
  function rizo(centro, eje, afuera, { radioR = 0.012, largo = 0.03, vueltas = 1.6, grosor = 0.0052, abre = 0.7, fase = azar() * 6.28, giro = azar() < 0.5 ? 1 : -1, ...o } = {}) {
    const e1 = afuera.clone().addScaledVector(eje, -afuera.dot(eje)).normalize(), e2 = V(0, 0, 0).crossVectors(eje, e1);
    mechon(t => { const a = fase + giro * t * vueltas * Math.PI * 2, r = radioR * (1 - (1 - abre) * t); return centro.clone().addScaledVector(eje, (t - 0.4) * largo).addScaledVector(e1, Math.cos(a) * r).addScaledVector(e2, Math.sin(a) * r); }, grosor, o);
  }
  const abajo = V(0, -1, 0), alAzar = () => { for (;;) { const d = V(azar() * 2 - 1, azar() * 2 - 1, azar() * 2 - 1); if (d.lengthSq() < 1 && d.lengthSq() > 0.01) return d.normalize(); } };
  if (R.peinado === "rizos") {
    const puestos = [], total = ligera ? 200 : 390;
    let intentos = 0; const minimo = ligera ? 0.021 : 0.0154;
    while (puestos.length < total && intentos < 30000) {   // reparto parejo sobre el volumen
      intentos++; const d = alAzar();
      const s = superficiePelo(d.x, d.y, d.z); if (s.en < 0.004) continue; const p = d.clone().multiplyScalar(s.r); if (puestos.some(q => q.distanceTo(p) < minimo)) continue; puestos.push(p);
      const n = d.clone(), g = abajo.clone().addScaledVector(n, -abajo.dot(n)); if (g.lengthSq() < 0.05) g.set(azar() - 0.5, 0, azar() - 0.5); g.normalize();
      const eje = g.applyAxisAngle(n, (azar() - 0.5) * 2.2).addScaledVector(n, 0.15 + azar() * 0.35).normalize();
      const cerca = suave(0.045, 0.0, s.en);
      rizo(p.addScaledVector(n, -0.002 + azar() * 0.006), eje, n, { radioR: (0.0105 + azar() * 0.0052) * (1 - 0.3 * cerca), largo: 0.018 + azar() * 0.018, vueltas: 1.25 + azar() * 0.8, grosor: 0.0039 + azar() * 0.0018, seg: ligera ? 12 : 17, lados: ligera ? 4 : 5 });
    }
    // rizos que caen sobre la frente y tapan la línea del pelo
    const cuantos = 21;
    for (let i = 0; i < cuantos; i++) {
      const u = i / (cuantos - 1) * 2 - 1, x = u * 0.083, y = 0.06 - 0.018 * u * u + (i % 3 - 1) * 0.008 + (azar() - 0.5) * 0.008, z = frenteEn(x, y), n = normalDe(rostro, x, y, z);
      rizo(V(x, y, z).addScaledVector(n, 0.011 + azar() * 0.007), V((azar() - 0.5) * 1.6, -1, 0.15).normalize(), n, { radioR: 0.0095 + azar() * 0.005, largo: 0.016 + azar() * 0.018, vueltas: 1.4 + azar() * 0.5, grosor: 0.0042 + azar() * 0.0014, punta: 0.2, abre: 0.6, seg: 20, lados: 6 });
    }
    // patillas y nuca
    for (const s of [1, -1]) for (let i = 0; i < 6; i++) { const y = 0.045 - i * 0.012, d = V(s * 0.093, y, 0.036 - i * 0.002).normalize(), r = radio(rostro, d.x, d.y, d.z); rizo(d.clone().multiplyScalar(r + 0.008), V(0, -1, 0.2).normalize(), d, { radioR: 0.0085, largo: 0.018, vueltas: 1.3, grosor: 0.004 }); }
    // sienes: tapan la esquina entre el flequillo y la patilla
    for (const s of [1, -1]) for (let i = 0; i < 7; i++) { const d = V(s * 0.084, 0.066 - i * 0.007, 0.056 - (i % 2) * 0.014).normalize(), r = radio(rostro, d.x, d.y, d.z); rizo(d.clone().multiplyScalar(r + 0.009), V(s * 0.2, -1, (azar() - 0.5) * 0.8).normalize(), d, { radioR: 0.0095, largo: 0.018, vueltas: 1.4, grosor: 0.0044, abre: 0.6 }); }
    // aros sueltos en la silueta, como en la ilustración
    for (let i = 0; i < (ligera ? 24 : 46); i++) {
      const a = (i / 46) * Math.PI * 2, d = V(Math.sin(a) * (0.5 + azar() * 0.6), 0.25 + azar() * 0.9 - 0.35 * azar(), Math.cos(a) * (0.5 + azar() * 0.6)).normalize(), s = superficiePelo(d.x, d.y, d.z); if (s.en < 0.02) continue;
      const lado = V(azar() - 0.5, azar() - 0.5, azar() - 0.5).cross(d).normalize().multiplyScalar(azar() < 0.5 ? 1 : -1), r = 0.011 + azar() * 0.007, c = d.clone().multiplyScalar(s.r + 0.009 + r * 0.5), f = azar() * 6.28;
      mechon(t => { const g = f + t * 5.3; return c.clone().addScaledVector(d, Math.cos(g) * r * (1 - 0.35 * t)).addScaledVector(lado, Math.sin(g) * r * (1 - 0.35 * t)).addScaledVector(V(0, -1, 0), t * 0.012); }, 0.0025, { seg: 16, lados: 4, punta: 0.35, brillo: 0.35 });
    }
  }
  if (R.peinado === "mono") {
    const abre = V(0, 0.8, -0.6).normalize(), sobre = d => superficiePelo(d.x, d.y, d.z).r, afuera = p => p.clone().normalize();
    /* adelante: ondas anchas peinadas hacia atrás, que nacen de una línea redondeada */
    for (const [cuantos, alza, gr] of ligera ? [[36, 0.001, 0.0118]] : [[46, 0.0, 0.0118], [30, 0.003, 0.0085]]) for (let i = 0; i < cuantos; i++) {
      const a = (i + azar() * 0.6) / cuantos * Math.PI * 2, e1 = V(1, 0, 0), e2 = V(0, 0, 0).crossVectors(abre, e1).normalize(), lateral = e1.clone().multiplyScalar(Math.cos(a)).addScaledVector(e2, Math.sin(a)), cruz = V(0, 0, 0).crossVectors(abre, lateral);
      let th = 0.35; for (; th < 2.4; th += 0.02) { const d = abre.clone().multiplyScalar(Math.cos(th)).addScaledVector(lateral, Math.sin(th)); if (superficiePelo(d.x, d.y, d.z).en < -0.002) break; }
      th -= alza ? azar() * 0.12 : azar() * 0.03; const f0 = azar() * 6.28, onda = 0.03 + azar() * 0.03;
      mechon(t => { const g = th * (1 - t) + 0.25 * t, d = abre.clone().multiplyScalar(Math.cos(g)).addScaledVector(lateral, Math.sin(g)).addScaledVector(cruz, (Math.sin(t * 8.5 + f0) - Math.sin(f0) * (1 - t)) * onda * suave(0, 0.35, t)).normalize(); return d.multiplyScalar(sobre(d) + alza + 0.0025 * Math.sin(t * 8.5 + f0 + 1.2) * suave(0, 0.3, t)); },
        gr, { seg: ligera ? 14 : 24, lados: 7, plano: 1.65, afuera, raizG: 0.4, punta: 0.8, brillo: 0.6, luzFija: 0.45 + azar() * 0.45 });
    }
    /* atrás: una masa de rizos sueltos que sube, se abre a los lados y cae hasta la nuca */
    const lobulos = [[0.012, 0.19, -0.05, 0.078, 0.062, 0.066], [-0.06, 0.165, -0.075, 0.062, 0.058, 0.06], [0.066, 0.155, -0.08, 0.058, 0.056, 0.06], [0, 0.125, -0.12, 0.098, 0.08, 0.075], [-0.078, 0.095, -0.095, 0.05, 0.06, 0.052], [0.078, 0.088, -0.095, 0.05, 0.056, 0.052], [-0.012, 0.045, -0.142, 0.085, 0.072, 0.058], [0.01, -0.03, -0.128, 0.062, 0.058, 0.044]];
    const masa = (x, y, z) => { let d = 1; for (const [a, b, c, e, f, g] of lobulos) d = smin(d, elipsoide(x, y, z, a, b, c, e, f, g), 0.02); return d; };
    const centroM = V(0, 0.09, -0.095), enMasa = d => { let a = 0, b = 0.24; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if (masa(centroM.x + d.x * m, centroM.y + d.y * m, centroM.z + d.z * m) < 0) a = m; else b = m; } return a; };
    { const g = new THREE.SphereGeometry(1, 40, 30), p = g.attributes.position, v = V(0, 0, 0); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const q = enMasa(v) - 0.007; p.setXYZ(i, centroM.x + v.x * q, centroM.y + v.y * q, centroM.z + v.z * q); } g.computeVertexNormals(); poner(g, new THREE.MeshStandardMaterial({ color: cPelo.clone().multiplyScalar(0.8), roughness: 0.95, envMapIntensity: 0.3 })); }
    interior = p => { const v = p.clone().sub(centroM), l = v.length(); return p.length() - l + enMasa(v.divideScalar(l)); };
    const puestos = [], total = ligera ? 130 : 250, minimo = ligera ? 0.0235 : 0.0172;
    for (let k = 0; puestos.length < total && k < 40000; k++) {
      const d = alAzar(), p = centroM.clone().addScaledVector(d, enMasa(d)), l = p.length(), q = p.clone().divideScalar(l); if (rostro(p.x, p.y, p.z) < 0.004 || (q.z > 0.3 && l < sobre(q) + 0.01) || puestos.some(o => o.distanceTo(p) < minimo)) continue; puestos.push(p.clone());
      const g = abajo.clone().addScaledVector(d, -abajo.dot(d)); if (g.lengthSq() < 0.05) g.set(azar() - 0.5, 0, azar() - 0.5); const caida = suave(0.14, 0.0, p.y); g.normalize().applyAxisAngle(d, (azar() - 0.5) * (2.4 - 1.4 * caida)).addScaledVector(d, 0.15 + azar() * 0.4).normalize();
      rizo(p.addScaledVector(d, azar() * 0.008 - 0.002), g, d, { radioR: 0.0115 + azar() * 0.0075, largo: 0.022 + azar() * 0.022 + caida * 0.018, vueltas: 1.15 + azar() * 0.7 + caida * 0.5, grosor: 0.005 + azar() * 0.0026, seg: ligera ? 13 : 20, lados: ligera ? 4 : 6, punta: 0.12, abre: 0.6 });
    }
    // rizos largos que se sueltan de la masa, a los lados y abajo
    for (let i = 0; i < (ligera ? 16 : 30); i++) {
      const u = i / 29 * 2 - 1, d = V(u * 1.0 + (azar() - 0.5) * 0.3, i % 3 ? -0.75 + azar() * 0.7 : 0.5 + azar() * 0.6, -0.25 - azar() * 0.5).normalize(), p = centroM.clone().addScaledVector(d, enMasa(d) + 0.004);
      rizo(p, V(d.x * 0.5, d.y > 0.3 ? 0.4 : -1, d.z * 0.4).normalize(), d, { radioR: 0.0085 + azar() * 0.004, largo: 0.034 + azar() * 0.02, vueltas: 1.6 + azar() * 0.6, grosor: 0.0034 + azar() * 0.001, seg: 26, lados: 5, punta: 0.12, abre: 0.8, luzFija: 0.7 });
    }
    // tirabuzones y rizos pequeños que rompen la línea del pelo
    const sueltos = [[-0.056, 0.056, 0.036, 0.0072], [-0.069, 0.036, 0.048, 0.0078], [-0.042, 0.066, 0.02, 0.0068], [0.036, 0.07, 0.02, 0.0066], [0.055, 0.056, 0.032, 0.0072], [0.07, 0.034, 0.044, 0.0078]];
    for (const [x, y, l, rr] of sueltos) { const n = normalDe(rostro, x, y, frenteEn(x, y)); rizo(V(x, y - l * 0.2, frenteEn(x, y - l * 0.2)).addScaledVector(n, 0.007), V(x * 1.2, -1, 0).normalize(), n, { radioR: rr, largo: l, vueltas: 1.0 + l * 22, grosor: 0.0032, abre: 0.7, seg: 40, lados: 6, punta: 0.12, luzFija: 0.75 }); }
    for (let i = 0; i < 11; i++) { const x = (i / 10 * 2 - 1) * 0.074 + (azar() - 0.5) * 0.008, y = PELO.linea - 0.38 * Math.max(0, Math.abs(x) - 0.012) + 0.007 + (azar() - 0.5) * 0.008, z = frenteEn(x, y), n = normalDe(rostro, x, y, z); rizo(V(x, y, z).addScaledVector(n, 0.0045), V((azar() - 0.5) * 2.4, -0.5, 0).normalize(), n, { radioR: 0.0055 + azar() * 0.0035, largo: 0.012 + azar() * 0.008, vueltas: 0.9 + azar() * 0.4, grosor: 0.0036, seg: 16, lados: 5, punta: 0.12, luzFija: 0.6 + azar() * 0.2 }); }
    for (const s of [1, -1]) for (let i = 0; i < 6; i++) { const d = V(s * 0.092, 0.036 - i * 0.011, 0.034).normalize(), q = radio(rostro, d.x, d.y, d.z); rizo(d.clone().multiplyScalar(q + 0.006), V(0, -1, 0.25).normalize(), d, { radioR: 0.007, largo: 0.022, vueltas: 1.3, grosor: 0.0036, seg: 22, punta: 0.12, luzFija: 0.65 }); }

    /* balaca turquesa de pepas, con su nudo, y los aretes */
    const tela = (() => { const cn = lienzo(256, 128), q = cn.getContext("2d"); q.fillStyle = "#17898F"; q.fillRect(0, 0, 256, 128); q.fillStyle = "#F4F1E6"; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { q.beginPath(); q.arc(32 + i * 64 + (j % 2) * 32, 32 + j * 64, 9, 0, 7); q.fill(); } const t = new THREE.CanvasTexture(cn); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, side: THREE.DoubleSide, envMapIntensity: 0.5 }); })();
    const TILT = 0.2, arriba = V(0, Math.cos(TILT), Math.sin(TILT)), atrasB = V(0, -Math.sin(TILT), Math.cos(TILT)), enCinta = (fi, w) => { const d = arriba.clone().multiplyScalar(Math.cos(fi)).addScaledVector(V(1, 0, 0), Math.sin(fi)).addScaledVector(atrasB, w / 0.13).normalize(); return { d, r: sobre(d) }; };
    { const nF = 64, nW = 10, W = 0.0195, pos = [], uv = [], idx = [];
      for (let i = 0; i <= nF; i++) { const fi = (i / nF * 2 - 1) * 1.95; for (let j = 0; j <= nW; j++) { const w = j / nW * 2 - 1, { d, r } = enCinta(fi, w * W), alto = 0.0075 * Math.sqrt(Math.max(0, 1 - w ** 4)) - 0.0022 * Math.exp(-((w / 0.16) ** 2)) + 0.0055 * Math.sqrt(Math.max(0, 1 - w ** 10)) + 0.0055; d.multiplyScalar(r + alto); pos.push(d.x, d.y, d.z); uv.push(fi * 1.45, w * 0.5 + 0.5); } }
      for (let i = 0; i < nF; i++) for (let j = 0; j < nW; j++) { const a = i * (nW + 1) + j, b = a + nW + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); poner(g, tela); }
    { const { d, r } = enCinta(-0.12, 0.004), nudo = new THREE.Group(); nudo.position.copy(d).multiplyScalar(r + 0.016); nudo.quaternion.setFromUnitVectors(V(0, 1, 0), V(-0.1, 0.86, 0.5).normalize()); raiz.add(nudo);
      const bolita = new THREE.SphereGeometry(0.0125, 18, 14); bolita.scale(0.95, 0.95, 1.15); poner(bolita, tela, nudo);
      for (const s of [1, -1]) { const g = new THREE.SphereGeometry(1, 28, 18), p = g.attributes.position, uv = g.attributes.uv;   // cada punta del lazo: angosta en el nudo, ancha en la mitad y afilada afuera
        for (let i = 0; i < p.count; i++) { const u = (p.getX(i) + 1) / 2, ang = Math.hypot(p.getY(i), p.getZ(i)) || 1e-6, cy = p.getY(i) / ang, cz = p.getZ(i) / ang, ancho = 0.0205 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.07)), 0.9) * (u > 0.98 ? 0.3 : 1) , grueso = 0.0065 * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.06)); p.setXYZ(i, s * (0.006 + u * 0.058), cz * ancho + u * u * 0.024, cy * grueso - 0.0025 * Math.cos(cz * 5) * Math.sin(Math.PI * u)); uv.setXY(i, u * 0.9, cz * 0.35 + 0.5); }
        g.computeVertexNormals(); poner(g, tela, nudo); } }
    const turquesa = new THREE.MeshPhysicalMaterial({ color: "#1FA3A6", roughness: 0.25, clearcoat: 0.6, envMapIntensity: 0.7 }), oro = new THREE.MeshStandardMaterial({ color: "#C9A24A", metalness: 0.75, roughness: 0.3 });
    for (const s of [1, -1]) { const gota = new THREE.LatheGeometry([[0, -0.036], [0.005, -0.0345], [0.0085, -0.029], [0.0092, -0.024], [0.007, -0.016], [0.0035, -0.008], [0, -0.004]].map(p => new THREE.Vector2(...p)), 18), a = new THREE.Group(); a.position.set(s * 0.1015, -0.056, 0.004); raiz.add(a); poner(gota, turquesa, a); poner(new THREE.TorusGeometry(0.0035, 0.0009, 6, 14), oro, a, 0).position.y = -0.002; }
  }
  if (R.peinado === "ondas") {
    /* ondas sueltas: cada mechón baja con una onda y termina en gancho, como en la ilustración */
    const corona = V(0.05, 0.94, -0.26).normalize(), afuera = p => p.clone().normalize(), puestos = [], total = ligera ? 135 : 290, minimo = ligera ? 0.0235 : 0.0163;
    function onda(d, flujo, { L = 0.042, A = 0.007, rh = 0.0095, arco = 3.4, alza = 0.004, giro = azar() < 0.5 ? 1 : -1, levanta = 0.6, grosor = 0.0068, luzFija = null } = {}) {
      const lat = V(0, 0, 0).crossVectors(d, flujo), f0 = azar() * 6.28, R0 = superficieAlta(d);
      mechon(t => {
        const u = Math.min(1, t / 0.55), a = Math.max(0, t - 0.55) / 0.45 * arco; let f = L * (u - 0.3), l = A * (Math.sin(f0 + u * 4.4) - Math.sin(f0)), h = alza + 0.0035 * Math.sin(u * 2.6);
        f += rh * Math.sin(a); l += giro * rh * (1 - Math.cos(a)); h += rh * levanta * (1 - Math.cos(a * 0.8));
        const e = d.clone().multiplyScalar(R0).addScaledVector(flujo, f).addScaledVector(lat, l).normalize(); return e.multiplyScalar(superficieAlta(e) + h);
      }, grosor, { seg: ligera ? 13 : 22, lados: ligera ? 5 : 6, plano: 1.3, afuera, raizG: 0.5, punta: 0.07, brillo: 0.7, luzFija });
    }
    const flujoDe = d => { const f = d.clone().sub(corona.clone().multiplyScalar(d.dot(corona))); if (f.lengthSq() < 0.02) f.copy(alAzar()); return f.addScaledVector(d, -f.dot(d)).normalize(); };
    for (let k = 0; puestos.length < total && k < 40000; k++) {
      const d = alAzar(), q = superficiePelo(d.x, d.y, d.z); if (q.en < 0.006) continue; const p = d.clone().multiplyScalar(q.r); if (p.z > 0.052 && Math.abs(p.x) < 0.085 && p.y > 0.05 && p.y < 0.145) continue;   // adelante van las cortinas
      if (puestos.some(o => o.distanceTo(p) < minimo)) continue; puestos.push(p); const borde = suave(0.06, 0.01, q.en);
      onda(d, flujoDe(d).applyAxisAngle(d, (azar() - 0.5) * 1.1), { L: (0.036 + azar() * 0.022) * (1 - 0.35 * borde), A: 0.005 + azar() * 0.006, rh: 0.009 + azar() * 0.0055, arco: 2.8 + azar() * 1.9, alza: azar() * 0.012, grosor: 0.0066 + azar() * 0.003 });
    }
    // ganchos que se salen de la silueta
    for (let i = 0; i < (ligera ? 20 : 40); i++) { const d = alAzar(), q = superficiePelo(d.x, d.y, d.z); if (q.en < 0.012 || (d.z > 0.45 && d.y < 0.85)) continue; onda(d, flujoDe(d).applyAxisAngle(d, (azar() - 0.5) * 1.6), { L: 0.036, rh: 0.011 + azar() * 0.005, arco: 3.2 + azar() * 1.3, alza: 0.009, levanta: 1.3, grosor: 0.0056 }); }
    // las dos cortinas: salen de la raya, se abren hacia las sienes y dejan ver la frente
    const raya = 0.012, v = PELO.vol, sobreVol = (x, y) => v[3] * Math.sqrt(Math.max(0.03, 1 - (x / v[0]) ** 2 - (y / v[1]) ** 2));
    // lado, apertura, hasta dónde baja, de dónde sale, grosor, altura sobre el pelo, hacia dónde dobla la punta
    const cortinas = [[-1, 0.106, 0.036, 0.156, 1.0, 0.002, 1], [-1, 0.098, 0.014, 0.154, 0.95, 0.006, 1], [-1, 0.087, 0.034, 0.152, 1.0, 0.009, -1], [-1, 0.076, 0.022, 0.15, 0.9, 0.013, 1], [-1, 0.062, 0.044, 0.148, 0.95, 0.015, 1], [-1, 0.047, 0.036, 0.146, 0.8, 0.017, -1], [-1, 0.03, 0.05, 0.144, 0.7, 0.016, 1], [-1, 0.02, 0.07, 0.142, 0.75, 0.01, 1], [-1, 0.006, 0.079, 0.14, 0.7, 0.006, 1],
      [1, 0.094, 0.036, 0.156, 1.0, 0.002, 1], [1, 0.086, 0.016, 0.154, 0.95, 0.006, 1], [1, 0.074, 0.034, 0.152, 1.0, 0.01, -1], [1, 0.062, 0.028, 0.15, 0.9, 0.013, 1], [1, 0.047, 0.048, 0.147, 0.9, 0.016, 1], [1, 0.032, 0.042, 0.145, 0.65, 0.017, 1], [1, 0.018, 0.068, 0.142, 0.75, 0.01, 1], [1, 0.006, 0.078, 0.14, 0.7, 0.006, -1]];
    for (const [s, dx, yFin, y0, gr, alza, dobla] of cortinas) { const f0 = azar() * 4, rh = 0.0095 + azar() * 0.004;
      mechon(t => { const u = Math.min(1, t / 0.78), a = Math.max(0, t - 0.78) / 0.22 * 3.1;
        const x = raya + s * (dx * Math.sin(u * 1.45) + 0.0085 * Math.sin(u * 6.6 + f0) * suave(0.1, 0.5, u) + dobla * rh * (1 - Math.cos(a))), y = y0 - (y0 - yFin) * Math.pow(u, 1.6) - rh * Math.sin(a), k = suave(0.5, 1, u) * suave(0.085, 0.058, Math.abs(x));
        return V(x, y, sobreVol(x, y) * (1 - k) + (frenteEn(Math.max(-0.075, Math.min(0.075, x)), Math.min(0.1, y)) + 0.009) * k + alza * (1 - 0.6 * k) + 0.003 * Math.sin(u * 6.6 + f0 + 1.3) + 0.004 * (1 - Math.cos(a))); },
        0.0102 * gr, { seg: 34, lados: 7, plano: 1.4, afuera, raizG: 0.6, punta: 0.07, brillo: 0.75, luzFija: 0.35 + alza * 18 + azar() * 0.35 }); }
    // patillas
    for (const s of [1, -1]) for (let i = 0; i < 5; i++) { const y0 = 0.05 - i * 0.008, z0 = 0.05 - i * 0.006, l = 0.036 + azar() * 0.012; mechon(t => { const d = V(s * 0.09, y0 - t * l, z0 - 0.008 * Math.sin(t * 3 + i)).normalize(); return d.multiplyScalar(radio(rostro, d.x, d.y, d.z) + 0.009 * (1 - 0.5 * t) + 0.002); }, 0.0078, { seg: 14, lados: 6, afuera, plano: 1.4, punta: 0.05, luzFija: 0.45 }); }
  }
  {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P.pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(P.nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(P.uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(P.col, 3)); g.setIndex(P.idx);
    poner(g, new THREE.MeshStandardMaterial({ map: texHebras, vertexColors: true, roughness: 0.72, envMapIntensity: 0.18 })).receiveShadow = false;
  }
  let triangulos = 0; raiz.traverse(o => { if (o.geometry) triangulos += o.geometry.index.count / 3; });
  return { raiz, ojos, triangulos, rostro };
}
