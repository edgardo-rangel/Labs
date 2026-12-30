// Fluidez: junta las piezas quietas que comparten material para que el teléfono haga menos dibujos por cuadro,
// y ajusta la nitidez de la imagen según lo que el equipo aguante de verdad.
// Lo usan el mapa (index.html) y las estaciones (livima3d.js).

export const CAPA_OCULTA = 5;   // aquí quedan las piezas originales: no se dibujan, pero el dedo y los choques las siguen encontrando

const ATRIBUTOS = ["position", "normal", "uv", "color"];
const TAM = { position: 3, normal: 3, uv: 2, color: 3 };

// raices: grupos ya armados. mover(t, dt): corre las animaciones, para saber qué se mueve y qué está quieto.
// sueltos: grupos que se esconden o se mueven solo a veces; lo de adentro se junta aparte.
export function compactar(THREE, raices, { mover = null, sueltos = [] } = {}) {
  const anclas = new Set(sueltos), antes = new Map(), versiones = new Map(), juntas = [];
  const recorrer = (o, f) => { if (!f(o)) return; for (const h of o.children) recorrer(h, f); };
  const esPersona = o => o.isBone || o.children.some(h => h.isSkinnedMesh);
  const pasear = f => raices.forEach(r => recorrer(r, o => { if (o.isBone || o.isSkinnedMesh || (o !== r && esPersona(o))) return false; f(o); return true; }));

  if (mover) {
    pasear(o => { o.updateMatrix(); antes.set(o, o.matrix.clone()); if (o.isMesh) versiones.set(o, o.geometry.attributes.position ? o.geometry.attributes.position.version : 0); });
    for (let k = 0; k < 6; k++) {
      mover(0.37 + k * 0.83, 0.05);
      pasear(o => {
        o.updateMatrix(); const a = antes.get(o); if (!a) return;
        for (let i = 0; i < 16; i++) if (Math.abs(a.elements[i] - o.matrix.elements[i]) > 1e-5) { anclas.add(o); break; }
      });
    }
  }
  raices.forEach(r => anclas.add(r));

  for (const raiz of raices) {
    raiz.updateMatrixWorld(true);
    const montones = new Map();
    const visitar = (o, ancla) => {
      if (o.isBone || o.isSkinnedMesh || (o !== raiz && esPersona(o))) return;
      if (!o.visible && !anclas.has(o)) return;   // lo escondido se queda como está
      if (anclas.has(o)) ancla = o;
      const g = o.geometry, m = o.material;
      if (o.isMesh && !o.isInstancedMesh && !Array.isArray(m) && g.attributes.position && !g.attributes.position.isInterleavedBufferAttribute
          && !m.transparent && !m.isShaderMaterial && !g.morphAttributes.position && g.drawRange.count === Infinity
          && (!versiones.has(o) || versiones.get(o) === g.attributes.position.version)
          && ancla !== o && o.layers.mask === 1) {
        const trae = ATRIBUTOS.filter(a => g.attributes[a]).join();
        const llave = ancla.uuid + m.uuid + (o.castShadow ? 1 : 0) + (o.receiveShadow ? 1 : 0) + o.renderOrder + trae;
        if (!montones.has(llave)) montones.set(llave, { ancla, m, trae: trae.split(","), piezas: [] });
        montones.get(llave).piezas.push(o);
      }
      for (const h of [...o.children]) visitar(h, ancla);
    };
    visitar(raiz, raiz);

    for (const { ancla, m, trae, piezas } of montones.values()) {
      if (piezas.length < 2) continue;
      let nV = 0, nI = 0;
      piezas.forEach(o => { nV += o.geometry.attributes.position.count; nI += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; });
      const datos = Object.fromEntries(trae.map(a => [a, new Float32Array(nV * TAM[a])]));
      const indice = nV > 65535 ? new Uint32Array(nI) : new Uint16Array(nI);
      const inversa = ancla.matrixWorld.clone().invert(), M = new THREE.Matrix4(), N = new THREE.Matrix3(), v = new THREE.Vector3();
      let dV = 0, dI = 0;
      for (const o of piezas) {
        const g = o.geometry, n = g.attributes.position.count;
        M.multiplyMatrices(inversa, o.matrixWorld); N.getNormalMatrix(M);
        for (const a of trae) {
          const at = g.attributes[a], s = datos[a], t = TAM[a];
          for (let i = 0; i < n; i++) {
            if (t === 2) { s[(dV + i) * 2] = at.getX(i); s[(dV + i) * 2 + 1] = at.getY(i); continue; }
            v.fromBufferAttribute(at, i);
            if (a === "position") v.applyMatrix4(M); else if (a === "normal") v.applyMatrix3(N).normalize();
            v.toArray(s, (dV + i) * 3);
          }
        }
        const ind = g.index, c = ind ? ind.count : n, espejo = M.determinant() < 0;   // una pieza reflejada lleva los triángulos al revés
        for (let i = 0; i < c; i += 3) {
          const p = ind ? ind.getX(i) : i, q = ind ? ind.getX(i + 1) : i + 1, r = ind ? ind.getX(i + 2) : i + 2;
          indice[dI++] = dV + p; indice[dI++] = dV + (espejo ? r : q); indice[dI++] = dV + (espejo ? q : r);
        }
        dV += n;
      }
      const geo = new THREE.BufferGeometry();
      trae.forEach(a => geo.setAttribute(a, new THREE.BufferAttribute(datos[a], TAM[a])));
      geo.setIndex(new THREE.BufferAttribute(indice, 1));
      const junta = new THREE.Mesh(geo, m);
      junta.castShadow = piezas[0].castShadow; junta.receiveShadow = piezas[0].receiveShadow; junta.renderOrder = piezas[0].renderOrder;
      junta.userData.libre = junta.userData.junta = true;   // los choques se miden con las piezas originales
      junta.raycast = () => {};
      ancla.add(junta); juntas.push(junta);
      piezas.forEach(o => { o.layers.set(CAPA_OCULTA); o.geometry.dispose(); });
    }
  }
  return juntas;
}

// Nitidez a la medida: arranca en un punto medio y cada dos segundos mira cuántos cuadros por segundo logra el equipo.
// Si no le alcanza, baja la resolución; si le sobra, la sube. Después de bajar ya no vuelve a subir, para que no parpadee.
const CUADROS_BAJOS = 26, CUADROS_SOBRADOS = 50, VENTANA_S = 2, PASO = 0.25;
export function crearNitidez({ aplicar, minima = 0.7, inicial = 1, maxima = 1.5, fija = false }) {
  let valor = Math.min(inicial, maxima), cuadros = 0, tiempo = 0, espera = 3, bajo = false;
  aplicar(valor);
  return {
    get valor() { return valor; },
    cuadro(segundos) {
      if (fija || !(segundos > 0) || segundos > 0.5) return;   // una pausa larga es cambio de pestaña, no lentitud
      if (espera > 0) { espera -= segundos; return; }          // los primeros segundos se van en cargar y compilar
      cuadros++; tiempo += segundos; if (tiempo < VENTANA_S) return;
      const fps = cuadros / tiempo; cuadros = tiempo = 0;
      let nuevo = valor;
      if (fps < CUADROS_BAJOS) { nuevo = Math.max(minima, valor - PASO); bajo = true; }
      else if (fps > CUADROS_SOBRADOS && !bajo) nuevo = Math.min(maxima, valor + PASO);
      if (nuevo !== valor) { valor = nuevo; espera = 1; aplicar(valor); }
    }
  };
}
