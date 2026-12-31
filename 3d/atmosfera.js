// La luz de cada escena: su hora del día, el brillo solo de lo que emite luz, los rayos con neblina y el color final.
//   1. La escena se dibuja en una imagen de rango amplio. Cada material anota en el canal alfa cuánta luz propia emite,
//      así que el brillo sale solo de faroles, focos y portales: una pared blanca al sol no se enciende.
//   2. Los rayos se calculan a un cuarto del tamaño, caminando desde la cámara y preguntándole al mapa de sombras si hay sol.
//   3. Al final se suma todo, se da el tono de la hora y se pasa a la pantalla.
import * as THREE from "three";

/* ---------- las horas ----------
   sol: hacia dónde queda (x, y, z). El río está hacia -z, al occidente de la ronda: por ahí se pone.
   grado.sombra y grado.luz: el color que toman las zonas oscuras y las claras; 1 es neutro */
export const HORAS = {
  amanecer: { arriba: "#5B86C4", abajo: "#FFD9B0", sol: "#FFD2A0", fuerzaSol: 2.4, cieloLuz: "#C9DBF5", sueloLuz: "#7F7A4A", fuerzaCielo: 0.75, dirSol: [-0.62, 0.34, 0.7], exposicion: 1.05, brilloCielo: 0.9, niebla: [90, 520],
    rayos: { densidad: 0.016, alto: 2.6, color: "#FFE0BC", tope: 0.2 }, grado: { sombra: [0.96, 1.0, 1.08], luz: [1.04, 1.01, 0.96], contraste: 1.05, saturacion: 1.05, vineta: 0.12 } },
  manana: { arriba: "#2C7AD6", abajo: "#C4E0EE", sol: "#FFF0D2", fuerzaSol: 2.9, cieloLuz: "#DFF1FF", sueloLuz: "#6B7A3A", fuerzaCielo: 0.55, dirSol: [0.72, 0.62, 0.42], exposicion: 1.03, brilloCielo: 1, niebla: [170, 600],
    rayos: { densidad: 0.006, alto: 3, color: "#FFF4DD", tope: 0.1 }, grado: { sombra: [0.98, 1.0, 1.04], luz: [1.02, 1.01, 0.98], contraste: 1.05, saturacion: 1.06, vineta: 0.08 } },
  mediodia: { arriba: "#1F6FD0", abajo: "#CFE6F0", sol: "#FFFBF0", fuerzaSol: 3.2, cieloLuz: "#E6F3FF", sueloLuz: "#7B8748", fuerzaCielo: 0.6, dirSol: [0.3, 0.92, 0.25], exposicion: 0.98, brilloCielo: 1, niebla: [200, 640],
    rayos: { densidad: 0.003, alto: 3, color: "#FFFFFF", tope: 0.06 }, grado: { sombra: [0.98, 1.0, 1.03], luz: [1.01, 1.01, 1.0], contraste: 1.08, saturacion: 1.08, vineta: 0.08 } },
  atardecer: { arriba: "#3A6BB0", abajo: "#F8BC80", sol: "#FFB878", fuerzaSol: 3.5, cieloLuz: "#C3D2EA", sueloLuz: "#8F7A4E", fuerzaCielo: 0.8, dirSol: [0.62, 0.4, -0.62], exposicion: 1.04, brilloCielo: 0.86, niebla: [130, 600],
    rayos: { densidad: 0.0085, alto: 4.2, color: "#FFC890", tope: 0.2 }, grado: { sombra: [0.96, 1.0, 1.04], luz: [1.04, 1.01, 0.95], contraste: 1.12, saturacion: 1.08, vineta: 0.14 } },
  anochecer: { arriba: "#28407E", abajo: "#EFA27E", sol: "#FFA684", fuerzaSol: 1.9, cieloLuz: "#A9B9EC", sueloLuz: "#7A6A70", fuerzaCielo: 0.95, dirSol: [0.58, 0.3, -0.66], exposicion: 1.2, brilloCielo: 0.72, niebla: [110, 560],
    rayos: { densidad: 0.007, alto: 3.4, color: "#FFB79A", tope: 0.14 }, grado: { sombra: [0.95, 0.99, 1.1], luz: [1.04, 1.0, 0.97], contraste: 1.06, saturacion: 1.08, vineta: 0.16 } },
  noche: { arriba: "#0B2148", abajo: "#2A4372", sol: "#A9BCFF", fuerzaSol: 1.0, cieloLuz: "#8FA6DA", sueloLuz: "#3A4560", fuerzaCielo: 0.4, dirSol: [0.4, 0.75, 0.4], exposicion: 1.3, brilloCielo: 0.4, niebla: [150, 560],
    rayos: { densidad: 0.004, alto: 5, color: "#9FB4F0", tope: 0.08 }, grado: { sombra: [0.94, 0.99, 1.1], luz: [1.02, 1.0, 0.98], contraste: 1.05, saturacion: 1.05, vineta: 0.18 } }
};

