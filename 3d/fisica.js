// Por dónde se puede caminar y qué estorba. Cada cosa tiene su altura: un escalón se sube, una pared no, y nunca se entra por debajo de una plataforma.
export const ESCALON = 0.36;      // lo más alto que se sube sin saltar
const CUERPO = 0.3, ESTATURA = 1.5, VUELTAS = 4;
const HOLGURA_CAMARA = 0.22, PASO_CAMARA = 0.12, POSTE_FINO = 0.16;   // un poste más delgado que esto no acerca la cámara

export function crearFisica({ terreno, permitido = () => true, limites }) {
  const superficies = [], solidos = [], siempre = [-Infinity, Infinity];
  // dentro(x, z): si el punto cae ahí; alto: número o función (x, z)
  // bajo: por debajo de esa altura está hueca, como la losa de un segundo piso: se pasa caminando si cabe el cuerpo
  const superficie = (dentro, alto, { bajo = null } = {}) => superficies.push({ dentro, bajo, alto: typeof alto === "function" ? alto : () => alto });
  const cabeDebajo = (s, h) => s.bajo !== null && (h === Infinity || h + ESTATURA <= s.bajo);
  const circulo = (x, z, r, [y0, y1] = siempre, o = {}) => { const s = { x, z, r, y0, y1, ...o }; solidos.push(s); return s; };
  // giro: el mismo rotation.y de la pieza; ancho va en su eje x y fondo en su eje z
  const caja = (x, z, ancho, fondo, giro = 0, [y0, y1] = siempre, o = {}) => { const s = { x, z, ancho, fondo, cos: Math.cos(giro), sen: Math.sin(giro), y0, y1, ...o }; solidos.push(s); return s; };

  // salvo las que dicen dónde empieza su hueco, toda superficie es maciza hasta el suelo: por alta que sea, no se entra por debajo
  // la superficie que sostiene unos pies que están a la altura h, y si hay un borde que no se alcanza a subir
  function piso(x, z, h = Infinity) {
    const T = terreno(x, z); let y = T, bloquea = T > h + ESCALON;
    for (const s of superficies) if (!cabeDebajo(s, h) && s.dentro(x, z)) { const q = s.alto(x, z); if (q > h + ESCALON) bloquea = true; else if (q > y) y = q; }
    return { y, bloquea };
  }
  function empujar(x, z, h) {
    let toca = false;
    for (const s of solidos) {
      if (h >= s.y1 - 0.02 || h + ESTATURA <= s.y0) continue;
      const dx = x - s.x, dz = z - s.z;
      if (s.r !== undefined) { const m = s.r + CUERPO, d = Math.hypot(dx, dz); if (d < m - 1e-4) { toca = true; if (d < 1e-5) x += m; else { x = s.x + dx / d * m; z = s.z + dz / d * m; } } continue; }
      let a = dx * s.cos - dz * s.sen, b = dx * s.sen + dz * s.cos; const A = s.ancho / 2, B = s.fondo / 2;
      const ca = Math.max(-A, Math.min(A, a)), cb = Math.max(-B, Math.min(B, b)), ea = a - ca, eb = b - cb, d = Math.hypot(ea, eb);
      if (d >= CUERPO - 1e-4) continue; toca = true;
      if (d > 1e-5) { a = ca + ea / d * CUERPO; b = cb + eb / d * CUERPO; }                                   // por fuera: se resbala, también en las esquinas
      else if (A - Math.abs(a) < B - Math.abs(b)) a = Math.sign(a || 1) * (A + CUERPO); else b = Math.sign(b || 1) * (B + CUERPO);   // quedó adentro: sale por el lado más cercano
      x = s.x + a * s.cos + b * s.sen; z = s.z - a * s.sen + b * s.cos;
    }
    return [x, z, toca];
  }
  // el cuerpo tampoco se mete en el costado de una plataforma: se mira alrededor, no solo bajo los pies
  const RUEDO = Array.from({ length: 8 }, (_, k) => [Math.cos(k * Math.PI / 4) * CUERPO * 0.93, Math.sin(k * Math.PI / 4) * CUERPO * 0.93]);
  const pegado = (x, z, h) => RUEDO.some(([a, b]) => superficies.some(s => !cabeDebajo(s, h) && s.dentro(x + a, z + b) && s.alto(x + a, z + b) > h + ESCALON));
  const libre = (x, z, h) => !piso(x, z, h).bloquea && permitido(x, z) && !empujar(x, z, h)[2];
  // de (x0, z0) a (x, z) con los pies a la altura h. Si no se puede, se resbala por un eje; si tampoco, no se mueve
  function mover(x0, z0, x, z, h) {
    const yaPegado = pegado(x0, z0, h);   // quien acaba de caer junto a una plataforma se puede despegar
    const intento = (u, v) => { let t = true; for (let k = 0; k < VUELTAS && t; k++) [u, v, t] = empujar(u, v, h); u = Math.max(limites.xMin, Math.min(limites.xMax, u)); v = Math.max(limites.zMin, Math.min(limites.zMax, v)); return libre(u, v, h) && (yaPegado || !pegado(u, v, h)) ? [u, v] : null; };
    return intento(x, z) || intento(x, z0) || intento(x0, z) || [x0, z0];
  }
  // cuánto puede alejarse la cámara desde los ojos sin meterse en una pared ni en el suelo
  function alcance(o, d, largo) {
    for (let t = 0.3; t <= largo; t += PASO_CAMARA) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (y < terreno(x, z) + HOLGURA_CAMARA) return Math.max(0.3, t - PASO_CAMARA);
      for (const s of superficies) if (s.bajo !== null && y > s.bajo - HOLGURA_CAMARA && s.dentro(x, z) && y < s.alto(x, z) + HOLGURA_CAMARA) return Math.max(0.3, t - PASO_CAMARA);
      for (const s of solidos) {
        if (y > s.y1 + HOLGURA_CAMARA || y < s.y0 - HOLGURA_CAMARA) continue; const dx = x - s.x, dz = z - s.z;
        if (s.r !== undefined) { if (s.r >= POSTE_FINO && Math.hypot(dx, dz) < s.r + HOLGURA_CAMARA) return Math.max(0.3, t - PASO_CAMARA); continue; }
        if (s.pasaVista) continue;
        if (Math.abs(dx * s.cos - dz * s.sen) < s.ancho / 2 + HOLGURA_CAMARA && Math.abs(dx * s.sen + dz * s.cos) < s.fondo / 2 + HOLGURA_CAMARA) return Math.max(0.3, t - PASO_CAMARA);
      }
    }
    return largo;
  }
  return { superficie, circulo, caja, piso, mover, alcance, libre, solidos };
}
