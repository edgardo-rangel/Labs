// La naturaleza y la ciudad de la ronda del Sinú: árboles con hojas de verdad, heliconias, juncos, malecón de ladrillo,
// miradores de madera, la Avenida Primera y Montería a la espalda de la ronda.
// Recibe THREE desde afuera para que el mapa (index.html) y las estaciones usen exactamente las mismas piezas.

export function crearRondaViva(THREE, { unir, viento, semilla = 2026, soloNatura = false }) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const azar = () => { semilla = semilla + 0x6D2B79F5 | 0; let t = Math.imul(semilla ^ semilla >>> 15, 1 | semilla); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const entre = (a, b) => a + (b - a) * azar();
  const suave = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const lienzo = (w, h = w) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const textura = (cn, color = true) => { const t = new THREE.CanvasTexture(cn); if (color) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };

  /* ---------- hojas: cada tarjeta es una ramita con muchas hojas; el color va lleno y la silueta aparte, para que no queden bordes oscuros ---------- */
  function ramita({ tonos, fondo, cuantas = 60, largo = 26, ancho = 0.42, flores = null }) {
    const N = 256, cc = lienzo(N), ca = lienzo(N), x = cc.getContext("2d"), a = ca.getContext("2d");
    x.fillStyle = fondo; x.fillRect(0, 0, N, N); a.fillStyle = "#000"; a.fillRect(0, 0, N, N);
    for (let i = 0; i < cuantas; i++) {
      const r = Math.sqrt(azar()) * 96, t = azar() * 6.283, px = N / 2 + Math.cos(t) * r, py = N / 2 + Math.sin(t) * r, giro = t + entre(-0.9, 0.9), l = largo * entre(0.75, 1.25), w = l * ancho, luz = i / cuantas;
      const hoja = q => { q.beginPath(); q.moveTo(-l * 0.5, 0); q.quadraticCurveTo(-l * 0.05, -w, l * 0.55, 0); q.quadraticCurveTo(-l * 0.05, w, -l * 0.5, 0); q.fill(); };
      const flor = flores && azar() < flores.cuanto;
      for (const [q, tinta] of [[x, flor ? flores.tonos[Math.floor(azar() * flores.tonos.length)] : tonos[Math.min(tonos.length - 1, Math.floor((luz * 0.7 + azar() * 0.3) * tonos.length))]], [a, "#fff"]]) {
        q.save(); q.translate(px, py); q.fillStyle = tinta;
        if (flor) { for (let k = 0; k < 5; k++) { q.beginPath(); q.arc(Math.cos(k * 1.257) * l * 0.2, Math.sin(k * 1.257) * l * 0.2, l * 0.2, 0, 6.3); q.fill(); } }
        else { q.rotate(giro); hoja(q); if (q === x) { q.strokeStyle = "rgba(255,255,210,.28)"; q.lineWidth = 1.1; q.beginPath(); q.moveTo(-l * 0.45, 0); q.lineTo(l * 0.5, 0); q.stroke(); } }
        q.restore();
      }
    }
    return { map: textura(cc), alphaMap: textura(ca, false) };
  }
  // el viento mueve la copa y la luz entra pareja por las dos caras de cada tarjeta
  function materialHoja(tx, { mece = 0.012, tiembla = 0.05, extra = {} } = {}) {
    const m = new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, map: tx.map, alphaMap: tx.alphaMap, alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.78, metalness: 0, envMapIntensity: 0.55 }, extra));
    m.onBeforeCompile = sh => {
      sh.uniforms.uViento = viento;
      sh.vertexShader = "uniform float uViento;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
#ifdef USE_INSTANCING
 vec3 raizV=(instanceMatrix*vec4(0.0,0.0,0.0,1.0)).xyz;
 transformed.x+=sin(uViento*1.2+raizV.x*0.31+raizV.z*0.23)*${mece.toFixed(4)}*position.y+sin(uViento*3.9+position.x*2.1+position.z*1.7+raizV.x)*${tiembla.toFixed(4)};
 transformed.y+=sin(uViento*3.1+position.x*1.3+raizV.z)*${(tiembla * 0.6).toFixed(4)};
 transformed.z+=cos(uViento*1.0+raizV.z*0.37)*${(mece * 0.6).toFixed(4)}*position.y;
#endif`);
      sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_begin>", "vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;");
    };
    return m;
  }
  // copa: tarjetas repartidas sobre varios lóbulos. Las normales salen del lóbulo, así la copa se sombrea como un volumen
  function copa(lobulos, porLobulo, tam, { hueco = 0.62 } = {}) {
    const pos = [], nor = [], uv = [], col = [], idx = []; let abajo = 1e9, arriba = -1e9;
    for (const l of lobulos) { abajo = Math.min(abajo, l[1] - l[4]); arriba = Math.max(arriba, l[1] + l[4]); }
    for (const [cx, cy, cz, rx, ry, rz = rx] of lobulos) for (let i = 0; i < porLobulo; i++) {
      const k = (i + azar()) / porLobulo, y = 1 - 1.72 * k, t = i * 2.39996 + azar() * 0.5, q = Math.sqrt(Math.max(0, 1 - y * y)), d = V(Math.cos(t) * q, y, Math.sin(t) * q), r = entre(hueco, 1.02);
      const c = V(cx + d.x * rx * r, cy + d.y * ry * r, cz + d.z * rz * r), n = V(d.x, d.y * 0.9 + 0.32, d.z).normalize();
      const mira = d.clone().multiplyScalar(0.8).add(V(entre(-0.7, 0.7), entre(-0.2, 0.9), entre(-0.7, 0.7))).normalize(), u = V(0, 1, 0).cross(mira).normalize(), v = V(0, 0, 0).crossVectors(mira, u), g = azar() * 6.283, e = tam * entre(0.75, 1.25), a = pos.length / 3;
      const U = u.clone().multiplyScalar(Math.cos(g)).addScaledVector(v, Math.sin(g)).multiplyScalar(e / 2), W = v.clone().multiplyScalar(Math.cos(g)).addScaledVector(u, -Math.sin(g)).multiplyScalar(e / 2);
      const altoR = (c.y - abajo) / (arriba - abajo), luz = (0.42 + 0.62 * suave(-0.05, 0.95, altoR)) * (0.62 + 0.42 * suave(hueco, 1, r)) * entre(0.88, 1.1);
      for (const [p, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(c.x + U.x * p + W.x * w, c.y + U.y * p + W.y * w, c.z + U.z * p + W.z * w); nor.push(n.x, n.y, n.z); uv.push(p * 0.5 + 0.5, w * 0.5 + 0.5); col.push(luz, luz, luz * 0.94); }
      idx.push(a, a + 1, a + 2, a, a + 2, a + 3);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); return geo;
  }
  // rama: tubo que se adelgaza a lo largo de una curva; raiz abre el pie como los bambas de una ceiba
  function rama(puntos, r0, r1, { lados = 8, tramos = 6, raiz = 0, bambas = 5 } = {}) {
    const c = new THREE.CatmullRomCurve3(puntos.map(p => V(...p))), pos = [], uv = [], idx = []; let N = V(1, 0, 0.01);
    for (let i = 0; i <= tramos; i++) {
      const t = i / tramos, p = c.getPoint(t), T = c.getTangent(t); N.addScaledVector(T, -N.dot(T)).normalize(); const B = V(0, 0, 0).crossVectors(T, N), r = r0 + (r1 - r0) * Math.pow(t, 0.8);
      for (let k = 0; k <= lados; k++) { const a = k / lados * Math.PI * 2, pie = raiz ? 1 + raiz * Math.pow(1 - t, 7) * (0.45 + 0.75 * Math.max(0, Math.cos(a * bambas))) : 1, q = r * pie * (1 + 0.05 * Math.sin(a * 3 + t * 9)); pos.push(p.x + (N.x * Math.cos(a) + B.x * Math.sin(a)) * q, p.y + (N.y * Math.cos(a) + B.y * Math.sin(a)) * q, p.z + (N.z * Math.cos(a) + B.z * Math.sin(a)) * q); uv.push(k / lados * Math.max(1, Math.round(r0 * 3)), t * 2); }
    }
    for (let i = 0; i < tramos; i++) for (let k = 0; k < lados; k++) { const a = i * (lados + 1) + k, b = a + lados + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }

  const VERDE = ["#2F5F1E", "#3E7526", "#51892D", "#6BA138", "#86B848"], VERDE_MANGO = ["#234F1C", "#2F6424", "#3F7A2A", "#558E32", "#739F3C"], VERDE_CLARO = ["#45772A", "#5C9134", "#77A83E", "#93BE4E", "#ABCB62"];
  const hojaAncha = ramita({ tonos: VERDE, fondo: "#3E7526", cuantas: 78, largo: 34, ancho: 0.36 }), hojaMango = ramita({ tonos: VERDE_MANGO, fondo: "#2F6424", cuantas: 84, largo: 42, ancho: 0.24 }), hojaFina = ramita({ tonos: VERDE_CLARO, fondo: "#5C9134", cuantas: 120, largo: 22, ancho: 0.4 });
  const florRosa = ramita({ tonos: VERDE_CLARO, fondo: "#C77BA8", cuantas: 92, largo: 26, ancho: 0.4, flores: { cuanto: 0.86, tonos: ["#D98BB8", "#E7A6CB", "#C874A6", "#F2C4DD"] } }), florAmarilla = ramita({ tonos: VERDE_CLARO, fondo: "#E0B02A", cuantas: 92, largo: 24, ancho: 0.4, flores: { cuanto: 0.9, tonos: ["#F2C22E", "#FFD84F", "#E3A81E", "#FFE58A"] } });

  /* ---------- especies de la ronda (medidas en unidades del mapa) ---------- */
  const especies = {};
  {   // campano: sombrilla enorme y baja, el árbol de sombra de las sabanas del Sinú
    const L = [[0, 11.2, 0, 5.2, 2.5], [5.4, 10.3, 1.2, 4.2, 2.0], [-5.2, 10.5, 1.8, 4.3, 2.1], [1.6, 10.2, -5.4, 4.2, 2.0], [-2.4, 10.1, -4.6, 3.8, 1.9], [2.2, 10.4, 5.4, 4.2, 2.1], [-3.0, 11.6, 3.6, 3.4, 1.9]], partes = [rama([[0, -0.4, 0], [0.2, 2, 0.1], [0, 4.4, 0]], 0.95, 0.72, { lados: 12, raiz: 0.9 })];
    for (const l of L.slice(1)) partes.push(rama([[0, 3.8, 0], [l[0] * 0.3, 6.4, l[2] * 0.3], [l[0] * 0.75, l[1] - 1.1, l[2] * 0.75], [l[0], l[1], l[2]]], 0.44, 0.12)); partes.push(rama([[0, 3.8, 0], [0.2, 7, 0.2], [0, 11, 0]], 0.5, 0.12));
    especies.campano = { madera: unir(partes), hojas: copa(L, 50, 2.7), mat: materialHoja(hojaFina), radio: 1.0, copaR: 9 };
  }
  {   // ceiba: tronco alto con bambas y copa por pisos
    const L = [[0, 17.4, 0, 4.4, 2.9], [3.9, 15.2, 0.8, 3.6, 2.3], [-3.7, 15.6, 1.6, 3.6, 2.4], [0.8, 14.8, -3.8, 3.5, 2.2], [-1.4, 14.6, 3.9, 3.4, 2.2], [1.8, 19.2, 1.0, 3.0, 2.0]], partes = [rama([[0, -0.4, 0], [0.1, 5, 0], [0, 11.6, 0]], 1.05, 0.55, { lados: 14, tramos: 10, raiz: 1.5 })];
    for (const l of L) partes.push(rama([[0, 11, 0], [l[0] * 0.45, 12.8, l[2] * 0.45], [l[0] * 0.9, l[1] - 0.6, l[2] * 0.9]], 0.36, 0.1));
    especies.ceiba = { madera: unir(partes), hojas: copa(L, 52, 2.5), mat: materialHoja(hojaAncha), radio: 1.25, copaR: 7 };
  }
  {   // mango: copa redonda, densa y oscura
    const L = [[0, 7.6, 0, 3.7, 3.0], [2.3, 6.1, 0.8, 2.8, 2.3], [-2.2, 6.3, 0.9, 2.8, 2.4], [0.3, 6.0, -2.4, 2.8, 2.2], [-0.2, 5.9, 2.4, 2.8, 2.2]], partes = [rama([[0, -0.3, 0], [0.1, 1.4, 0], [0, 3.6, 0]], 0.58, 0.44, { lados: 10, raiz: 0.4 })];
    for (const l of L) partes.push(rama([[0, 3.2, 0], [l[0] * 0.5, 4.6, l[2] * 0.5], [l[0] * 0.9, l[1], l[2] * 0.9]], 0.27, 0.07));
    especies.mango = { madera: unir(partes), hojas: copa(L, 52, 2.1), mat: materialHoja(hojaMango), radio: 0.6, copaR: 5 };
  }
  for (const [nombre, tx] of [["roble", florRosa], ["guayacan", florAmarilla]]) {   // robles y guayacanes florecidos
    const L = [[0, 9.4, 0, 2.7, 2.1], [2.0, 8.0, 0.7, 2.2, 1.6], [-1.9, 8.2, 0.9, 2.2, 1.7], [0.3, 7.9, -2.1, 2.1, 1.6], [0.1, 7.8, 2.1, 2.0, 1.5]], partes = [rama([[0, -0.3, 0], [0.15, 2.4, 0.05], [0, 5.2, 0]], 0.36, 0.24, { lados: 9, raiz: 0.35 })];
    for (const l of L) partes.push(rama([[0, 4.8, 0], [l[0] * 0.5, 6.4, l[2] * 0.5], [l[0], l[1], l[2]]], 0.17, 0.05));
    especies[nombre] = { madera: unir(partes), hojas: copa(L, 44, 1.75, { hueco: 0.55 }), mat: materialHoja(tx), radio: 0.4, copaR: 3.6 };
  }
  especies.arbusto = { hojas: copa([[0, 0.55, 0, 1.0, 0.72], [0.7, 0.42, 0.25, 0.7, 0.5], [-0.62, 0.45, -0.3, 0.72, 0.52]], 26, 0.95), mat: materialHoja(hojaMango, { tiembla: 0.02 }) };

  const florBlanca = ramita({ tonos: VERDE, fondo: "#3E7526", cuantas: 84, largo: 30, ancho: 0.34, flores: { cuanto: 0.3, tonos: ["#FFFFFF", "#FFF3D6", "#FFFFFF"] } }), florCoral = ramita({ tonos: VERDE, fondo: "#3E7526", cuantas: 84, largo: 30, ancho: 0.34, flores: { cuanto: 0.42, tonos: ["#F0563A", "#FF7F50", "#E23E57"] } });
  especies.arbustoFlor = { hojas: especies.arbusto.hojas, mat: materialHoja(florBlanca, { tiembla: 0.02 }) };
  especies.coral = { hojas: especies.arbusto.hojas, mat: materialHoja(florCoral, { tiembla: 0.02 }) };   // coralillo, el seto rojo de los parques de Montería

  const texCorteza = (() => {
    const cn = lienzo(256, 512), x = cn.getContext("2d"); x.fillStyle = "#8b7a66"; x.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 1500; i++) { const v = azar(), px = azar() * 256, py = azar() * 512, l = 14 + azar() * 70; x.strokeStyle = v < 0.5 ? `rgba(48,34,22,${0.12 + azar() * 0.4})` : `rgba(226,212,190,${0.08 + azar() * 0.28})`; x.lineWidth = 0.7 + azar() * 2.6; for (const o of [0, -256, 256]) { x.beginPath(); x.moveTo(px + o, py); x.bezierCurveTo(px + o + entre(-5, 5), py + l * 0.3, px + o + entre(-5, 5), py + l * 0.7, px + o + entre(-3, 3), py + l); x.stroke(); } }
    for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(150,170,130,${azar() * 0.2})`; x.beginPath(); x.ellipse(azar() * 256, azar() * 512, 4 + azar() * 14, 3 + azar() * 9, 0, 0, 7); x.fill(); }   // líquenes
    return textura(cn);
  })();
  const matMadera = new THREE.MeshStandardMaterial({ color: "#B9A68E", map: texCorteza, bumpMap: texCorteza, bumpScale: 2.4, roughness: 0.95 });

  /* ---------- heliconias y juncos: tarjetas grandes de hoja entera ---------- */
  function mata({ hojas, alto, ancho, inclina, dibujar, flor = null }) {
    const N = 128, cc = lienzo(N, N * 2), ca = lienzo(N, N * 2); dibujar(cc.getContext("2d"), ca.getContext("2d"), N, N * 2);
    const partes = []; for (let i = 0; i < hojas; i++) { const g = new THREE.PlaneGeometry(ancho, alto * entre(0.7, 1.1), 1, 4), p = g.attributes.position, c = [], a = i / hojas * 6.283 + azar(), n = g.attributes.normal; g.translate(0, alto * 0.45, 0); for (let k = 0; k < p.count; k++) { const h = Math.max(0, p.getY(k) / alto); p.setZ(k, h * h * inclina * entre(0.95, 1.05)); const l = 0.45 + 0.65 * h; c.push(l, l, l); n.setXYZ(k, 0, 1, 0.3); } g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); g.rotateY(a); partes.push(g); }
    return { hojas: unir(partes), mat: materialHoja({ map: textura(cc), alphaMap: textura(ca, false) }, { mece: 0.05, tiembla: 0.012 }) };
  }
  const hojaEntera = (tinta, claro) => (x, a, w, h) => {
    x.fillStyle = tinta; x.fillRect(0, 0, w, h); a.fillStyle = "#000"; a.fillRect(0, 0, w, h); a.fillStyle = "#fff"; a.fillRect(w * 0.47, h * 0.55, w * 0.06, h * 0.45);
    a.beginPath(); a.moveTo(w / 2, 2); a.bezierCurveTo(w * 1.02, h * 0.16, w * 0.94, h * 0.5, w / 2, h * 0.66); a.bezierCurveTo(w * 0.06, h * 0.5, -w * 0.02, h * 0.16, w / 2, 2); a.fill();
    const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, claro); g.addColorStop(0.5, tinta); g.addColorStop(1, claro); x.fillStyle = g; x.fillRect(0, 0, w, h * 0.7);
    x.strokeStyle = "rgba(215,235,150,.8)"; x.lineWidth = 3; x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2, h); x.stroke(); x.lineWidth = 1; x.strokeStyle = "rgba(20,50,10,.3)"; for (let k = 0; k < 22; k++) { const y = k * h * 0.031; x.beginPath(); x.moveTo(w / 2, y + 14); x.lineTo(0, y - 8); x.moveTo(w / 2, y + 14); x.lineTo(w, y - 8); x.stroke(); }
  };
  especies.heliconia = mata({ hojas: 9, alto: 2.3, ancho: 0.72, inclina: 0.95, dibujar: hojaEntera("#2F6E22", "#4F9434") });
  especies.florHeliconia = mata({ hojas: 3, alto: 1.9, ancho: 0.62, inclina: 0.35, dibujar: (x, a, w, h) => {
    x.fillStyle = "#C8321E"; x.fillRect(0, 0, w, h); a.fillStyle = "#000"; a.fillRect(0, 0, w, h); a.strokeStyle = "#fff"; a.lineWidth = 5; a.beginPath(); a.moveTo(w / 2, h); a.lineTo(w / 2, h * 0.08); a.stroke(); x.fillStyle = "#3F7A2A"; x.fillRect(0, h * 0.62, w, h * 0.4); a.fillStyle = "#fff";
    for (let k = 0; k < 6; k++) { const y = h * (0.14 + k * 0.085), s = k % 2 ? 1 : -1, l = w * (0.2 + k * 0.045); a.beginPath(); a.moveTo(w / 2, y + 14); a.quadraticCurveTo(w / 2 + s * l * 0.8, y + 10, w / 2 + s * l, y - 14); a.quadraticCurveTo(w / 2 + s * l * 0.3, y - 6, w / 2, y - 6); a.fill(); x.fillStyle = "#F2B632"; x.beginPath(); x.moveTo(w / 2 + s * l * 0.55, y - 14); x.lineTo(w / 2 + s * l * 1.05, y - 18); x.lineTo(w / 2 + s * l * 0.85, y); x.fill(); } } });
  especies.junco = mata({ hojas: 7, alto: 2.4, ancho: 1.5, inclina: 0.3, dibujar: (x, a, w, h) => { x.fillStyle = "#6E9440"; x.fillRect(0, 0, w, h); a.fillStyle = "#000"; a.fillRect(0, 0, w, h); for (let k = 0; k < 24; k++) { const b = w * (0.12 + azar() * 0.76), t = b + entre(-22, 22), y = h * azar() * 0.45; for (const [q, c] of [[x, k % 3 ? "#7FA648" : "#5B8236"], [a, "#fff"]]) { q.fillStyle = c; q.beginPath(); q.moveTo(b - 3.2, h); q.quadraticCurveTo(b - 2, h * 0.6, t, y); q.quadraticCurveTo(b + 4, h * 0.6, b + 3.2, h); q.fill(); } } } });

  // siembra: lista de {x, y, z, s, tono} por especie, en mallas instanciadas
  function sembrar(padre, nombre, lista) {
    const E = especies[nombre], o = new THREE.Object3D(), k = new THREE.Color(), hojas = new THREE.InstancedMesh(E.hojas, E.mat, lista.length), madera = E.madera ? new THREE.InstancedMesh(E.madera, matMadera, lista.length) : null;
    lista.forEach((q, i) => { o.position.set(q.x, q.y, q.z); o.rotation.set(0, q.giro ?? azar() * 6.283, 0); o.scale.set(q.s * entre(0.94, 1.06), q.s * (q.alto || 1), q.s * entre(0.94, 1.06)); o.updateMatrix(); hojas.setMatrixAt(i, o.matrix); hojas.setColorAt(i, k.setRGB(entre(0.86, 1.08), entre(0.9, 1.08), entre(0.8, 1.02))); if (madera) madera.setMatrixAt(i, o.matrix); });
    hojas.castShadow = hojas.receiveShadow = true; hojas.frustumCulled = false; padre.add(hojas); if (madera) { madera.castShadow = madera.receiveShadow = true; madera.frustumCulled = false; padre.add(madera); }
    return { hojas, madera, total: lista.length };
  }

  /* ---------- malecón: ladrillo en espina de pescado con sardinel ---------- */
  const matLadrillo = (() => {
    const N = 512, cn = lienzo(N), x = cn.getContext("2d"), cb = lienzo(N), b = cb.getContext("2d"); x.fillStyle = "#8d7a66"; x.fillRect(0, 0, N, N); b.fillStyle = "#333"; b.fillRect(0, 0, N, N);
    const L = 64, A = 32, tonos = ["#B4573A", "#A94E34", "#C06646", "#9E4A33", "#B9603F", "#C77554"];
    const ladrillo = (px, py, w, h) => { const t = tonos[Math.floor(azar() * tonos.length)], g = 150 + azar() * 70 | 0; for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { x.fillStyle = t; x.fillRect(px + ox + 1.6, py + oy + 1.6, w - 3.2, h - 3.2); b.fillStyle = `rgb(${g},${g},${g})`; b.fillRect(px + ox + 2, py + oy + 2, w - 4, h - 4); } };
    for (let f = -2; f < N / A + 2; f++) for (let c = -2; c < N / (L * 2) + 2; c++) { const px = c * L * 2 + (f % 4) * A, py = f * A; ladrillo(px, py, L, A); ladrillo(px + L, py, A, L); }   // espina de pescado
    for (let i = 0; i < 2600; i++) { x.fillStyle = azar() < 0.5 ? "rgba(60,34,22,.16)" : "rgba(255,226,196,.13)"; x.fillRect(azar() * N, azar() * N, 1 + azar() * 3, 1 + azar() * 2); }
    return new THREE.MeshStandardMaterial({ map: textura(cn), bumpMap: textura(cb, false), bumpScale: 2.2, roughness: 0.9 });
  })();
  const N2 = 768;
  const pisoCon = (dibujar, junta) => { if (soloNatura) return new THREE.MeshStandardMaterial({ color: junta }); const cn = lienzo(N2), x = cn.getContext("2d"), cb = lienzo(N2), b = cb.getContext("2d"); x.fillStyle = junta; x.fillRect(0, 0, N2, N2); b.fillStyle = "#2a2a2a"; b.fillRect(0, 0, N2, N2);
    const pieza = (camino, tinta) => { x.fillStyle = tinta; x.beginPath(); camino(x); x.fill(); const g = 165 + azar() * 60 | 0; b.fillStyle = `rgb(${g},${g},${g})`; b.beginPath(); camino(b); b.fill(); }; dibujar(pieza); for (let i = 0; i < 5200; i++) { x.fillStyle = azar() < 0.5 ? "rgba(50,36,24,.12)" : "rgba(255,248,232,.12)"; x.fillRect(azar() * N2, azar() * N2, 1 + azar() * 3, 1 + azar() * 3); }
    return new THREE.MeshStandardMaterial({ map: textura(cn), bumpMap: textura(cb, false), bumpScale: 2, roughness: 0.84 }); };
  const uno = l => l[Math.floor(azar() * l.length)], poli = p => q => { q.moveTo(p[0][0], p[0][1]); for (const k of p.slice(1)) q.lineTo(k[0], k[1]); q.closePath(); };
  // cada parada estrena piso: hexágonos de barro, laja, damero de granito y espiga clara
  const pisos = [
    pisoCon(pz => { const h = 26, w = h * Math.sqrt(3); for (let f = -1; f * h * 1.5 < N2 + h; f++) for (let c = -1; c * w < N2 + w; c++) { const cx = c * w + (f % 2 ? w / 2 : 0), cy = f * h * 1.5, p = []; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; p.push([cx + Math.cos(a) * (h - 1.6), cy + Math.sin(a) * (h - 1.6)]); } pz(poli(p), uno(["#C98A5E", "#D29A6C", "#BF7E54", "#DDB088", "#C4875F"])); } }, "#8c6a4c"),
    pisoCon(pz => { const C = 13, P = []; for (let j = 0; j <= C; j++) for (let i = 0; i <= C; i++) P.push([(i + (i % C ? entre(-0.3, 0.3) : 0)) * N2 / C, (j + (j % C ? entre(-0.3, 0.3) : 0)) * N2 / C]); const q = (i, j) => P[j * (C + 1) + i]; for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { const e = [q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)], cx = e.reduce((s, k) => s + k[0], 0) / 4, cy = e.reduce((s, k) => s + k[1], 0) / 4; pz(poli(e.map(k => [cx + (k[0] - cx) * 0.93, cy + (k[1] - cy) * 0.93])), uno(["#CDBFA6", "#BDAF97", "#D8CCB5", "#C4B49A", "#AFA28C"])); } }, "#8f8573"),
    pisoCon(pz => { const L = N2 / 16; for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) pz(q => q.rect(i * L + 1.5, j * L + 1.5, L - 3, L - 3), (i + j) % 2 ? uno(["#EFE7D8", "#E7DDCB", "#F3ECDF"]) : uno(["#B9A58C", "#AE9A80", "#C2AF96"])); }, "#8d8271"),
    pisoCon(pz => { const L = 64, A = 32; for (let f = -2; f < N2 / A + 2; f++) for (let c = -2; c < N2 / (L * 2) + 2; c++) { const px = c * L * 2 + (f % 4) * A, py = f * A; pz(q => q.rect(px + 1.5, py + 1.5, L - 3, A - 3), uno(["#DCC9A8", "#D2BC98", "#E5D6B9"])); pz(q => q.rect(px + L + 1.5, py + 1.5, A - 3, L - 3), uno(["#CDB690", "#D9C5A2", "#C6AE88"])); } }, "#9a8668")
  ];
  const pisoPlaza = pisoCon(pz => { const c = N2 / 2; for (let k = 11; k >= 0; k--) { const r1 = (k + 1) * c / 12 - 1.5, r0 = k * c / 12 + 1.5, n = Math.max(6, Math.round((k + 1) * 5)); for (let i = 0; i < n; i++) { const a = (i + (k % 2) / 2) / n * 6.283, b = a + 6.283 / n - 2.4 / Math.max(r1, 20); pz(q => { q.arc(c, c, r1, a, b); q.arc(c, c, Math.max(0.1, r0), b, a, true); q.closePath(); }, k % 4 === 3 ? uno(["#1F7F80", "#25898A", "#1B7475"]) : k % 4 === 1 ? uno(["#C06646", "#B4573A", "#C77554"]) : uno(["#E6DAC2", "#DCCFB4", "#EEE4CF"])); } } }, "#9b8c74");
  const matPiedra = pisoCon(pz => { const A = N2 / 8; for (let f = 0; f < 8; f++) { let x = -azar() * 80; while (x < N2) { const w = entre(70, 150); const a = x; pz(q => q.rect(a + 2, f * A + 2, w - 4, A - 4), uno(["#C9BDA6", "#B8AC95", "#D5CAB4", "#A99D87"])); x += w; } } }, "#7d7363");
  const matSardinel = new THREE.MeshStandardMaterial({ color: "#CFC8B8", roughness: 0.92 });
  // franja a lo largo de una curva: medio es la mitad del ancho; sigue la altura del terreno en siete puntos por corte
  function malecon(curva, altura, { medio = 2.7, muestras = 420, alza = 0.1, material = matLadrillo, paso = 4.2, bordes = true } = {}) {
    const grupo = new THREE.Group(), K = 6, pos = [], uv = [], idx = [], largo = curva.getLength(), cortes = [];
    for (let i = 0; i <= muestras; i++) { const t = i / muestras, p = curva.getPointAt(t), tg = curva.getTangentAt(t); cortes.push([p, V(-tg.z, 0, tg.x).normalize(), t * largo]); }
    const alto = (x, z) => altura(x, z) + alza;
    for (const [p, n, s] of cortes) for (let k = 0; k <= K; k++) { const w = (k / K * 2 - 1) * medio, x = p.x + n.x * w, z = p.z + n.z * w; pos.push(x, alto(x, z), z); uv.push(w / paso, s / paso); }
    for (let i = 0; i < muestras; i++) for (let k = 0; k < K; k++) { const a = i * (K + 1) + k, b = a + K + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const piso = new THREE.Mesh(g, material); piso.receiveShadow = true; piso.userData.libre = true; grupo.add(piso);
    for (const lado of bordes ? [1, -1] : []) { const P = [], I = [], perfil = [[0, -0.25], [0, 0.13], [0.05, 0.17], [0.3, 0.17], [0.36, 0.12], [0.36, -0.35]];
      for (const [p, n] of cortes) for (const [w, h] of perfil) { const q = lado * (medio - 0.02 + w), x = p.x + n.x * q, z = p.z + n.z * q; P.push(x, alto(p.x + n.x * lado * medio, p.z + n.z * lado * medio) + h, z); }
      for (let i = 0; i < muestras; i++) for (let k = 0; k < perfil.length - 1; k++) { const a = i * perfil.length + k, b = a + perfil.length; if (lado > 0) I.push(a, a + 1, b, b, a + 1, b + 1); else I.push(a, b, a + 1, b, b + 1, a + 1); }
      const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); q.setIndex(I); q.computeVertexNormals(); const m = new THREE.Mesh(q, matSardinel); m.castShadow = m.receiveShadow = true; m.userData.libre = true; grupo.add(m); }
    return grupo;
  }

  /* Medidas del mapa: una persona mide unas 4,1 unidades, así que un metro son 2,45. La calzada de la Avenida Primera tiene 5,9 m (dos carriles),
     cada andén 1,8 m y un piso de casa 2,7 m. Todo lo que se agregue al mapa sale de aquí, para que quede en proporción con la gente. */
  const METRO = 2.45, AVENIDA = { medio: 7.2, anden: 9.8, medioAnden: 2.2, borde: 12.4 }, PISO_CASA = 6.6;
  // Avenida Primera: asfalto con línea central discontinua y un andén de ladrillo a cada lado
  const matAsfalto = (() => { const cn = lienzo(256), x = cn.getContext("2d"); x.fillStyle = "#55565a"; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 5000; i++) { x.fillStyle = azar() < 0.5 ? "rgba(20,20,24,.25)" : "rgba(210,210,205,.16)"; x.fillRect(azar() * 256, azar() * 256, 2, 2); } x.fillStyle = "#E9C54A"; x.fillRect(125, 0, 6, 150); x.fillStyle = "#EDEBE4"; x.fillRect(12, 0, 5, 256); x.fillRect(239, 0, 5, 256); const m = textura(cn); m.offset.x = 0.5; return new THREE.MeshStandardMaterial({ map: m, roughness: 0.92 }); })();
  function avenida({ zDe, altura, desde = -122, hasta = 98 }) {
    const g = new THREE.Group(), linea = corre => { const p = []; for (let x = desde; x <= hasta; x += 6) p.push(V(x, 0, zDe(x) + corre)); return new THREE.CatmullRomCurve3(p); };
    g.add(malecon(linea(0), altura, { medio: AVENIDA.medio, muestras: 260, alza: 0.08, material: matAsfalto, paso: AVENIDA.medio * 2 }));
    for (const s of [-1, 1]) g.add(malecon(linea(s * AVENIDA.anden), altura, { medio: AVENIDA.medioAnden, muestras: 260, alza: 0.16 }));
    return g;
  }

  /* ---------- mirador de madera sobre el agua ---------- */
  const matTabla = (() => { const cn = lienzo(512, 256), x = cn.getContext("2d"); for (let t = 0; t < 8; t++) { const v = entre(0.82, 1.1), y = t * 32; x.fillStyle = `rgb(${150 * v | 0},${106 * v | 0},${68 * v | 0})`; x.fillRect(0, y, 512, 32); for (let i = 0; i < 40; i++) { x.strokeStyle = azar() < 0.6 ? "rgba(58,34,18,.22)" : "rgba(240,206,160,.16)"; x.lineWidth = 0.6 + azar(); const py = y + azar() * 32, px = azar() * 512; x.beginPath(); x.moveTo(px, py); x.bezierCurveTo(px + 60, py + 2, px + 130, py - 2, px + 210, py + entre(-1, 1)); x.stroke(); } x.fillStyle = "rgba(28,16,8,.8)"; x.fillRect(0, y, 512, 2.4); } return new THREE.MeshStandardMaterial({ map: textura(cn), bumpMap: textura(cn), bumpScale: 1.6, roughness: 0.82 }); })();
  const matPoste = new THREE.MeshStandardMaterial({ color: "#7A5636", map: matTabla.map, roughness: 0.85 }), matCuerda = new THREE.MeshStandardMaterial({ color: "#C9AE7C", roughness: 1 });
  const tablaDoble = matTabla.clone(); tablaDoble.side = THREE.DoubleSide;
  function mirador({ ancho = 7.4, fondo = 6.2, hondo = 2.6 } = {}) {   // el frente (−z) mira al río
    const g = new THREE.Group(), cajas = [], poner = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    const piso = new THREE.BoxGeometry(ancho, 0.22, fondo), u = piso.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * ancho / 5, u.getY(i) * fondo / 2.6); poner(piso, matTabla, 0, 0, 0);
    for (const x of [-ancho / 2 + 0.3, 0, ancho / 2 - 0.3]) for (const z of [-fondo / 2 + 0.3, fondo / 2 - 0.4]) poner(new THREE.CylinderGeometry(0.17, 0.2, hondo + 0.2, 10), matPoste, x, -hondo / 2, z);
    const postes = []; for (let x = -ancho / 2 + 0.12; x <= ancho / 2; x += (ancho - 0.24) / 4) postes.push([x, -fondo / 2 + 0.12]); for (const s of [-1, 1]) for (let k = 1; k <= 3; k++) postes.push([s * (ancho / 2 - 0.12), -fondo / 2 + 0.12 + k * (fondo - 0.3) / 3]);
    for (const [x, z] of postes) { poner(new THREE.CylinderGeometry(0.085, 0.1, 1.55, 8), matPoste, x, 0.82, z); poner(new THREE.SphereGeometry(0.13, 10, 8), matPoste, x, 1.62, z); }
    const cuerda = (a, b, y) => { const m = V((a[0] + b[0]) / 2, y - 0.11, (a[1] + b[1]) / 2); poner(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(a[0], y, a[1]), m, V(b[0], y, b[1])]), 8, 0.042, 6), matCuerda, 0, 0, 0); };
    for (const y of [1.4, 0.82]) { for (let i = 0; i < 4; i++) cuerda(postes[i], postes[i + 1], y); let a = postes[0]; for (let k = 5; k < 8; k++) { cuerda(a, postes[k], y); a = postes[k]; } a = postes[4]; for (let k = 8; k < 11; k++) { cuerda(a, postes[k], y); a = postes[k]; } }
    for (const s of [-1, 1]) { poner(new THREE.BoxGeometry(2.3, 0.12, 0.72), matTabla, s * 1.9, 0.66, 0.2); for (const q of [-0.85, 0.85]) poner(new THREE.BoxGeometry(0.14, 0.56, 0.6), matPoste, s * 1.9 + q, 0.36, 0.2); }   // bancas
    return g;
  }

  /* ---------- Montería, en la misma margen de la ronda (la derecha): zDe es el eje de la Avenida Primera y la ciudad crece alejándose del río ---------- */
  function ciudad({ zDe, altura, catedralX = -14 }) {
    const g = new THREE.Group(), fachadas = [], bloques = [];   // bloques: círculos con los que choca quien camina
    for (const [pared, marco] of [["#F4EBD6", "#D9C7A2"], ["#EFC98A", "#D39E52"], ["#A9CFD0", "#6FA6A8"], ["#E8A98C", "#C47B5B"], ["#F6F1E6", "#C9BFA9"], ["#C9D6A8", "#98AC6C"]]) {
      const cn = lienzo(256, 256), x = cn.getContext("2d"), ce = lienzo(256, 256), e = ce.getContext("2d"); x.fillStyle = pared; x.fillRect(0, 0, 256, 256); e.fillStyle = "#000"; e.fillRect(0, 0, 256, 256);
      for (let f = 0; f < 4; f++) { x.fillStyle = marco; x.fillRect(0, f * 64 + 58, 256, 6); for (let c = 0; c < 4; c++) { const px = c * 64 + 14, py = f * 64 + 12, balcon = (f + c) % 3 === 0; x.fillStyle = "#fff"; x.fillRect(px - 3, py - 3, 42, 44); const d = x.createLinearGradient(0, py, 0, py + 38); d.addColorStop(0, "#5E7F96"); d.addColorStop(1, "#2C4152"); x.fillStyle = d; x.fillRect(px, py, 36, 38); x.fillStyle = "rgba(255,255,255,.85)"; x.fillRect(px + 17, py, 2, 38); if (balcon) { x.fillStyle = "#4a4a4a"; for (let k = 0; k < 9; k++) x.fillRect(px - 4 + k * 5.4, py + 26, 1.6, 18); x.fillRect(px - 5, py + 25, 47, 2.4); } if (azar() < 0.55) { e.fillStyle = azar() < 0.7 ? "#FFD08A" : "#BFE0FF"; e.fillRect(px, py, 36, 38); } } }
      fachadas.push([textura(cn), textura(ce), pared]);
    }
    const mats = fachadas.map(([m, e]) => new THREE.MeshStandardMaterial({ map: m, emissiveMap: e, emissive: "#ffffff", emissiveIntensity: 0, roughness: 0.85 })), techos = [new THREE.MeshStandardMaterial({ color: "#A9543A", roughness: 0.9 }), new THREE.MeshStandardMaterial({ color: "#9A958A", roughness: 0.95 })];
    const poner = (geo, mat, x, y, z, padre = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; padre.add(m); return m; };
    const porMat = mats.map(() => []), porTecho = [[], []], verdes = [], puertas = [], marcos = [];
    for (let fila = 0; fila < 3; fila++) for (let x = -112; x < 118; ) {
      const w = entre(16, 26), z = zDe(x) + 27.5 + fila * 27 + entre(0, 4), pisosCasa = fila === 0 ? (azar() < 0.45 ? 1 : 2) : fila === 1 ? (azar() < 0.6 ? 2 : 3) : azar() < 0.2 ? 5 : azar() < 0.5 ? 2 : 3, h = pisosCasa * PISO_CASA + 1.8, d = entre(14, 19), xc = x + w / 2; x += w + (azar() < 0.35 ? entre(9, 14) : entre(2, 5)); if (x - xc - w / 2 > 8) verdes.push({ x: x - 5, y: altura(x - 5, z - 4) - 0.3, z: z - 4, s: entre(0.85, 1.15) });
      if (Math.abs(xc - catedralX) < 34) continue;   // el lugar de la catedral
      { const ax = xc + entre(-3, 3), az = z - d / 2 - 4; if (fila) verdes.push({ x: ax, y: altura(ax, az) - 0.3, z: az, s: entre(0.5, 0.7) }); }
      for (const q of [-0.25, 0.25]) bloques.push([xc + q * w, z, d / 2 + 0.4]);
      const y = altura(xc, z) - 1, k = Math.floor(azar() * mats.length), b = new THREE.BoxGeometry(w, h, d), u = b.attributes.uv, n = b.attributes.normal; for (let i = 0; i < u.count; i++) { const lateral = Math.abs(n.getX(i)) > 0.5, plano = Math.abs(n.getY(i)) > 0.5; u.setXY(i, plano ? 0.01 : u.getX(i) * Math.max(1, Math.round((lateral ? d : w) / 5.6)) / 4, plano ? 0.99 : u.getY(i) * Math.max(1, pisosCasa) / 4); }
      b.translate(xc, y + h / 2, z); porMat[k].push(b);
      if (fila === 0) for (const q of w > 21 ? [-0.27, 0.27] : [0.02]) { const p = new THREE.BoxGeometry(2.6, 5.1, 0.3); p.translate(xc + q * w, altura(xc + q * w, z - d / 2) + 2.5, z - d / 2 - 0.05); puertas.push(p); const m = new THREE.BoxGeometry(3.3, 5.6, 0.2); m.translate(xc + q * w, altura(xc + q * w, z - d / 2) + 2.6, z - d / 2 - 0.02); marcos.push(m); }
      if (pisosCasa < 3 && azar() < 0.8) { const t = new THREE.CylinderGeometry(0.01, 1, 1, 4, 1); t.rotateY(Math.PI / 4); t.scale(w * 0.76, 4.6, d * 0.76); t.translate(xc, y + h + 2.3, z); porTecho[0].push(t); }
      else { const p = new THREE.BoxGeometry(w + 0.8, 1.2, d + 0.8); p.translate(xc, y + h + 0.3, z); porTecho[1].push(p); const q = new THREE.BoxGeometry(3.4, 3, 3.4); q.translate(xc + entre(-4, 4), y + h + 2.2, z); porTecho[1].push(q); }
    }
    porMat.forEach((l, k) => l.length && poner(unir(l), mats[k], 0, 0, 0)); porTecho.forEach((l, k) => l.length && poner(unir(l), techos[k], 0, 0, 0));
    poner(unir(puertas), new THREE.MeshStandardMaterial({ color: "#6B4326", roughness: 0.7 }), 0, 0, 0); poner(unir(marcos), new THREE.MeshStandardMaterial({ color: "#F1EBDD", roughness: 0.85 }), 0, 0, 0);
    const libres = verdes.filter(q => Math.abs(q.x - catedralX) > 27); verdes.length = 0; verdes.push(...libres);   // ninguna copa atraviesa la catedral
    sembrar(g, "mango", verdes.filter((_, i) => i % 5 < 3)); sembrar(g, "campano", verdes.filter((_, i) => i % 5 === 3)); sembrar(g, "roble", verdes.filter((_, i) => i % 5 === 4));
    /* catedral de San Jerónimo: dos torres con cúpula, como en las ilustraciones de LIVIMA */
    const c = new THREE.Group(), cx = catedralX, cz = zDe(cx) + 46, GRANDE = 1.55; c.position.set(cx, altura(cx, cz - 9) - 0.2, cz); c.rotation.y = Math.PI; c.scale.setScalar(GRANDE); g.add(c);   // la fachada mira al río
    g.add(malecon(new THREE.CatmullRomCurve3([0, 0.5, 1].map(u => V(cx, 0, zDe(cx) + 13 + u * 25))), altura, { medio: 12, muestras: 30, alza: 0.17, material: pisos[1], paso: 8 }));   // atrio
    for (let k = 0; k < 4; k++) bloques.push([cx, cz + (1 + k * 6.5) * GRANDE, 6.4 * GRANDE]); for (const s of [-1, 1]) bloques.push([cx + s * 8.2 * GRANDE, cz - 2.2 * GRANDE, 2.9 * GRANDE]);
    const muro = new THREE.MeshStandardMaterial({ color: "#F6EFDF", roughness: 0.85 }), ocre = new THREE.MeshStandardMaterial({ color: "#DDBB7E", roughness: 0.85 }), cupula = new THREE.MeshStandardMaterial({ color: "#B4583A", roughness: 0.7 }), hondo = new THREE.MeshStandardMaterial({ color: "#3B2E2A", roughness: 0.9 }), vitral = new THREE.MeshStandardMaterial({ color: "#5D86A8", emissive: "#FFCF8A", emissiveIntensity: 0, roughness: 0.4 });
    const P = (geo, m, x, y, z) => poner(geo, m, x, y, z, c), arco = (w, h, m, x, y, z) => { const f = new THREE.Shape(); f.moveTo(-w / 2, 0); f.lineTo(-w / 2, h - w / 2); f.absarc(0, h - w / 2, w / 2, Math.PI, 0, true); f.lineTo(w / 2, 0); P(new THREE.ShapeGeometry(f, 14), m, x, y, z); };
    P(new THREE.BoxGeometry(12, 13, 26), muro, 0, 6.5, -9); { const t = new THREE.CylinderGeometry(7.4, 7.4, 26, 3, 1); t.rotateX(Math.PI / 2); t.rotateZ(Math.PI / 2 * 0); t.scale(1, 0.46, 1); P(t, cupula, 0, 14.4, -9.2); }
    P(new THREE.BoxGeometry(12.6, 0.8, 1), ocre, 0, 8.6, 4.2); P(new THREE.BoxGeometry(12.6, 0.9, 1), ocre, 0, 13.2, 4.2); { const f = new THREE.Shape(); f.moveTo(-6, 0); f.quadraticCurveTo(-3.4, 0.6, -2.4, 3.2); f.quadraticCurveTo(0, 5.4, 2.4, 3.2); f.quadraticCurveTo(3.4, 0.6, 6, 0); P(new THREE.ExtrudeGeometry(f, { depth: 0.9, bevelEnabled: false }), muro, 0, 13.6, 3.6); }
    arco(3, 5.6, hondo, 0, 0.6, 4.06); arco(1.9, 4, hondo, -4, 0.6, 4.06); arco(1.9, 4, hondo, 4, 0.6, 4.06); P(new THREE.CircleGeometry(1.5, 24), vitral, 0, 11, 4.08); P(new THREE.TorusGeometry(1.55, 0.2, 8, 28), ocre, 0, 11, 4.1); for (let k = 0; k < 6; k++) P(new THREE.CylinderGeometry(0.32, 0.36, 8, 12), ocre, [-5.7, -2.6, -2.0, 2.0, 2.6, 5.7][k], 4.3, 4.35);
    for (const s of [-1, 1]) { const x = s * 8.2; P(new THREE.BoxGeometry(4.6, 17, 4.6), muro, x, 8.5, 2.2); for (const y of [5.6, 11.4, 17]) P(new THREE.BoxGeometry(5.2, 0.6, 5.2), ocre, x, y, 2.2); arco(1.3, 3, hondo, x, 6.9, 4.52); arco(1.0, 2.2, hondo, x, 1.8, 4.52);
      P(new THREE.CylinderGeometry(2.0, 2.1, 5.2, 8), muro, x, 20, 2.2); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, f = new THREE.Shape(); f.moveTo(-0.55, 0); f.lineTo(-0.55, 2.2); f.absarc(0, 2.2, 0.55, Math.PI, 0, true); f.lineTo(0.55, 0); const m = P(new THREE.ShapeGeometry(f, 10), hondo, x + Math.sin(a) * 2.02, 18.2, 2.2 + Math.cos(a) * 2.02); m.rotation.y = a; } P(new THREE.CylinderGeometry(2.4, 2.4, 0.5, 16), ocre, x, 22.7, 2.2);
      const d = new THREE.SphereGeometry(2.15, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2); d.scale(1, 1.25, 1); P(d, cupula, x, 22.9, 2.2); P(new THREE.CylinderGeometry(0.4, 0.5, 1.1, 8), muro, x, 25.9, 2.2); P(new THREE.BoxGeometry(0.16, 1.7, 0.16), ocre, x, 27.2, 2.2); P(new THREE.BoxGeometry(0.9, 0.16, 0.16), ocre, x, 27.5, 2.2); }
    return { grupo: g, bloques, encender: f => { mats.forEach(m => m.emissiveIntensity = f * 0.3); vitral.emissiveIntensity = f * 0.4; } };
  }

  /* ---------- piezas de la ronda: letras, faroles, planchón y piso del pasaporte ---------- */
  const caja = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
  // MONTERÍA en letras de colores; cada una se dibuja con sus propios trazos
  function letras(colores) {
    const t = 0.3, P = { M: [[0, 0], [0, 1.5], [t, 1.5], [0.6, 0.86], [1.2 - t, 1.5], [1.2, 1.5], [1.2, 0], [1.2 - t, 0], [1.2 - t, 0.98], [0.6, 0.38], [t, 0.98], [t, 0]], N: [[0, 0], [0, 1.5], [t, 1.5], [1.05 - t, 0.56], [1.05 - t, 1.5], [1.05, 1.5], [1.05, 0], [1.05 - t, 0], [t, 0.94], [t, 0]], T: [[0.35, 0], [0.35, 1.2], [0, 1.2], [0, 1.5], [1, 1.5], [1, 1.2], [0.65, 1.2], [0.65, 0]], E: [[0, 0], [0, 1.5], [0.9, 1.5], [0.9, 1.21], [t, 1.21], [t, 0.9], [0.8, 0.9], [0.8, 0.62], [t, 0.62], [t, 0.29], [0.9, 0.29], [0.9, 0]], I: [[0, 0], [0, 1.18], [t, 1.18], [t, 0]] };
    const forma = p => { const f = new THREE.Shape(); p.forEach(([x, y], i) => i ? f.lineTo(x, y) : f.moveTo(x, y)); f.closePath(); return f; }, agujero = (f, p) => { const h = new THREE.Path(); p.forEach(([x, y], i) => i ? h.lineTo(x, y) : h.moveTo(x, y)); h.closePath(); f.holes.push(h); return f; };
    const O = new THREE.Shape(); O.absellipse(0.6, 0.75, 0.6, 0.75, 0, Math.PI * 2, false); const o = new THREE.Path(); o.absellipse(0.6, 0.75, 0.3, 0.44, 0, Math.PI * 2, true); O.holes.push(o);
    const R = new THREE.Shape(); R.moveTo(0, 0); R.lineTo(0, 1.5); R.lineTo(0.55, 1.5); R.bezierCurveTo(1.12, 1.5, 1.12, 0.72, 0.68, 0.62); R.lineTo(1.05, 0); R.lineTo(0.7, 0); R.lineTo(0.38, 0.56); R.lineTo(t, 0.56); R.lineTo(t, 0); R.closePath(); const r2 = new THREE.Path(); r2.moveTo(t, 0.83); r2.lineTo(0.52, 0.83); r2.bezierCurveTo(0.76, 0.85, 0.76, 1.21, 0.52, 1.23); r2.lineTo(t, 1.23); r2.closePath(); R.holes.push(r2);
    const A = agujero(forma([[0, 0], [0.42, 1.5], [0.78, 1.5], [1.2, 0], [0.89, 0], [0.8, 0.33], [0.4, 0.33], [0.31, 0]]), [[0.47, 0.6], [0.73, 0.6], [0.6, 1.1]]);
    const g = new THREE.Group(), lista = [["M", 1.2], ["O", 1.2], ["N", 1.05], ["T", 1], ["E", 0.9], ["R", 1.05], ["Í", 0.3], ["A", 1.2]], S = 0.17, total = lista.reduce((s, l) => s + l[1] + S, -S); let x = -total / 2;
    lista.forEach(([l, w], i) => { const geo = new THREE.ExtrudeGeometry(l === "O" ? O : l === "R" ? R : l === "A" ? A : l === "Í" ? [forma(P.I), forma([[-0.02, 1.27], [0.16, 1.62], [0.42, 1.62], [0.2, 1.27]])] : forma(P[l]), { depth: 0.42, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 20 }); geo.translate(x, 0.34, -0.21); const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: colores[i % colores.length], roughness: 0.42 })); m.castShadow = m.receiveShadow = true; g.add(m); x += w + S; });
    const b = new THREE.Mesh(new THREE.BoxGeometry(total + 0.7, 0.34, 1.05), matPiedra); { const u = b.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 3, u.getY(i) * 0.4); } b.position.y = 0.17; b.castShadow = b.receiveShadow = true; g.add(b); return g;
  }
  // faroles de hierro con linterna de vidrio; de noche cada uno deja su mancha de luz en el piso
  const matHierro = new THREE.MeshStandardMaterial({ color: "#26322E", metalness: 0.55, roughness: 0.45 });
  const faroGeo = (() => { const v = (r, y) => new THREE.Vector2(r, y), partes = [new THREE.LatheGeometry([v(0.01, 0), v(0.3, 0), v(0.3, 0.12), v(0.22, 0.17), v(0.2, 0.42), v(0.13, 0.5), v(0.15, 0.56), v(0.085, 0.66), v(0.062, 1.5), v(0.058, 2.5), v(0.1, 2.56), v(0.1, 2.62), v(0.055, 2.68), v(0.15, 2.86), v(0.17, 2.9)], 14)]; for (let k = 0; k < 6; k++) { const b = new THREE.CylinderGeometry(0.014, 0.014, 0.52, 5); b.rotateZ(-0.16); b.translate(0.205, 3.15, 0); b.rotateY(k / 6 * Math.PI * 2); partes.push(b); } partes.push(new THREE.LatheGeometry([v(0.31, 3.4), v(0.29, 3.44), v(0.13, 3.6), v(0.06, 3.66), v(0.045, 3.74), v(0.07, 3.79), v(0.005, 3.86)], 6)); return unir(partes); })();
  const vidrioGeo = new THREE.CylinderGeometry(0.225, 0.145, 0.5, 6); vidrioGeo.translate(0, 3.15, 0);
  const texLuz = (() => { const c = lienzo(128), x = c.getContext("2d"), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(255,206,120,1)"); g.addColorStop(0.35, "rgba(255,186,90,.45)"); g.addColorStop(1, "rgba(255,170,70,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return textura(c); })();
  const matLuz = new THREE.MeshBasicMaterial({ map: texLuz, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: false, side: THREE.DoubleSide });
  function faroles(padre, lista, matVidrio, altura, escala = 1) {   // escala: en el mapa van más grandes que en las estaciones
    const o = new THREE.Object3D(), a = new THREE.InstancedMesh(faroGeo, matHierro, lista.length), b = new THREE.InstancedMesh(vidrioGeo, matVidrio, lista.length); lista.forEach(([x, y, z], i) => { o.position.set(x, y, z); o.scale.setScalar(escala); o.updateMatrix(); a.setMatrixAt(i, o.matrix); b.setMatrixAt(i, o.matrix); }); a.castShadow = true; for (const m of [a, b]) { m.frustumCulled = false; padre.add(m); }
    // la mancha sigue el terreno, para que no quede flotando ni enterrada
    const pos = [], uv = [], idx = [], N = 8, R = 5.2 * Math.sqrt(escala); for (const [x, , z] of lista) { const k = pos.length / 3; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const u = i / N, v = j / N, X = x + (u * 2 - 1) * R, Z = z + (v * 2 - 1) * R; pos.push(X, altura(X, Z) + 0.2, Z); uv.push(u, v); if (i < N && j < N) { const p = k + i * (N + 1) + j; idx.push(p, p + 1, p + N + 1, p + 1, p + N + 2, p + N + 1); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); const m = new THREE.Mesh(g, matLuz.clone()); m.material = matLuz; m.renderOrder = 2; padre.add(m);
  }
  // planchón: dos cascos de madera con proa, tablado, barandas, bancas y techo de zinc a dos aguas
  const texZinc = (() => { const c = lienzo(256, 32), x = c.getContext("2d"); for (let k = 0; k < 16; k++) { const g = x.createLinearGradient(k * 16, 0, k * 16 + 16, 0); g.addColorStop(0, "#8f8f8f"); g.addColorStop(0.45, "#ffffff"); g.addColorStop(1, "#8f8f8f"); x.fillStyle = g; x.fillRect(k * 16, 0, 16, 32); } const t = textura(c); t.repeat.set(3, 1); return t; })();
  // Mide 13 por 7,2 unidades: cabe la gente de pie bajo el techo. Se sube y se baja por el centro de los costados
  function planchon({ color, techo, numero }) {
    const g = new THREE.Group(), pinta = new THREE.MeshStandardMaterial({ color, roughness: 0.6 }), poner = (geo, m) => { const q = new THREE.Mesh(geo, m); q.castShadow = q.receiveShadow = true; g.add(q); return q; }, L = 6.5, W = 3.6, PISO = 0.95, PASO = 2.3, ALTO = 5.5;
    const cascos = []; for (const z of [-2.35, 2.35]) { const f = new THREE.Shape(); f.moveTo(-L - 0.3, 0.72); f.quadraticCurveTo(-L + 0.2, -0.45, -L + 1.6, -0.5); f.lineTo(L - 1.6, -0.5); f.quadraticCurveTo(L - 0.2, -0.45, L + 0.3, 0.72); f.closePath(); const c = new THREE.ExtrudeGeometry(f, { depth: 1.5, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.14, bevelSegments: 2 }); c.translate(0, 0, z - 0.75); cascos.push(c); } poner(unir(cascos), pinta);
    const piso = caja(L * 2, 0.24, W * 2, 0, PISO - 0.12, 0), u = piso.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 2.4, u.getY(i) * 2.6); poner(piso, matTabla);
    const tubos = [], tubo = (x, y, z, l, r, eje) => { const p = new THREE.CylinderGeometry(r, r, l, 8); if (eje === "x") p.rotateZ(Math.PI / 2); if (eje === "z") p.rotateX(Math.PI / 2); p.translate(x, y, z); tubos.push(p); };
    for (const z of [-W + 0.12, W - 0.12]) { for (const x of [-L + 0.25, -PASO - 0.1, PASO + 0.1, L - 0.25]) tubo(x, PISO + ALTO / 2 - 0.15, z, ALTO, 0.1); for (const s of [-1, 1]) { const a = PASO + 0.1, b = L - 0.25; for (const y of [0.5, 1.7]) tubo(s * (a + b) / 2, PISO + y, z, b - a, 0.07, "x"); for (let k = 1; k < 9; k++) tubo(s * (a + (b - a) * k / 9), PISO + 1.1, z, 1.2, 0.035); } }
    for (const x of [-L + 0.25, L - 0.25]) { for (const y of [0.5, 1.7]) tubo(x, PISO + y, 0, W * 2 - 0.3, 0.07, "z"); for (let k = 1; k < 14; k++) tubo(x, PISO + 1.1, -W + W * 2 * k / 14, 1.2, 0.035); } poner(unir(tubos), pinta);
    const banca = []; for (const s of [-1, 1]) for (const z of [-2.75, 2.75]) { banca.push(caja(2.9, 0.14, 0.8, s * 4.4, PISO + 1.05, z)); for (const x of [3.2, 4.4, 5.6]) banca.push(caja(0.14, 1, 0.7, s * x, PISO + 0.5, z)); } poner(unir(banca), matTabla);
    const mt = new THREE.MeshStandardMaterial({ color: techo, map: texZinc, metalness: 0.25, roughness: 0.5 }), yt = PISO + ALTO; for (const s of [-1, 1]) { const t = new THREE.BoxGeometry(L * 2 + 1, 0.08, 4.35); t.rotateX(s * 0.24); t.translate(0, yt + 0.22, s * 2.02); poner(t, mt); } poner(caja(L * 2 + 1.1, 0.14, 0.3, 0, yt + 0.76, 0), mt);
    const vigas = []; for (const x of [-L + 0.25, -PASO - 0.1, PASO + 0.1, L - 0.25]) vigas.push(caja(0.16, 0.18, W * 2, x, yt - 0.3, 0)); poner(unir(vigas), matPoste);
    const llantas = []; for (const x of [-5, -3, 3, 5]) for (const s of [-1, 1]) { const t = new THREE.TorusGeometry(0.4, 0.16, 8, 18); t.translate(x, 0.42, s * (W + 0.02)); llantas.push(t); } poner(unir(llantas), new THREE.MeshStandardMaterial({ color: "#25262A", roughness: 0.95 }));
    // salvavidas colgados: aros naranja con franjas blancas
    const aros = []; for (const [x, z, s] of [[-3.3, W - 0.3, 1], [3.3, -W + 0.3, -1]]) { const t = new THREE.TorusGeometry(0.42, 0.13, 10, 24); t.translate(x, PISO + 2.6, z); aros.push(t); } poner(unir(aros), new THREE.MeshStandardMaterial({ color: "#E8542F", roughness: 0.6 }));
    if (numero) for (const s of [-1, 1]) { const l = letrero("Calle " + numero, "Planchón", 3.2, 1.05); l.position.set(0, yt - 0.72, s * (W + 0.06)); l.rotation.y = s > 0 ? 0 : Math.PI; g.add(l); }
    return g;
  }
  // embarcadero: rampa de tablas que baja del andén al planchón, con postes y cuerda
  function embarcadero({ x, zAgua, zTierra, alto }) {
    const g = new THREE.Group(), zs = [0, 0.5, 1].map(u => V(x, 0, zAgua + (zTierra - zAgua) * u)), pil = [], cu = []; g.add(malecon(new THREE.CatmullRomCurve3(zs), alto, { medio: 2.3, muestras: 14, alza: 0, material: tablaDoble, paso: 5, bordes: false }));
    for (const s of [-1, 1]) { const P = [0.03, 0.34, 0.66, 0.97].map(u => { const z = zAgua + (zTierra - zAgua) * u; return V(x + s * 2.4, alto(x, z), z); }); P.forEach(p => { const c = new THREE.CylinderGeometry(0.15, 0.18, 4.4, 10); c.translate(p.x, p.y - 0.6, p.z); pil.push(c); }); for (let i = 0; i < 3; i++) for (const h of [1.4, 0.8]) cu.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(P[i].x, P[i].y + h, P[i].z), V(P[i].x, (P[i].y + P[i + 1].y) / 2 + h - 0.2, (P[i].z + P[i + 1].z) / 2), V(P[i + 1].x, P[i + 1].y + h, P[i + 1].z)]), 10, 0.05, 6)); }
    armar(g, pil, matPoste); armar(g, cu, matCuerda); return g;
  }
  const poste = (g, x, y, z, alto) => { const p = new THREE.CylinderGeometry(0.22, 0.32, alto, 12); p.translate(x, y + alto / 2 - 0.3, z); armar(g, [p], matPoste, false); };
  // rosa de los vientos sobre azul: el piso del pasaporte del explorador
  const pisoPasaporte = pisoCon(pz => { const c = N2 / 2, L = 48, oro = ["#E5B73B", "#D9AB33", "#F0C552"], crema = ["#F3E9D2", "#E9DDC0"]; for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) pz(q => q.rect(i * L + 1.5, j * L + 1.5, L - 3, L - 3), uno(["#1F3F73", "#24487F", "#1B3A6B", "#2A5089"])); const anillo = (r0, r1, n, t) => { for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = a + 6.2832 / n - 0.012; pz(q => { q.arc(c, c, r1, a, b); q.arc(c, c, r0, b, a, true); q.closePath(); }, uno(t)); } };
    pz(q => q.arc(c, c, 226, 0, 6.2832), "#F3E9D2"); anillo(230, 262, 48, oro); anillo(272, 290, 60, crema); for (let k = 0; k < 8; k++) { const diag = k < 4, a = k * Math.PI / 2 + (diag ? Math.PI / 4 : 0), R = diag ? 140 : 222, w = diag ? 34 : 46, p = (r, d) => [c + Math.cos(a + d) * r, c + Math.sin(a + d) * r]; pz(poli([[c, c], p(w, 0.785), p(R, 0)]), diag ? "#D9701A" : "#1B3A6B"); pz(poli([[c, c], p(w, -0.785), p(R, 0)]), diag ? "#F0A048" : "#3E6CA8"); } }, "#13294d");

  /* ---------- el río: puente metálico, muelle, embarcaciones, garzas e iguanas ---------- */
  const armar = (g, geos, mat, libre = true) => { const m = new THREE.Mesh(unir(geos.map(q => q.index ? q.toNonIndexed() : q)), mat); m.castShadow = m.receiveShadow = true; m.userData.libre = libre; g.add(m); return m; };   // libre: el caminante no choca con su caja completa
  // perfil de acero entre dos puntos: dos alas y un alma, como las vigas de verdad
  function perfil(a, b, ancho, alto, espesor = 0.05) { const d = b.clone().sub(a), L = d.length(), m = new THREE.Matrix4().lookAt(b, a, Math.abs(d.x) + Math.abs(d.z) < 0.01 * L ? V(0, 0, 1) : V(0, 1, 0)).setPosition(a.clone().add(b).multiplyScalar(0.5)); return [caja(ancho, espesor, L, 0, alto / 2, 0), caja(ancho, espesor, L, 0, -alto / 2, 0), caja(espesor, alto, L, 0, 0, 0)].map(g => g.applyMatrix4(m)); }
  const matAcero = new THREE.MeshStandardMaterial({ color: "#A7B4BA", metalness: 0.45, roughness: 0.5 }), matConcreto = new THREE.MeshStandardMaterial({ color: "#B9B2A4", roughness: 0.95 });
  /* El puente Gustavo Rojas Pinilla (Hein Lehmann, 1960) es colgante: tres tramos de 49, 140 y 49 metros. Aquí van a escala entre sí.
     via(z): altura de la calzada; zc: mitad del río; torre: de la mitad a cada torre; lateral: largo de cada tramo de orilla */
  const matLamina = new THREE.MeshStandardMaterial({ color: "#A9ADA9", metalness: 0.5, roughness: 0.65 });   // lámina de acero
  function puente({ x, zc, torre, lateral, medio, via, fines, altura, matFoco, pasarela }) {   // pasarela: { centro, medio, alto(z), fines }
    const g = new THREE.Group(), z0 = zc - torre - lateral, z1 = zc + torre + lateral, acero = [], concreto = [], baranda = [], cables = [], pendolas = [], focos = [], ALTO_TORRE = 21, FONDO = 1.9, COLUMNA = 1.45, XC = medio + 0.8, BARANDA = 2.6, calle = medio - 0.3, W = pasarela.centro + pasarela.medio;
    const alto = (X, Z) => via(Z), recta = (dx, a, b) => new THREE.CatmullRomCurve3([0, 0.33, 0.66, 1].map(u => V(x + dx, 0, a + (b - a) * u)));
    g.add(malecon(recta(0, fines[0], fines[1]), alto, { medio: calle, muestras: 150, alza: 0.05, material: matAsfalto, paso: calle * 2, bordes: false }));
    // los pasos peatonales van por fuera de los cables, a lado y lado, y bajan por escaleras a las dos orillas
    const PC = pasarela.centro, PM = pasarela.medio, pa = (Z, lado) => pasarela.alto(Z, x + lado), tabla = [], pasos = [], tierra = Z => altura(x, Z);
    for (const s of [-1, 1]) { g.add(malecon(recta(s * PC, z0, z1), (X, Z) => pa(Z, s), { medio: PM, muestras: 90, alza: 0, material: matLamina, paso: 2.6, bordes: false }));
      for (const [a, b] of [[z0, pasarela.fines[0]], [z1, pasarela.fines[1]]]) { const n = 19, L = Math.abs(b - a) / n, d = Math.sign(b - a); for (let i = 0; i < n; i++) { const Z = a + d * (i + 0.5) * L, y = pa(Z, s); pasos.push(caja(PM * 2, 0.14, L * 1.25, x + s * PC, y - 0.07, Z)); }
        for (const l of [-1, 1]) for (let i = 0; i < 6; i++) { const A = a + (b - a) * i / 6, B = a + (b - a) * (i + 1) / 6; acero.push(...perfil(V(x + s * PC + l * PM, pa(A, s) - 0.3, A), V(x + s * PC + l * PM, pa(B, s) - 0.3, B), 0.18, 0.62, 0.07)); }
        for (const u of [0.3, 0.62]) { const Z = a + (b - a) * u, y = pa(Z, s) - 0.5, h = y - tierra(Z) + 0.8; if (h > 1) for (const l of [-1, 1]) acero.push(caja(0.3, h, 0.3, x + s * PC + l * (PM - 0.2), y - h / 2, Z)); }
        // el aviso al pie de cada escalera
        const Zp = b + d * 0.2, yp = altura(x + s * (PC + PM + 0.35), Zp); acero.push(caja(0.14, 3.6, 0.14, x + s * (PC + PM + 0.35), yp + 1.6, Zp)); const l = letrero("Paso peatonal", "Sube y cruza el Sinú", 2.7, 0.85); l.position.set(x + s * (PC + PM + 0.35), yp + 3.9, Zp + 0.09); g.add(l); const l2 = l.clone(); l2.rotation.y = Math.PI; l2.position.z = Zp - 0.09; g.add(l2); } }
    armar(g, pasos, matLamina);
    // tablero: viga de borde, travesaños y losa
    const N = 34, Z = i => z0 + (z1 - z0) * i / N, pt = (dx, i, dy) => V(x + dx, via(Z(i)) + dy, Z(i));
    for (let i = 0; i < N; i++) { concreto.push(...[-1, 1].map(s => { const a = pt(s * medio / 2, i, -0.2), b = pt(s * medio / 2, i + 1, -0.2), d = b.clone().sub(a), m = new THREE.Matrix4().lookAt(b, a, V(0, 1, 0)).setPosition(a.add(b).multiplyScalar(0.5)); return caja(medio, 0.36, d.length() + 0.05, 0, 0, 0).applyMatrix4(m); }));
      for (const s of [-1, 1]) acero.push(...perfil(pt(s * medio, i, -0.28), pt(s * medio, i + 1, -0.28), 0.4, 0.95, 0.08)); acero.push(...perfil(pt(-medio, i, -0.62), pt(medio, i, -0.62), 0.26, 0.44, 0.05)); for (const s of [-1, 1]) { acero.push(...perfil(pt(s * W, i, -0.12), pt(s * W, i + 1, -0.12), 0.16, 0.5, 0.06)); if (i > 0) acero.push(...perfil(pt(s * medio, i, -0.75), pt(s * W, i, -0.12), 0.16, 0.26, 0.05)); } }
    // barandas de acero, en el tablero y en las rampas
    const M = 86; for (const s of [-1, 1]) for (let i = 0; i <= M; i++) { const z = fines[0] + (fines[1] - fines[0]) * i / M, y = via(z); if (y - altura(x, z) < 0.9) continue; baranda.push(caja(0.14, BARANDA, 0.14, x + s * (medio - 0.1), y + BARANDA / 2, z)); const w = fines[0] + (fines[1] - fines[0]) * (i + 1) / M; if (i < M && via(w) - altura(x, w) >= 0.9) for (const h of [0.75, 1.65, BARANDA]) baranda.push(...perfil(V(x + s * (medio - 0.1), y + h, z), V(x + s * (medio - 0.1), via(w) + h, w), 0.16, 0.16, 0.06).slice(0, 2)); }
    // pasamanos de los pasos peatonales, a los dos lados, también en las escaleras
    { const [a, b] = pasarela.fines, K = 104; for (const s of [-1, 1]) for (const l of [-1, 1]) for (let i = 0; i < K; i++) { const X = x + s * (PC + l * PM), A = a + (b - a) * i / K, B = a + (b - a) * (i + 1) / K; baranda.push(caja(0.12, BARANDA, 0.12, X, pa(A, s) + BARANDA / 2, A)); for (const h of [0.75, 1.65, BARANDA]) baranda.push(...perfil(V(X, pa(A, s) + h, A), V(X, pa(B, s) + h, B), 0.14, 0.14, 0.06).slice(0, 2)); } }
    // torres: dos columnas unidas por riostras en equis y un dintel
    for (const s of [-1, 1]) { const z = zc + s * torre, y = via(z), cima = y + ALTO_TORRE, base = altura(x, z) - 1.2;
      for (const l of [-1, 1]) { const c = caja(COLUMNA, cima - base, FONDO, 0, 0, 0), p = c.attributes.position; for (let i = 0; i < p.count; i++) { const f = p.getY(i) > 0 ? 0.68 : 1.12; p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } c.translate(x + l * XC, (cima + base) / 2, z); acero.push(c); for (const dz of [-1, 1]) acero.push(caja(COLUMNA * 1.1, cima - y - 0.4, 0.12, x + l * XC, (cima + y) / 2, z + dz * FONDO * 0.37)); acero.push(caja(1.9, 0.7, 2.3, x + l * XC, cima + 0.1, z)); concreto.push(caja(3.4, 3.4, 4.2, x + l * XC, Math.max(-0.4, altura(x, z) - 0.6) - 0.6, z)); }
      for (const h of [9.4, ALTO_TORRE - 0.6]) acero.push(...perfil(V(x - XC, y + h, z), V(x + XC, y + h, z), 0.9, 1.1, 0.1)); for (const k of [-1, 1]) acero.push(...perfil(V(x - k * XC, y + 9.9, z), V(x + k * XC, y + ALTO_TORRE - 1.2, z), 0.5, 0.5, 0.07)); acero.push(...perfil(V(x - XC, y - 0.95, z), V(x + XC, y - 0.95, z), 0.6, 0.5, 0.07)); }
    // cables: parábola en el centro, rectos hasta el anclaje en las orillas; de ellos bajan las péndolas
    const cabo = z => { const u = (z - zc) / torre; if (Math.abs(u) <= 1) { const c = via(zc) + 3.4, t = via(zc + torre) + ALTO_TORRE + 0.2; return c + (t - c) * u * u; } const k = (Math.abs(z - zc) - torre) / lateral, t = via(zc + torre) + ALTO_TORRE + 0.2, e = via(z1) + 0.3; return t + (e - t) * k; };
    for (const l of [-1, 1]) { for (const [a, b, n] of [[z0, zc - torre, 6], [zc - torre, zc + torre, 40], [zc + torre, z1, 6]]) cables.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: n + 1 }, (_, i) => { const z = a + (b - a) * i / n; return V(x + l * XC, cabo(z), z); })), n * 2, 0.27, 8));
      for (let z = z0 + 3, k = 0; z < z1 - 2; z += 3, k++) { if (Math.abs(Math.abs(z - zc) - torre) < 1) continue; const a = cabo(z), b = via(z) - 0.2; if (a - b < 0.5) continue; const c = new THREE.CylinderGeometry(0.085, 0.085, a - b, 6); c.translate(x + l * XC, (a + b) / 2, z); pendolas.push(c); pendolas.push(caja(0.26, 0.3, 0.3, x + l * XC, a, z)); acero.push(caja(0.9, 0.16, 0.34, x + l * (XC - 0.25), b, z)); if (k % 2 === 0) { const f = new THREE.SphereGeometry(0.24, 8, 6); f.translate(x + l * XC, a + 0.5, z); focos.push(f); } } concreto.push(caja(1.7, 3.4, 3, x + l * XC, via(z0) - 1.4, z0 - 0.6), caja(1.7, 3.4, 3, x + l * XC, via(z1) - 1.4, z1 + 0.6)); }
    const amarillo = new THREE.MeshStandardMaterial({ color: "#EDB51C", metalness: 0.15, roughness: 0.5 });   // el amarillo que lo identifica en Montería
    armar(g, acero, amarillo); armar(g, concreto, matConcreto); armar(g, baranda, amarillo); armar(g, cables, new THREE.MeshStandardMaterial({ color: "#6E7A80", metalness: 0.7, roughness: 0.45 })); armar(g, pendolas, amarillo); if (matFoco) armar(g, focos, matFoco).castShadow = false;
    // muros de piedra de las rampas, del borde del tablero al suelo
    for (const [a, b] of [[z0, fines[0]], [z1, fines[1]]]) { const pos = [], uv = [], idx = [], n = 20; for (const l of [-1, 1]) { const b0 = pos.length / 3, X = x + l * medio; for (let i = 0; i <= n; i++) { const Z = a + (b - a) * i / n, h = via(Z) + 0.2; pos.push(X, h, Z, X, altura(X, Z) - 0.8, Z); uv.push(i / 4, h * 0.25, i / 4, (altura(X, Z) - 0.8) * 0.25); if (i < n) { const k = b0 + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } } { const b0 = pos.length / 3; for (const l of [-1, 1]) { pos.push(x + l * medio, via(a), a, x + l * medio, altura(x, a) - 0.8, a); uv.push(l * 1.5, 2, l * 1.5, 0); } idx.push(b0, b0 + 1, b0 + 2, b0 + 1, b0 + 3, b0 + 2); }
      const m = new THREE.BufferGeometry(); m.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); m.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); m.setIndex(idx); m.computeVertexNormals(); const mm = matPiedra.clone(); mm.side = THREE.DoubleSide; const q = new THREE.Mesh(m, mm); q.castShadow = q.receiveShadow = true; g.add(q); }
    return g;
  }
  // casco de embarcación por secciones: la proa mira a +x; popa recta para la lancha, dos puntas para la canoa
  function casco(L, W, H, { popa = false, sube = 0.3, grueso = 0.05 } = {}) {
    const n = 34, m = 14, pos = [], uv = [], idx = [], ancho = t => t > 0 || !popa ? Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.5)), 0.62) : 1 - 0.14 * t * t, borda = t => H + sube * H * Math.pow(Math.abs(t), 2.4) * (t < 0 && popa ? 0.15 : 1);
    for (const [k, inv] of [[0, false], [1, true]]) { const b = pos.length / 3; for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1, w = Math.max(0.012, ancho(t) * W / 2 - (k ? grueso : 0)), h = borda(t), fondo = (k ? grueso * 1.6 : 0) + (popa && t < 0 ? 0 : sube * H * 0.75 * Math.pow(Math.abs(t), 5)); for (let j = 0; j <= m; j++) { const a = j / m * Math.PI, c = Math.cos(a), s = Math.pow(Math.sin(a), 0.62); pos.push(t * (L / 2 - (k ? grueso : 0)), h - (h - fondo) * s, c * w * (0.82 + 0.18 * (1 - s))); uv.push(i / n * 3, j / m); } }
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const p = b + i * (m + 1) + j, q = p + m + 1; inv ? idx.push(p, q, p + 1, q, q + 1, p + 1) : idx.push(p, p + 1, q, q, p + 1, q + 1); } }
    const o = (n + 1) * (m + 1); for (let i = 0; i < n; i++) for (const j of [0, m]) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, b, a + o, b, b + o, a + o); } if (popa) for (let j = 0; j < m; j++) idx.push(j, j + 1, o + j, j + 1, o + j + 1, o + j);
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  const doble = m => { const q = m.clone(); q.side = THREE.DoubleSide; return q; };
  function canoa() { const g = new THREE.Group(), md = doble(matTabla); armar(g, [casco(6.6, 1.25, 0.62, { sube: 0.55, grueso: 0.07 })], md); armar(g, [-1.7, 0.1, 1.9].map(x => caja(0.34, 0.06, 1.0, x, 0.46, 0)), matTabla); const red = new THREE.SphereGeometry(0.34, 12, 8); red.scale(1.3, 0.45, 0.9); red.translate(-0.8, 0.22, 0); armar(g, [red], new THREE.MeshStandardMaterial({ color: "#C9BE9C", roughness: 1 })); return g; }
  function lancha() { const g = new THREE.Group(), azul = new THREE.MeshStandardMaterial({ color: "#1F6B8A", roughness: 0.35, side: THREE.DoubleSide }), crema = new THREE.MeshStandardMaterial({ color: "#F4EEE0", roughness: 0.45 }), negro = new THREE.MeshStandardMaterial({ color: "#23272C", roughness: 0.4 });
    armar(g, [casco(5.6, 1.9, 0.85, { popa: true, sube: 0.42, grueso: 0.06 })], azul); armar(g, [caja(3.9, 0.05, 1.25, -0.55, 0.26, 0), ...[-1.5, -0.4, 0.7].map(x => caja(0.42, 0.09, 1.5, x, 0.58, 0)), ...[-1.5, -0.4, 0.7].map(x => caja(0.09, 0.3, 1.3, x, 0.4, 0))], crema); armar(g, [caja(0.3, 0.62, 0.34, -2.86, 1.02, 0), caja(0.14, 1.1, 0.12, -2.88, 0.32, 0), caja(0.5, 0.05, 0.05, -2.5, 1.02, 0)], negro);
    const tubos = [], to = (p, r = 0.028) => { const t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q => V(...q))), 20, r, 6); tubos.push(t); }; for (const x of [-1.6, 0.8]) to([[x, 0.85, 0.84], [x, 1.9, 0.78], [x, 2.12, 0.4], [x, 2.16, 0], [x, 2.12, -0.4], [x, 1.9, -0.78], [x, 0.85, -0.84]]); armar(g, tubos, matAcero); const t = new THREE.CylinderGeometry(1.5, 1.5, 2.9, 24, 1, true, -0.6, 1.2); t.rotateX(Math.PI / 2); t.rotateY(Math.PI / 2); t.rotateX(Math.PI); t.computeBoundingBox(); t.translate(-0.4, 2.2 - t.boundingBox.max.y, 0); armar(g, [t], new THREE.MeshStandardMaterial({ color: "#F2C22E", roughness: 0.8, side: THREE.DoubleSide })); return g; }
  function letrero(texto, sub, ancho, alto) { const c = lienzo(1024, Math.round(1024 * alto / ancho)), x = c.getContext("2d"), h = c.height; x.fillStyle = "#1B3A6B"; x.fillRect(0, 0, 1024, h); x.strokeStyle = "#F4C542"; x.lineWidth = 12; x.strokeRect(16, 16, 992, h - 32); x.fillStyle = "#FBF6EC"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = `bold ${h * 0.4}px Georgia`; x.fillText(texto, 512, h * 0.42); x.fillStyle = "#F4C542"; x.font = `${h * 0.17}px Georgia`; x.fillText(sub, 512, h * 0.77); const t = textura(c); return new THREE.Mesh(new THREE.PlaneGeometry(ancho, alto), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 })); }
  // florecita silvestre: cinco pétalos curvos y un centro claro; el color lo pone cada mata
  const florGeo = (() => { const pos = [], col = [], P = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r], tri = (...v) => v.forEach(([q, c]) => { pos.push(...q); col.push(c, c, c); }); for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2, o = P(a, 0.015, 0), i = P(a - 0.42, 0.13, 0.05), d = P(a + 0.42, 0.13, 0.05), m = P(a, 0.21, 0.035); tri([o, 0.7], [d, 1], [i, 1]); tri([i, 1], [d, 1], [m, 1.05]); } for (let k = 0; k < 5; k++) tri([P(k / 5 * 6.283, 0.045, 0.02), 1.5], [[0, 0.07, 0], 1.7], [P((k + 1) / 5 * 6.283, 0.045, 0.02), 1.5]); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; })();
  // palma seca: hebras claras y oscuras que bajan por el techo
  const matPalma = (() => { const c = lienzo(512, 128), x = c.getContext("2d"); x.fillStyle = "#A98B50"; x.fillRect(0, 0, 512, 128); const T = ["#C9AE70", "#DCC58C", "#8C6F3B", "#B59A5E", "#6F5730", "#E6D3A0"]; for (let i = 0; i < 1500; i++) { x.strokeStyle = T[i % 6]; x.globalAlpha = 0.75; x.lineWidth = 0.8 + azar() * 1.8; const a = azar() * 512, b = azar() * 90 - 20; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (azar() - 0.5) * 12, b + 30 + azar() * 70); x.stroke(); } x.globalAlpha = 1; const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, "rgba(60,42,18,.55)"); g.addColorStop(0.35, "rgba(60,42,18,0)"); x.fillStyle = g; x.fillRect(0, 0, 512, 128); const t = textura(c); t.repeat.set(5, 1); return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 2, roughness: 1, side: THREE.DoubleSide }); })();
  // muelle: tablas una a una, pilotes amarrados con cuerda, y una caseta de palma para los pasajes
  function muelle({ x, zAgua, zOrilla, y, altura }) {
    const g = new THREE.Group(), L = zOrilla - zAgua, tablas = [], pil = [], cu = [], n = Math.round(L / 0.36); for (let i = 0; i < n; i++) { const t = caja(4.1 + 0.12 * Math.sin(i * 7.3), 0.12, 0.33, x + 0.05 * Math.sin(i * 3.1), y + 0.02 * Math.sin(i * 5.7), zAgua + (i + 0.5) * L / n), u = t.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) * 0.8 + (i % 5) * 0.13, (u.getY(k) + i % 8) / 8); tablas.push(t); } armar(g, tablas, matTabla); armar(g, [-1.5, 1.5].map(d => caja(0.2, 0.26, L, x + d, y - 0.19, (zAgua + zOrilla) / 2)), matPoste);
    const zs = []; for (let z = zAgua + 0.15; z <= zOrilla + 0.01; z += (L - 0.3) / 4) zs.push(z); for (const s of [-1, 1]) { for (const z of zs) { const p = new THREE.CylinderGeometry(0.15, 0.18, 4.2, 12); p.translate(x + s * 2.0, y - 0.95, z); pil.push(p); const c = new THREE.SphereGeometry(0.17, 12, 8); c.scale(1, 0.55, 1); c.translate(x + s * 2.0, y + 1.16, z); pil.push(c); for (let k = 0; k < 3; k++) { const o = new THREE.TorusGeometry(0.165, 0.028, 6, 16); o.rotateX(Math.PI / 2); o.translate(x + s * 2.0, y + 0.88 + k * 0.05, z); cu.push(o); } } for (let i = 0; i < zs.length - 1; i++) for (const h of [0.92, 0.5]) cu.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(x + s * 2, y + h, zs[i]), V(x + s * 2, y + h - 0.16, (zs[i] + zs[i + 1]) / 2), V(x + s * 2, y + h, zs[i + 1])]), 10, 0.035, 6)); } armar(g, pil, matPoste); armar(g, cu, matCuerda);
    // caseta
    const cz = zOrilla + 4.6, h0 = altura(x, cz) + 0.12, k = new THREE.Group(); k.position.set(x, h0, cz); k.scale.setScalar(1.38); g.add(k); armar(k, [caja(5.6, 0.3, 4.6, 0, -0.05, 0)], matPiedra); const muro = new THREE.MeshStandardMaterial({ color: "#F2E7CF", roughness: 0.9 }), franja = new THREE.MeshStandardMaterial({ color: "#1F8A8A", roughness: 0.8 });
    armar(k, [caja(1.7, 2.7, 3.4, 1.55, 1.45, 0)], muro, false); armar(k, [caja(1.74, 0.5, 3.44, 1.55, 0.35, 0)], franja); armar(k, [caja(0.05, 0.95, 1.7, 0.69, 1.75, 0.1)], new THREE.MeshStandardMaterial({ color: "#2A3A40", roughness: 0.3 })); armar(k, [caja(0.5, 0.09, 2.0, 0.5, 1.22, 0.1), caja(0.14, 0.1, 1.95, 0.67, 2.28, 0.1)], matTabla); const po = []; for (const [a, b] of [[-2.4, -1.9], [-2.4, 1.9], [2.5, -1.9], [2.5, 1.9], [0, -1.9], [0, 1.9]]) { const c = new THREE.CylinderGeometry(0.1, 0.12, 2.9, 10); c.translate(a, 1.45, b); po.push(c); } armar(k, po, matPoste); armar(k, [caja(0.45, 0.09, 2.6, -1.9, 0.62, 0), caja(0.36, 0.5, 0.1, -1.9, 0.34, -1.1), caja(0.36, 0.5, 0.1, -1.9, 0.34, 1.1)], matTabla);
    // techo de palma: capas de hojas que cuelgan
    const palma = []; for (let c = 0; c < 6; c++) { const r = 4.25 - c * 0.66, yy = 2.75 + c * 0.42, m = new THREE.CylinderGeometry(r - 0.95, r, 0.72, 40, 1, true), p = m.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { const q = 1 + 0.05 * Math.sin(i * 12.9); p.setX(i, p.getX(i) * q); p.setZ(i, p.getZ(i) * q); p.setY(i, p.getY(i) - 0.12 * Math.abs(Math.sin(i * 7.7))); } m.scale(1, 1, 0.82); m.translate(0, yy + 0.3, 0); palma.push(m); } armar(k, palma, matPalma);
    const l = letrero("Muelle turístico", "Paseos por el río Sinú", 3.4, 0.95); l.scale.setScalar(0.86); l.position.set(-0.2, 2.18, 2.06); k.add(l); const l2 = l.clone(); l2.rotation.y = Math.PI; l2.position.z = -2.06; k.add(l2); return g;
  }
  /* ---------- animales: cuerpos barridos a lo largo de una curva, con el grosor de cada tramo ---------- */
  function barrido(puntos, { n = 40, lados = 14, plano = 1, color = null, tapas = true } = {}) {   // puntos: [x, y, z, radio]
    const c = new THREE.CatmullRomCurve3(puntos.map(p => V(p[0], p[1], p[2]))), R = puntos.map(p => p[3]), pos = [], uv = [], col = [], idx = [], k = new THREE.Color(), nn = puntos.length - 1; for (let i = 0; i <= n; i++) { const t = i / n, p = c.getPoint(t), T = c.getTangent(t), f = t * nn, j = Math.min(nn - 1, Math.floor(f)), u = f - j, r = R[j] + (R[j + 1] - R[j]) * u * u * (3 - 2 * u), B = V(0, 0, 1), N = V(0, 0, 0).crossVectors(B, T).normalize(); for (let q = 0; q <= lados; q++) { const a = q / lados * Math.PI * 2, co = Math.cos(a), se = Math.sin(a); pos.push(p.x + N.x * co * r + B.x * se * r * plano, p.y + N.y * co * r, p.z + se * r * plano); uv.push(q / lados, t * 3); if (color) { k.set(color(t, co, se)); col.push(k.r, k.g, k.b); } } }
    for (let i = 0; i < n; i++) for (let q = 0; q < lados; q++) { const a = i * (lados + 1) + q, b = a + lados + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); if (color) g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  const matPluma = new THREE.MeshStandardMaterial({ color: "#FBFAF4", roughness: 0.8, side: THREE.DoubleSide }), matPico = new THREE.MeshStandardMaterial({ color: "#E9B23A", roughness: 0.4 }), matPata = new THREE.MeshStandardMaterial({ color: "#26282B", roughness: 0.6 });
  // ala abierta hacia +x, con plumas primarias separadas en la punta; el borde de ataque mira a +z
  const alaGeo = (() => { const f = new THREE.Shape(); f.moveTo(0, 0.3); f.bezierCurveTo(0.5, 0.46, 0.9, 0.4, 1.25, 0.26); f.lineTo(2.05, 0.06); const T = [[1.95, -0.12], [1.72, -0.1], [1.78, -0.26], [1.5, -0.2], [1.52, -0.38], [1.24, -0.3], [1.2, -0.46], [0.96, -0.36], [0.86, -0.48], [0.62, -0.38], [0.48, -0.46], [0.3, -0.36], [0, -0.34]]; T.forEach(p => f.lineTo(...p)); f.closePath(); const g = new THREE.ExtrudeGeometry(f, { depth: 0.02, bevelEnabled: false }); g.rotateX(Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + 0.1 * Math.sin(Math.min(1, p.getX(i) / 2) * 2.6)); g.computeVertexNormals(); return g; })();
  function garza({ volando = false } = {}) {   // mira a +x
    const g = new THREE.Group(), blanco = [], cu = volando ? [[-0.62, 1.52, 0, 0.05], [-0.35, 1.56, 0, 0.17], [0.05, 1.6, 0, 0.26], [0.42, 1.62, 0, 0.17], [0.66, 1.56, 0, 0.09], [0.72, 1.7, 0, 0.075], [0.62, 1.82, 0, 0.07], [0.8, 1.88, 0, 0.09], [0.98, 1.86, 0, 0.05]] : [[-0.72, 1.36, 0, 0.03], [-0.42, 1.5, 0, 0.17], [-0.02, 1.62, 0, 0.27], [0.36, 1.76, 0, 0.19], [0.58, 1.98, 0, 0.095], [0.56, 2.28, 0, 0.07], [0.42, 2.52, 0, 0.064], [0.46, 2.78, 0, 0.066], [0.62, 2.9, 0, 0.095], [0.8, 2.87, 0, 0.055]];
    blanco.push(barrido(cu, { n: 60, lados: 16, plano: 0.86 })); if (!volando) for (const s of [-1, 1]) { const a = new THREE.SphereGeometry(0.3, 18, 12); a.scale(1.75, 0.72, 0.22); a.rotateZ(0.34); a.translate(-0.16, 1.62, s * 0.19); blanco.push(a); for (let k = 0; k < 4; k++) { const p = new THREE.SphereGeometry(0.1, 8, 6); p.scale(2.6, 0.3, 0.16); p.rotateZ(0.42 + k * 0.07); p.translate(-0.55 - k * 0.03, 1.42 - k * 0.045, s * (0.15 - k * 0.015)); blanco.push(p); } }
    armar(g, blanco, matPluma); const yP = volando ? 1.855 : 2.865, xP = volando ? 0.95 : 0.76, pi = new THREE.ConeGeometry(0.042, 0.52, 10); pi.rotateZ(-Math.PI / 2); pi.scale(1, 1, 0.8); pi.translate(xP + 0.27, yP - 0.02, 0); armar(g, [pi], matPico); armar(g, [-1, 1].map(s => { const e = new THREE.SphereGeometry(0.014, 8, 6); e.translate(xP - 0.09, yP + 0.035, s * 0.066); return e; }), matPata);
    const pa = [], hueso = (a, b, r) => pa.push(new THREE.TubeGeometry(new THREE.LineCurve3(V(...a), V(...b)), 1, r, 7)); for (const s of [-1, 1]) if (volando) hueso([-0.5, 1.5, s * 0.06], [-1.45, 1.42, s * 0.05], 0.02); else { hueso([0, 1.45, s * 0.1], [-0.07, 0.8, s * 0.1], 0.026); hueso([-0.07, 0.8, s * 0.1], [0.02, 0.02, s * 0.1], 0.021); for (const [dx, dz] of [[0.2, 0], [0.16, 0.1], [0.16, -0.1], [-0.11, 0]]) hueso([0.02, 0.02, s * 0.1], [0.02 + dx, 0.012, s * 0.1 + dz], 0.013); } armar(g, pa, matPata); return g;
  }
  function iguana() {   // mira a +x; devuelve la cabeza aparte para que asienta
    const g = new THREE.Group(), cab = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, bumpMap: texCorteza, bumpScale: 1.1 }), verde = (t, co) => { const f = Math.sin(t * 74) > 0.55 && t > 0.42 ? 1 : 0; return co < -0.55 ? "#A9B96A" : f ? "#4A5A2C" : t > 0.6 ? "#8A8B4A" : "#6E9C3E"; };
    const cuerpo = barrido([[0.72, 0.1, 0, 0.13], [0.5, 0.08, 0, 0.19], [0.15, 0.05, 0, 0.27], [-0.25, 0.04, 0, 0.26], [-0.6, 0.02, 0, 0.17], [-1.05, -0.06, 0.1, 0.105], [-1.7, -0.14, 0.02, 0.065], [-2.35, -0.17, -0.24, 0.035], [-2.9, -0.17, -0.1, 0.008]], { n: 80, lados: 16, plano: 0.92, color: verde }); armar(g, [cuerpo], mat); const tono = c => (q => { const k = new THREE.Color(c), n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); q.setAttribute("color", new THREE.BufferAttribute(a, 3)); return q; });
    armar(cab, [barrido([[0.55, 0.08, 0, 0.12], [0.74, 0.14, 0, 0.13], [0.92, 0.2, 0, 0.145], [1.08, 0.18, 0, 0.115], [1.24, 0.14, 0, 0.05]], { n: 26, lados: 16, plano: 0.8, color: (t, co) => co < -0.4 ? "#B9C37C" : "#7BA647" }), tono("#C2B36A")(barrido([[0.68, 0.02, 0, 0.02], [0.86, -0.02, 0, 0.11], [1.04, 0.08, 0, 0.03]], { n: 12, lados: 10, plano: 0.22 }))], mat); const ojos = [-1, 1].map(s => { const e = new THREE.SphereGeometry(0.026, 10, 8); e.translate(1.0, 0.25, s * 0.095); return e; }); armar(cab, ojos, matPata); g.add(cab);
    const pinchos = []; for (let i = 0; i < 26; i++) { const x = 0.78 - i * 0.07, h = 0.15 * Math.sin(Math.min(1, (i + 3) / 9) * 1.57) * (1 - i / 32), y = i < 5 ? 0.22 + i * 0.012 : 0.31 - Math.max(0, i - 11) * 0.0135; const c = new THREE.ConeGeometry(0.026, h, 5); c.scale(1, 1, 0.35); c.rotateZ(0.42); c.translate(x, y + h * 0.4, 0); pinchos.push(tono(i % 2 ? "#5C6B33" : "#8B9A52")(c)); } armar(g, pinchos, mat);
    const patas = [], h = (p, r) => patas.push(barrido(p.map((q, i) => [...q, r[i]]), { n: 14, lados: 9, color: () => "#5F8A38" })); for (const s of [-1, 1]) { h([[0.42, 0.0, s * 0.16], [0.36, 0.04, s * 0.36], [0.46, -0.24, s * 0.42]], [0.08, 0.062, 0.034]); h([[-0.42, 0.0, s * 0.14], [-0.22, 0.08, s * 0.4], [-0.4, -0.22, s * 0.46]], [0.105, 0.085, 0.04]); for (const X of [0.46, -0.4]) for (let k = 0; k < 4; k++) h([[X, -0.235, s * 0.43], [X + 0.09 + k * 0.012, -0.235, s * (0.38 + k * 0.05)], [X + 0.16, -0.245, s * (0.35 + k * 0.07)]], [0.02, 0.013, 0.004]); } armar(g, patas, mat); return { g, cab };
  }

  return { florGeo, puente, embarcadero, poste, letrero, matAsfalto, matConcreto, matAcero, muelle, canoa, lancha, garza, iguana, alaGeo, matPluma, letras, faroles, matLuz, planchon, pisoPasaporte, especies, sembrar, malecon, mirador, avenida, AVENIDA, METRO, ciudad, matMadera, matLadrillo, matTabla, matSardinel, matPiedra, pisos, pisoPlaza, azar };
}
