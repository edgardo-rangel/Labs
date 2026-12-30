/* La pista de los juegos se pide en dos pasos: primero la idea general y, solo si hace falta, la cuenta con los datos.
   Ver la cuenta armada deja el encargo en la mitad de los puntos. La usan Tales, Oro, Cocina, Giro y los juegos de juego10.js. */
window.Pista = (() => {
  const CASTIGO = 0.5;
  const estaArmada = cuenta => /[×÷=]/.test(cuenta || "") && /\d/.test(cuenta);   // trae los datos puestos; si solo es otra ayuda, no cuesta nada
  const vioLaCuenta = caso => (caso.pasoPista || 0) >= 2 && caso.pistaArmada;
  let actual = null;   // el encargo abierto y sus dos textos
  const dentro = () => {
    const { caso, idea, cuenta } = actual, paso = caso.pasoPista || 0;
    if (!paso) return '<button type="button" class="fpedir" data-pista>Pedir una pista</button>';
    const primera = `<div class="fpista"><b>Pista:</b> ${idea}</div>`;
    if (paso === 1 && cuenta) return primera + `<button type="button" class="fpedir" data-pista>${caso.pistaArmada ? "Ver la cuenta armada (vale la mitad de los puntos)" : "Ver otra pista"}</button>`;
    return primera + (cuenta ? `<div class="fpista"><b>${caso.pistaArmada ? "La cuenta" : "Otra pista"}:</b> ${cuenta}</div>` : "");
  };
  document.addEventListener("click", e => {
    if (!e.target.closest("[data-pista]") || !actual || actual.caso.revisado || actual.caso.checked) return;
    actual.caso.pasoPista = (actual.caso.pasoPista || 0) + 1;
    document.getElementById("cajaPista").innerHTML = dentro();
  });
  return {
    html(caso, idea, cuenta) { actual = { caso, idea, cuenta }; caso.pistaArmada = estaArmada(cuenta); return `<div id="cajaPista" aria-live="polite">${dentro()}</div>`; },
    puntos: (caso, puntos) => vioLaCuenta(caso) ? Math.round(puntos * CASTIGO) : puntos,
    nota: caso => vioLaCuenta(caso) ? ", la mitad por ver la cuenta" : ""
  };
})();