// la mezcla de dos horas, para un mapa donde el sol se mueve
export function entreHoras(a, b, f) {
  const n = (x, y) => x + (y - x) * f, l = (x, y) => x.map((v, i) => n(v, y[i])), A = HORAS[a], B = HORAS[b], col = (x, y) => "#" + new THREE.Color(x).lerp(new THREE.Color(y), f).getHexString();
  return { dirSol: l(A.dirSol, B.dirSol), rayos: { densidad: n(A.rayos.densidad, B.rayos.densidad), alto: n(A.rayos.alto, B.rayos.alto), color: col(A.rayos.color, B.rayos.color), tope: n(A.rayos.tope, B.rayos.tope) },
    grado: { sombra: l(A.grado.sombra, B.grado.sombra), luz: l(A.grado.luz, B.grado.luz), contraste: n(A.grado.contraste, B.grado.contraste), saturacion: n(A.grado.saturacion, B.grado.saturacion), vineta: n(A.grado.vineta, B.grado.vineta) } };
}

const VERT = "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }";
const LUM = "float lum(vec3 c){ return dot(c,vec3(0.2126,0.7152,0.0722)); }";
const EMISION_MINIMA = 0.45;   // los letreros llevan un poco de luz propia para leerse a la sombra: esos no brillan

// cada material anota en alfa su luz propia. Lo aditivo (portales, chispas) la suma solo, por la forma en que se mezcla
let anotado = false;
function anotarEmision() {
  if (anotado) return; anotado = true;
  for (const n of ["standard", "physical"]) {
    const s = THREE.ShaderLib[n];
    s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", `#include <opaque_fragment>\n gl_FragColor.a += clamp(dot(totalEmissiveRadiance, vec3(0.3,0.5,0.2)) - ${EMISION_MINIMA}, 0.0, 1.5);`);
  }
}

const FRAG_EXTRAER = `uniform sampler2D foto; uniform vec2 px; varying vec2 vUv;
vec4 toma(vec2 o){ vec4 c=texture2D(foto,vUv+o*px); float e=clamp(c.a-1.0,0.0,1.5); vec3 r=clamp(c.rgb,0.0,6.0); return vec4(r*e,1.0); }
void main(){ gl_FragColor=(toma(vec2(-1.0,-1.0))+toma(vec2(1.0,-1.0))+toma(vec2(-1.0,1.0))+toma(vec2(1.0,1.0)))*0.25; }`;
const FRAG_BAJAR = `uniform sampler2D foto; uniform vec2 px; varying vec2 vUv;
void main(){ vec4 c=texture2D(foto,vUv)*4.0; c+=texture2D(foto,vUv+px*vec2(-1.0,-1.0))+texture2D(foto,vUv+px*vec2(1.0,-1.0))+texture2D(foto,vUv+px*vec2(-1.0,1.0))+texture2D(foto,vUv+px*vec2(1.0,1.0)); gl_FragColor=c/8.0; }`;
const FRAG_SUBIR = `uniform sampler2D foto; uniform vec2 px; uniform float peso; varying vec2 vUv;
void main(){ vec4 c=vec4(0.0); for(int i=0;i<8;i++){ float a=float(i)*0.7853982; c+=texture2D(foto,vUv+vec2(cos(a),sin(a))*px*1.6); } gl_FragColor=vec4(c.rgb/8.0*peso,1.0); }`;

