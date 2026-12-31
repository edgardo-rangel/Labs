// Cómo se mueven Mati, Yine, Arte y la gente de la ronda. Lo usan el mapa y todas las estaciones.
// Cada pie tiene su recorrido (talón, planta, punta y vuelo) y la pierna se dobla para alcanzarlo, así no patina.
// El eje z mira al frente y las medidas son las del cuerpo a escala 1. Una vuelta de la fase son dos pasos: en 0 apoya el talón izquierdo.

const TAU = Math.PI * 2, ALTO_TOBILLO = 0.088, TALON = -0.055, BOLA = 0.105, SUELO = -0.008;
const limitar = (v, a, b) => Math.min(b, Math.max(a, v)), mezcla = (a, b, t) => a + (b - a) * t;
const suave = (a, b, v) => { const t = limitar((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const vuelta = a => Math.atan2(Math.sin(a), Math.cos(a));
const entre = (a, b) => a + (b - a) * Math.random();
const resorte = (s, meta, w, dt) => { s.v += (w * w * (meta - s.x) - 2 * w * s.v) * dt; s.x += s.v * dt; return s.x; };
const nuevoResorte = (x = 0) => ({ x, v: 0 });

// lo que hace cada quien mientras espera
const GESTOS = {
  mati: ["lupa", "lupa", "explicar", "cintura"], yine: ["medir", "medir", "explicar", "pensar", "cintura"], arte: ["trazar", "trazar", "explicar", "cintura"],
  gente: ["cintura", "reloj", "estirar", "pensar", "explicar"], sombrero: ["sombrero", "cintura", "explicar", "pensar"]
};
const DURACION = { lupa: 4.6, medir: 4.2, pintar: 6.5, trazar: 5.6, explicar: 3.4, cintura: 4.8, pensar: 4.4, mostrar: 3.6, reloj: 2.6, estirar: 3.2, sombrero: 2.4 };

export function crearMovimiento(THREE) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ABAJO = V(0, -1, 0);
  const d = V(), cad = V(), o = V(), polo = V(), E = V(), F = V(), mundoV = V(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), qInv = new THREE.Quaternion();

  function estado(R, t) {
    if (R.mov) return R.mov;
    return R.mov = { p: Math.random(), v: 0, m: 0, giroAntes: null, giro: nuevoResorte(), acel: nuevoResorte(), peso: nuevoResorte(0.6), pesoMeta: 0.8, pesoHasta: t + entre(2, 6), rumboX: nuevoResorte(), rumboY: nuevoResorte(), miraX: 0, miraY: 0, miraHasta: 0, ladeo: nuevoResorte(), amortigua: nuevoResorte(), cansancio: 0, aire: 0, respira: Math.random() * TAU,
      parpadeo: t + entre(1, 3), gesto: null, gestoDesde: t + entre(2.5, 7), base: R.cadera.position.clone(), hombros: [R.bI, R.bD].map(b => b.hombro.position.clone()), a: Math.abs(R.pI.rodilla.position.y), b: Math.abs(R.pI.tobillo.position.y) };
  }

  /* ---------- pies ---------- */
  // tobillo cuando el pie gira th sobre el talón o sobre la bola; F0 es dónde estaría el tobillo con el pie plano
  const apoyo = (F0, th, r) => { const zp = th > 0 ? BOLA : TALON, c = Math.cos(th), s = Math.sin(th); r.y = SUELO + ALTO_TOBILLO * c + zp * s; r.z = F0 + zp + ALTO_TOBILLO * s - zp * c; r.th = th; r.punta = -Math.max(0, th); return r; };
  const ini = {}, fin = {};
  function pisada(q, dura, largo, corre, sprint, r) {
    const golpe = mezcla(-0.3, -0.06, corre), despega = mezcla(0.62, 0.85, corre), centro = mezcla(-0.03, -0.06, corre);
    if (q < dura) { const u = q / dura, desde = mezcla(0.58, 0.42, corre); return apoyo(centro + largo * (dura / 2 - q), u < 0.16 ? golpe * (1 - u / 0.16) : u > desde ? despega * Math.pow((u - desde) / (1 - desde), 1.7) : 0, r); }
    const w = (q - dura) / (1 - dura); apoyo(centro - largo * dura / 2, despega, ini); apoyo(centro + largo * dura / 2, golpe, fin);
    const m0 = -largo * (1 - dura) * 0.3, m1 = -largo * (1 - dura) * 0.55, w2 = w * w, w3 = w2 * w;
    r.z = (2 * w3 - 3 * w2 + 1) * ini.z + (w3 - 2 * w2 + w) * m0 + (3 * w2 - 2 * w3) * fin.z + (w3 - w2) * m1;
    r.y = mezcla(ini.y, fin.y, w) + mezcla(0.045, 0.2 + 0.1 * sprint, corre) * Math.sin(Math.PI * Math.pow(w, 0.78));
    r.th = mezcla(despega, golpe, suave(0.02, 0.88, w)) + corre * 0.45 * Math.sin(Math.PI * w); r.punta = -despega * (1 - suave(0, 0.35, w)); return r;
  }

  /* ---------- pierna y brazo: dos huesos que llegan a un punto ---------- */
  function pierna(R, P, objetivo, M, lado) {
    qInv.copy(R.cadera.quaternion).invert(); d.set(objetivo.x, objetivo.y, objetivo.z).sub(R.cadera.position).applyQuaternion(qInv).sub(P.muslo.position);
    const { a, b } = M, D = limitar(d.length(), 0.2, a + b - 0.002), k = Math.PI - Math.acos(limitar((a * a + b * b - D * D) / (2 * a * b), -1, 1)), C = a + b * Math.cos(k), g = Math.asin(limitar(d.x / C, -0.9, 0.9));
    const alfa = vuelta(Math.atan2(d.z, d.y) - Math.atan2(-b * Math.sin(k), -C * Math.cos(g)));
    P.muslo.rotation.set(alfa, 0, g); P.rodilla.rotation.set(k, 0, 0); P.tobillo.rotation.set(objetivo.th - alfa - k - R.cadera.rotation.x, lado * objetivo.abre - R.cadera.rotation.y, -g - R.cadera.rotation.z); if (P.punta) P.punta.rotation.x = objetivo.punta;
  }
  // lleva la muñeca hacia un punto medido desde el torso; w es cuánto se aparta de lo que el brazo venía haciendo
  function brazo(b, x, y, z, w, codo = [0.5, -0.8, -0.35]) {
    if (w < 0.002) return; const l1 = Math.abs(b.codo.position.y), l2 = b.mano ? Math.abs(b.mano.position.y) : 0.2, S = b.hombro.position;
    d.set(x, y, z).sub(S); const l = limitar(d.length(), 0.08, l1 + l2 - 0.004); d.normalize(); const a = (l1 * l1 - l2 * l2 + l * l) / (2 * l), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)); polo.set(codo[0] * b.lado, codo[1], codo[2]); polo.addScaledVector(d, -polo.dot(d)).normalize();
    E.copy(d).multiplyScalar(a).addScaledVector(polo, h); F.copy(d).multiplyScalar(l).sub(E).normalize(); q0.setFromUnitVectors(ABAJO, E.normalize()); q1.setFromUnitVectors(ABAJO, F.applyQuaternion(qInv.copy(q0).invert())); b.hombro.quaternion.slerp(q0, w); b.codo.quaternion.slerp(q1, w);
  }
  const mano = (b, x, y, z, w) => { if (b.mano) b.mano.rotation.set(mezcla(b.mano.rotation.x, x, w), mezcla(b.mano.rotation.y, y * b.lado, w), mezcla(b.mano.rotation.z, z * b.lado, w)); };

  // cada gesto mueve brazos, tronco y cabeza; w entra y sale suave, s son los segundos desde que empezó
  const HACER = {
    lupa(R, w, s) { const x = Math.sin(s * 1.5) * 0.09; brazo(R.bD, -0.08 + x, 0.445 + Math.sin(s * 2.1) * 0.02, 0.31, w, [0.8, -0.6, -0.1]); mano(R.bD, -0.25, 0, 0, w); R.torso.rotation.x += 0.15 * w; R.cabeza.rotation.y += (-0.12 - x * 1.6) * w; R.cabeza.rotation.x += 0.1 * w; brazo(R.bI, 0.2, 0.09, 0.08, w * 0.9, [1, -0.1, -0.5]); },
    medir(R, w, s) { brazo(R.bD, -0.27, 0.49, 0.35, w, [0.7, -0.7, 0]); mano(R.bD, 0.05, 0, Math.sin(s * 1.3) * 0.22, w); R.cabeza.rotation.z -= 0.14 * w; R.cabeza.rotation.y -= 0.2 * w; R.torso.rotation.y += 0.16 * w; if (R.ojos.length > 1 && s > 0.7 && s < 3.3) R.ojos[0].scale.y *= 0.2; },
    pintar(R, w, s) { const mira = suave(3.9, 4.3, s) * (1 - suave(5.0, 5.4, s)), a = s * 5.2; brazo(R.bI, 0.09, 0.26, 0.24, w, [0.7, -0.7, -0.3]); brazo(R.bD, -0.05 + Math.sin(a) * 0.035 * (1 - mira) - mira * 0.09, 0.37 + Math.cos(a * 0.5) * 0.03 + mira * 0.05, 0.29, w, [0.9, -0.5, -0.1]); mano(R.bD, 0.35 + Math.sin(a + 0.6) * 0.18 * (1 - mira), 0, 0, w); R.cabeza.rotation.x += 0.27 * w * (1 - mira * 1.2); R.torso.rotation.x += 0.05 * w; },
    trazar(R, w, s) { const a = s * 2.4, x = Math.sin(a) * 0.1, y = Math.sin(a * 2) * 0.055; brazo(R.bD, -0.06 + x, 0.47 + y, 0.36, w, [0.9, -0.5, -0.1]); mano(R.bD, -0.15 + y * 2, 0, x * 1.5, w); R.torso.rotation.y += x * 0.35 * w; R.cabeza.rotation.y += -x * 0.9 * w; R.cabeza.rotation.x += (0.03 - y * 0.6) * w; },   // dibuja un ocho en el aire
    mostrar(R, w, s) { brazo(R.bI, 0.31, 0.32, 0.27, w, [0.6, -0.8, -0.2]); mano(R.bI, 0.3, 0, 0.1, w); R.torso.rotation.y -= 0.1 * w; R.cabeza.rotation.z += 0.09 * w; R.cabeza.rotation.x -= 0.03 * Math.sin(s * 5) * w; },
    explicar(R, w, s) { const a = 0.5 + 0.5 * Math.sin(s * 2.6); brazo(R.bI, 0.25 + a * 0.08, 0.27 + a * 0.08, 0.27 - a * 0.03, w, [0.5, -0.85, -0.2]); mano(R.bI, -0.5, 0.7, 0.25 * a, w); R.torso.rotation.y += 0.08 * (a - 0.3) * w; R.cabeza.rotation.x += 0.07 * Math.max(0, Math.sin(s * 5.2)) * w; R.cabeza.rotation.z += 0.05 * w; },
    cintura(R, w) { brazo(R.bI, 0.185, 0.1, 0.07, w, [1, 0.05, -0.55]); mano(R.bI, 0, 0, 0.6, w); R.torso.rotation.x -= 0.03 * w; },
    pensar(R, w, s) { brazo(R.bI, -0.02, 0.24, 0.17, w, [0.8, -0.6, -0.1]); brazo(R.bD, -0.05, 0.44, 0.19, w, [0.35, -0.9, 0.15]); mano(R.bD, 0.25, 0, 0, w); R.cabeza.rotation.x += (-0.12 + 0.05 * Math.sin(s * 1.1)) * w; R.cabeza.rotation.z -= 0.1 * w; R.cabeza.rotation.y += 0.22 * w; },
    reloj(R, w) { brazo(R.bI, 0.03, 0.33, 0.24, w, [0.9, -0.4, -0.1]); R.cabeza.rotation.x += 0.36 * w; R.cabeza.rotation.y -= 0.05 * w; },
    estirar(R, w, s) { const k = suave(0.2, 1.4, s); for (const b of [R.bI, R.bD]) brazo(b, b.lado * mezcla(0.3, 0.2, k), mezcla(0.5, 0.84, k), 0.06, w, [1, 0.2, -0.3]); R.torso.rotation.x -= 0.12 * w * k; R.cabeza.rotation.x -= 0.14 * w * k; },
    sombrero(R, w, s) { brazo(R.bD, -0.21, 0.7, 0.13, w, [0.95, -0.3, -0.1]); mano(R.bD, 0, 0, -0.4, w); R.cabeza.rotation.x += 0.1 * w * Math.max(0, Math.sin(s * 2.4)); }
  };

  const izq = {}, der = {};
  // sentado en una bicicleta o una moto. R.montado: { cadera: [y, z], pies: [izquierdo, derecho] en [x, y, z], manos: [x, y, z], inclina, mira }, todo en medidas del cuerpo
  const manoM = V();
  function montar(R, t) {
    const M = estado(R, t), Q = R.montado, C = R.cadera, T = R.torso; R.cuerpo.rotation.set(0, 0, 0); R.cuerpo.position.y = 0; C.rotation.set(0.16, 0, 0); C.position.set(M.base.x, Q.cadera[0], Q.cadera[1]);
    for (const [r, P, k] of [[izq, R.pI, 0], [der, R.pD, 1]]) { const [x, y, z] = Q.pies[k]; Object.assign(r, { x, y, z, th: 0.12, abre: 0.06, punta: 0 }); pierna(R, P, r, M, k ? -1 : 1); }
    T.scale.set(1, 1, 1); T.rotation.set(Q.inclina, 0, 0); [R.bI, R.bD].forEach((b, k) => b.hombro.position.copy(M.hombros[k]));
    for (const b of [R.bI, R.bD]) { manoM.set(Q.manos[0] * b.lado, Q.manos[1], Q.manos[2]).sub(C.position).applyQuaternion(q0.copy(C.quaternion).invert()).sub(T.position).applyQuaternion(q0.copy(T.quaternion).invert()); brazo(b, manoM.x, manoM.y, manoM.z, 1, [0.9, -0.6, -0.4]); if (b.mano) b.mano.rotation.set(-0.5, 0, 0); }
    R.cabeza.rotation.set(-(0.16 + Q.inclina) * 0.8, limitar(Q.mira || 0, -0.8, 0.8), 0); let ojo = 1; if (t > M.parpadeo) { const k = (t - M.parpadeo) / 0.17; ojo = k < 1 ? Math.max(0.1, Math.abs(k * 2 - 1)) : 1; if (k >= 1) M.parpadeo = t + entre(1.8, 5.5); } for (const e of R.ojos) e.scale.y = ojo;
  }
  // vel es la velocidad en el mundo. Opcionales en R: aire (altura del salto), mirar (punto del mundo que le llama la atención), estilo, firme (no cambia de pie), pose
  // R.vestir: un cuerpo hecho aparte (humano.js) que sigue a este esqueleto. Se le dice qué parte manda el esqueleto en cada cuadro
  function animar(R, t, dt, vel) {
    PIDE.todo = PIDE.pies = PIDE.gesto = 0; moverEsqueleto(R, t, dt, vel); if (!R.vestir) return;
    if (R.montado || R.pose) PIDE.todo = 1; R.vestir(t, dt, vel / Math.max(0.05, R.raiz.scale.x), PIDE);
  }
  const PIDE = { todo: 0, pies: 0, gesto: 0 };
  function moverEsqueleto(R, t, dt, vel) {
    if (R.montado) { montar(R, t); return; }
    dt = limitar(dt || 0, 0.001, 0.05); const M = estado(R, t), S = R.estilo || {}, escala = Math.max(0.05, R.raiz.scale.x), pasoCadera = S.cadera || 1;
    /* qué está haciendo: quieto, caminando, corriendo, girando o en el aire */
    const rumbo = R.raiz.rotation.y, dGiro = M.giroAntes == null ? 0 : vuelta(rumbo - M.giroAntes); M.giroAntes = rumbo; const giro = resorte(M.giro, limitar(dGiro / dt, -6, 6), 12, dt);
    const meta = limitar(vel / escala, 0, 8), antes = M.v; M.v += (meta - M.v) * (1 - Math.exp(-dt * 11)); const acel = resorte(M.acel, limitar((M.v - antes) / dt, -14, 14), 9, dt);
    const enSitio = M.v < 0.2 && Math.abs(giro) > 0.5 ? Math.min(0.6, Math.abs(giro) * 0.24) : 0, ritmo = Math.max(M.v, enSitio);   // para girar parado da pasitos
    M.m += ((ritmo > 0.14 ? 1 : 0) - M.m) * (1 - Math.exp(-dt * 9)); const m = R.andar = M.m, quieto = 1 - m, corre = suave(1.9, 3.1, M.v), sprint = suave(4.8, 6.6, M.v);
    const largo = (ritmo < 1.8 ? 1.06 * Math.pow(Math.max(ritmo, 0.2) / 1.3, 0.6) : 1.29 * Math.pow(ritmo / 1.8, 0.72)) * (S.paso || 1), dura = mezcla(0.62, 0.31 - 0.04 * sprint, corre), avance = largo * limitar(M.v / Math.max(ritmo, 0.01), 0, 1);
    const altoAire = (R.aire || 0) / escala, aire = suave(0.01, 0.16, altoAire); PIDE.todo = aire; PIDE.pies = enSitio > 0 ? 1 : 0; if (M.aire > 0.02 && altoAire <= 0.001) M.amortigua.v += 1.1; M.aire = altoAire; const cede = resorte(M.amortigua, 0, 13, dt);
    M.p = (M.p + dt * ritmo / largo * (1 - aire * 0.85)) % 1; R.fase = M.p * TAU; const f = M.p * TAU, c = Math.cos(f), medio = Math.cos(f - Math.PI * dura);   // medio: 1 cuando todo el peso va en el pie izquierdo
    M.cansancio += ((corre > 0.5 ? 1 : 0) - M.cansancio) * (1 - Math.exp(-dt * (corre > 0.5 ? 0.25 : 0.12)));

    /* el peso pasa de un pie al otro mientras espera */
    if (t > M.pesoHasta) { M.pesoMeta = -Math.sign(M.pesoMeta) * entre(0.55, 1); M.pesoHasta = t + entre(4.5, 9.5); }
    const peso = R.firme ? 0 : resorte(M.peso, M.pesoMeta, 3.1, dt), da = Math.min(0.03, Math.abs(M.peso.v) * 0.022) * (R.firme ? 0 : 1);

    /* cadera */
    const C = R.cadera; C.rotation.set(0.05 * corre * m, -c * mezcla(0.09, 0.15, corre) * m * pasoCadera + peso * 0.07 * quieto, medio * mezcla(0.045, 0.03, corre) * m * pasoCadera + peso * 0.05 * quieto); C.position.x = M.base.x + medio * mezcla(0.02, 0.008, corre) * m + peso * 0.034 * quieto; C.position.z = M.base.z - 0.012 * Math.abs(peso) * quieto;
    /* dónde va cada pie */
    for (const [r, lado, q] of [[izq, 1, M.p], [der, -1, (M.p + 0.5) % 1]]) {
      pisada(q, dura, avance, corre, sprint, r); const libre = Math.max(0, -peso * lado);   // el pie que descansa va adelante y afuera
      r.z = mezcla(0.012 + libre * 0.07 - (1 - libre) * 0.012, r.z, m); r.y = mezcla(SUELO + ALTO_TOBILLO + (peso * lado * M.peso.v < 0 || libre > 0 ? da : 0), r.y, m); r.th *= m; r.punta *= m; r.x = lado * mezcla(0.092 + libre * 0.022, mezcla(S.linea || 0.055, 0.04, corre), m); r.abre = mezcla(0.17 + libre * 0.14, 0.07, m);
      if (aire > 0) { const delante = lado * c > 0; r.z = mezcla(r.z, delante ? 0.2 : -0.2, aire); r.y = mezcla(r.y, delante ? 0.27 : 0.2, aire); r.th = mezcla(r.th, delante ? 0.25 : 0.95, aire); r.punta = mezcla(r.punta, 0, aire); }
    }
    /* altura: lo que dejen las piernas, sin estirarlas del todo */
    const LM = M.a + M.b - 0.003; let alto = M.base.y + 0.001 - 0.003 * m - corre * m * (0.02 + 0.034 * Math.cos(2 * (f - Math.PI * dura)));
    let suma = Math.exp(-(alto - 0.8) / 0.009); for (const [r, P] of [[izq, R.pI], [der, R.pD]]) { o.copy(P.muslo.position).applyQuaternion(C.quaternion); const dx = r.x - C.position.x - o.x, dz = r.z - C.position.z - o.z, tope = r.y + Math.sqrt(Math.max(0.04, LM * LM - dx * dx - dz * dz)) - o.y; suma += Math.exp(-(tope - 0.8) / 0.009); }
    C.position.y = 0.8 - 0.009 * Math.log(suma) + 0.009 * Math.log(1.0) - limitar(cede, -0.02, 0.17); R.cuerpo.position.y = 0;
    pierna(R, R.pI, izq, M, 1); pierna(R, R.pD, der, M, -1);
    // el cuerpo se inclina al arrancar, al frenar y en las curvas
    R.cuerpo.rotation.set(limitar(acel * 0.013, -0.09, 0.12) + 0.05 * corre * m, 0, limitar(-giro * M.v * 0.016, -0.17, 0.17));

    /* tronco y respiración */
    const agita = M.cansancio * quieto; M.respira += dt * mezcla(1.65, 5.2, M.cansancio); const aliento = Math.sin(M.respira);
    const T = R.torso; T.rotation.set(0.02 * m + (0.09 + 0.07 * sprint) * corre * m + (S.encorva || 0) + aliento * (0.007 + 0.02 * agita) + 0.012 * Math.cos(2 * f - 0.6) * m - cede * -1.2, c * mezcla(0.19, 0.34, corre) * m, -C.rotation.z * 1.25 - medio * 0.02 * m); T.scale.set(1, 1 + aliento * 0.005 * quieto, 1 + aliento * (0.01 + 0.012 * agita) * quieto);
    [R.bI, R.bD].forEach((b, k) => { b.hombro.position.copy(M.hombros[k]); b.hombro.position.y += aliento * (0.0035 + 0.008 * agita) + (corre * m * 0.008); });

    /* cabeza: mira a quien le habla, curiosea y se mantiene firme al caminar */
    if (t > M.miraHasta) { const y = R.mirar ? 0.3 : 1; M.miraX = entre(-0.75, 0.75) * y * (Math.random() < 0.3 ? 0.2 : 1); M.miraY = entre(-0.1, 0.16) * y; M.atento = Math.random() < 0.78; M.miraHasta = t + entre(1.3, 4.2); }
    let mx = M.miraX, my = M.miraY; if (R.mirar && M.atento && m < 0.6) { mundoV.copy(R.mirar).sub(R.raiz.position); const a = vuelta(Math.atan2(mundoV.x, mundoV.z) - rumbo), lejos = Math.hypot(mundoV.x, mundoV.z); if (Math.abs(a) < 1.35 && lejos > 0.4) { mx = a + M.miraX * 0.12; my = limitar(-Math.atan2(mundoV.y - 1.5 * escala, lejos), -0.45, 0.35) + M.miraY * 0.3; } }
    mx = mezcla(mx, M.miraX * 0.35 + limitar(giro * 0.16, -0.5, 0.5), m); const ry = resorte(M.rumboX, mx, 8.5, dt), rx = resorte(M.rumboY, my * mezcla(1, 0.4, m), 8.5, dt);
    T.rotation.y += ry * 0.22 * quieto; R.cabeza.rotation.set(limitar(rx - 0.03 - (T.rotation.x + C.rotation.x) * 0.75 - R.cuerpo.rotation.x * 0.7 + 0.014 * Math.cos(2 * f + 0.9) * m, -0.6, 0.6), limitar(ry * 0.8 - c * mezcla(0.08, 0.16, corre) * m, -1.05, 1.05), limitar(-(T.rotation.z + C.rotation.z) * 0.8 - R.cuerpo.rotation.z * 0.6 - ry * 0.08 + Math.sin(t * 0.37 + R.desfase) * 0.035 * quieto, -0.4, 0.4));

    /* brazos: al contrario de las piernas; el codo y la muñeca llegan un poco tarde */
    const amplio = mezcla(0.36 * limitar(ritmo / 1.3, 0.45, 1.3), 0.74 + 0.2 * sprint, corre) * (S.brazos || 1) * m;
    for (const b of [R.bI, R.bD]) { const s = b.lado, va = Math.cos(f - 0.18) * s, tarde = Math.cos(f - 0.62) * s, frente = (1 - tarde) / 2;
      b.hombro.rotation.set(va * amplio + mezcla(-0.03, 0.2, corre) * m + (0.03 + Math.sin(t * 0.7 + R.desfase + s) * 0.018) * quieto - cede * 0.8, 0, s * (0.13 + 0.05 * corre * m - 0.13 * corre * m * (1 - va) / 2 + aire * 0.75 + peso * s * 0.02 * quieto)); b.codo.rotation.set(-(0.2 + 0.05 * quieto + mezcla(0.05 + 0.3 * frente, 1.12 + 0.42 * frente, corre) * m + aire * 0.5), 0, 0); if (b.mano) b.mano.rotation.set((0.12 * Math.sin(f - 0.9) * s * (1 - corre) - 0.05) * m - 0.06 * quieto, 0, -s * 0.05); }
    if (S.baston) { R.bD.hombro.rotation.set(-0.24 - 0.2 * c * m, 0, -0.12); R.bD.codo.rotation.set(-0.18, 0, 0); }   // el bastón acompaña al pie izquierdo

    /* párpados */
    let ojo = 1; if (t > M.parpadeo) { const k = (t - M.parpadeo) / 0.17; ojo = k < 1 ? Math.max(0.1, Math.abs(k * 2 - 1)) : 1; if (k >= 1) M.parpadeo = t + (Math.random() < 0.18 ? 0.12 : entre(1.8, 5.5)); } for (const e of R.ojos) e.scale.y = ojo;

    if (R.pose) { for (const b of [R.bI, R.bD]) if (b.mano) b.mano.rotation.set(0, 0, 0); R.pose(R, t); return; }
    /* saludo y gestos de espera */
    const sal = limitar(Math.min((R.saludoHasta - t) / 0.4, (t - (R.saludoHasta - 2.3)) / 0.4), 0, 1), ws = sal * sal * (3 - 2 * sal) * quieto;
    if (ws > 0) { M.gesto = null; M.gestoDesde = t + entre(2.5, 5); const a = Math.sin(t * 9.5), b = S.baston ? R.bI : R.bD; brazo(b, b.lado * (0.31 + a * 0.045), 0.71, 0.15, ws, [0.9, -0.5, -0.05]); mano(b, 0, 0, a * 0.35, ws); R.cabeza.rotation.z -= 0.1 * ws; T.rotation.z += 0.05 * ws; }
    else if (S.baston) return;
    else if (!M.gesto && quieto > 0.95 && t > M.gestoDesde) { const L = GESTOS[R.guia] || (S.sombrero ? GESTOS.sombrero : GESTOS.gente), n = L[Math.floor(Math.random() * L.length)]; M.gesto = { n, ini: t, fuera: 1 }; }
    if (M.gesto) { const G = M.gesto, s = t - G.ini, D = DURACION[G.n]; if (quieto < 0.95 || aire > 0) G.fuera = Math.max(0, G.fuera - dt * 5); const w = suave(0, 0.6, s) * (1 - suave(D - 0.65, D, s)) * G.fuera; HACER[G.n](R, w, s); PIDE.gesto = w; if (s > D || G.fuera <= 0) { M.gesto = null; M.gestoDesde = t + entre(3, 8); } }
  }
  return { animar, GESTOS };
}
