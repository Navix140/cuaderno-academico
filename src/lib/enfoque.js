// Lleva la vista a un campo, lo enfoca (salvo en pantallas táctiles, para no abrir el teclado
// de golpe) y hace destellar su fila.
export function llevarACampo(campo, { enfocar = true, filaSelector = "[data-fila]" } = {}) {
  if (!campo) return;
  const sinMovimiento = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const tactil = window.matchMedia?.("(pointer: coarse)")?.matches;
  campo.scrollIntoView?.({ block: "center", behavior: sinMovimiento ? "auto" : "smooth" });
  if (enfocar && !tactil) {
    campo.focus({ preventScroll: true });
    campo.select?.();
  }
  const fila = campo.closest(filaSelector);
  if (fila) { // reinicia el destello aunque se repita seguido
    fila.classList.remove("destacada");
    void fila.offsetWidth;
    fila.classList.add("destacada");
  }
}