// 'pasos' muestras a lo largo de la mirada; un punto a la sombra no devuelve luz, y de ahí salen los rayos entre los árboles
const FRAG_RAYOS = pasos => `#include <packing>
uniform sampler2D fondo, sombras; uniform mat4 aMundo, aSombra; uniform vec3 ojo, dirSol; uniform float densidad, alto, piso, largo; varying vec2 vUv;
float ruido(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(0.06711056,0.00583715)))); }
float sol(vec3 p){ vec4 s=aSombra*vec4(p,1.0); s.xyz/=s.w; if(s.x<0.0||s.x>1.0||s.y<0.0||s.y>1.0||s.z>1.0) return 1.0; return step(s.z-0.004, unpackRGBAToDepth(texture2D(sombras,s.xy))); }
void main(){
  float d=texture2D(fondo,vUv).x; vec4 q=aMundo*vec4(vUv*2.0-1.0,d*2.0-1.0,1.0); vec3 fin=q.xyz/q.w, v=fin-ojo; float L=min(length(v),largo); v=normalize(v);
  float paso=L/float(${pasos}), t=paso*ruido(gl_FragCoord.xy), suma=0.0, tapa=1.0;
  for(int i=0;i<${pasos};i++){ vec3 p=ojo+v*t; float n=densidad*exp(-max(p.y-piso,0.0)/alto)*paso; suma+=sol(p)*n*tapa; tapa*=1.0-n; t+=paso; }
  float m=dot(v,dirSol), g=0.7, fase=(1.0-g*g)/pow(1.0+g*g-2.0*g*m,1.5);   // mirando hacia el sol los rayos se ven más
  gl_FragColor=vec4(vec3(suma*(0.3+0.6*fase)),1.0);
}`;
const FRAG_SUAVE = `uniform sampler2D foto; uniform vec2 px; varying vec2 vUv; void main(){ float s=0.0; for(int x=-2;x<=2;x++) for(int y=-2;y<=2;y++) s+=texture2D(foto,vUv+vec2(float(x),float(y))*px).r; gl_FragColor=vec4(vec3(s/25.0),1.0); }`;
const FRAG_FINAL = `uniform sampler2D foto, brillo, rayos; uniform vec3 colRayos, gSombra, gLuz; uniform float fBrillo, tope, contraste, saturacion, vineta; varying vec2 vUv; ${LUM}
void main(){
  vec3 c=texture2D(foto,vUv).rgb; if(!(c.r>=0.0&&c.g>=0.0&&c.b>=0.0)) c=vec3(0.0); c=min(c,vec3(12.0));
  float r=min(texture2D(rayos,vUv).r,tope);
  c+=colRayos*r*(1.0-smoothstep(0.55,1.3,lum(c)));   // donde ya hay mucha luz no se suma más: la imagen no se lava
  c+=texture2D(brillo,vUv).rgb*fBrillo;
  float l=lum(c); c=mix(vec3(l),c,saturacion);
  c=max(c,vec3(0.0)); c=0.18*pow(c/0.18,vec3(contraste));
  c*=mix(gSombra,gLuz,smoothstep(0.02,0.7,l));
  vec2 b=vUv-0.5; c*=1.0-vineta*smoothstep(0.25,0.75,length(b)*1.15);
  gl_FragColor=vec4(c,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// mirada: { renderer, escena, camara, sol, hora }
export function crearImagen({ renderer, escena, camara, sol, hora, largo = 46 }) {   // largo: hasta dónde se calculan los rayos, en metros
  anotarEmision();
  const plano = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), lente = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), telon = new THREE.Scene(); plano.frustumCulled = false; telon.add(plano);
  const paso = (fragmentShader, uniforms, o = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...o });
  const foto = () => ({ foto: { value: null }, px: { value: new THREE.Vector2() } });
  const extraer = paso(FRAG_EXTRAER, foto()), bajar = paso(FRAG_BAJAR, foto()), subir = paso(FRAG_SUBIR, { ...foto(), peso: { value: 0.8 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
  const suave = paso(FRAG_SUAVE, foto()), g = hora.grado, R = { ...hora.rayos }; let densidadHora = R.densidad;
  const uRayos = { fondo: { value: null }, sombras: { value: null }, aMundo: { value: new THREE.Matrix4() }, aSombra: { value: sol.shadow.matrix }, ojo: { value: camara.position }, dirSol: { value: sol.position.clone().normalize() }, densidad: { value: R.densidad }, alto: { value: R.alto }, piso: { value: -0.8 }, largo: { value: largo } };
  const rayos = { alta: paso(FRAG_RAYOS(22), uRayos), media: paso(FRAG_RAYOS(11), uRayos) };
  const final = paso(FRAG_FINAL, { foto: { value: null }, brillo: { value: null }, rayos: { value: null }, colRayos: { value: new THREE.Color(R.color) }, gSombra: { value: new THREE.Vector3(...g.sombra) }, gLuz: { value: new THREE.Vector3(...g.luz) },
    fBrillo: { value: 0.85 }, tope: { value: R.tope }, contraste: { value: g.contraste }, saturacion: { value: g.saturacion }, vineta: { value: g.vineta } });
  let nivel = "", W = 0, H = 0, principal = null, niveles = [], niebla = null, niebla2 = null;
  const soltar = () => { [principal, niebla, niebla2, ...niveles].forEach(t => { if (!t) return; if (t.depthTexture) t.depthTexture.dispose(); t.dispose(); }); principal = null; niveles = []; };
  function montar(ancho, alto, n) {
    if (principal && ancho === W && alto === H && n === nivel) return;
    soltar(); W = ancho; H = alto; nivel = n; const T = (w, h) => new THREE.WebGLRenderTarget(Math.max(2, w | 0), Math.max(2, h | 0), { type: THREE.HalfFloatType, depthBuffer: false });
    principal = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: n === "alta" ? 4 : 2 }); principal.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
    for (let k = 0, d = 2; k < (n === "alta" ? 5 : 4); k++, d *= 2) niveles.push(T(W / d, H / d));
    const q = n === "alta" ? 3 : 4; niebla = T(W / q, H / q); niebla2 = T(W / q, H / q);
  }
  function correr(mat, destino, origen, limpia = true) {
    if (origen) { mat.uniforms.foto.value = origen.texture; mat.uniforms.px.value.set(1 / origen.width, 1 / origen.height); }
    plano.material = mat; renderer.setRenderTarget(destino); renderer.autoClear = limpia; renderer.render(telon, lente); renderer.autoClear = true;
  }
  const medida = new THREE.Vector2();
  return {
    // cambia la hora en vivo; cerca: 1 a la altura de una persona, menos cuando se mira desde lejos
    ponerHora(h, dir) {
      const u = final.uniforms; uRayos.densidad.value = h.rayos.densidad; uRayos.alto.value = h.rayos.alto; uRayos.dirSol.value.copy(dir); R.tope = h.rayos.tope; u.colRayos.value.set(h.rayos.color);
      u.gSombra.value.set(...h.grado.sombra); u.gLuz.value.set(...h.grado.luz); u.contraste.value = h.grado.contraste; u.saturacion.value = h.grado.saturacion; u.vineta.value = h.grado.vineta; densidadHora = h.rayos.densidad;
    },
    acercar(cerca) { uRayos.densidad.value = densidadHora * cerca; },
    dibujar(n) {
      renderer.getDrawingBufferSize(medida); montar(medida.x, medida.y, n);
      const cuenta = renderer.info; cuenta.autoReset = false; cuenta.reset();
      renderer.setRenderTarget(principal); renderer.render(escena, camara);
      correr(extraer, niveles[0], principal);
      for (let k = 1; k < niveles.length; k++) correr(bajar, niveles[k], niveles[k - 1]);
      for (let k = niveles.length - 1; k > 0; k--) correr(subir, niveles[k - 1], niveles[k], false);
      const hayRayos = !!(sol.shadow.map && sol.castShadow);
      if (hayRayos) {
        uRayos.fondo.value = principal.depthTexture; uRayos.sombras.value = sol.shadow.map.texture; uRayos.aMundo.value.multiplyMatrices(camara.matrixWorld, camara.projectionMatrixInverse);
        correr(rayos[n], niebla); correr(suave, niebla2, niebla);
      }
      const u = final.uniforms; u.foto.value = principal.texture; u.brillo.value = niveles[0].texture; u.rayos.value = niebla2.texture; u.tope.value = hayRayos ? R.tope : 0;
      correr(final, null); renderer.setRenderTarget(null); cuenta.autoReset = true;
    },
    soltar
  };
}

/* En calidad baja no hay brillo calculado: cada luz lleva un halo suave, que cuesta casi nada */
export function crearHalos(escena, puntos) {   // puntos: [x, y, z, tamaño, color]
  const geo = new THREE.BufferGeometry(), c = new THREE.Color(), col = [];
  puntos.forEach(p => { c.set(p[4]); col.push(c.r, c.g, c.b); });
  geo.setAttribute("position", new THREE.Float32BufferAttribute(puntos.flatMap(p => p.slice(0, 3)), 3)); geo.setAttribute("tam", new THREE.Float32BufferAttribute(puntos.map(p => p[3]), 1)); geo.setAttribute("tono", new THREE.Float32BufferAttribute(col, 3));
  const halos = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { alto: { value: 600 } },
    vertexShader: "attribute float tam; attribute vec3 tono; uniform float alto; varying vec3 v; void main(){ v=tono; vec4 p=modelViewMatrix*vec4(position,1.0); p.z+=0.25; gl_Position=projectionMatrix*p; gl_PointSize=min(tam*alto*projectionMatrix[1][1]/gl_Position.w,220.0); }",
    fragmentShader: "varying vec3 v; void main(){ float r=length(gl_PointCoord-0.5)*2.0; float a=pow(max(1.0-r,0.0),2.4); gl_FragColor=vec4(v,a*0.55); }" }));
  const medida = new THREE.Vector2(); halos.onBeforeRender = r => { r.getDrawingBufferSize(medida); halos.material.uniforms.alto.value = medida.y / 2; };
  halos.frustumCulled = false; escena.add(halos); return halos;
}
