import { describe, it, expect, afterEach, vi } from "vitest";
import { llevarACampo } from "./enfoque.js";

const montar = () => {
  document.body.innerHTML = '<div data-fila id="fila"><input id="campo" value="texto" /></div>';
  return document.getElementById("campo");
};
const conPantalla = (reglas) => { window.matchMedia = (q) => ({ matches: reglas.some((r) => q.includes(r)) }); };

afterEach(() => { document.body.innerHTML = ""; delete window.matchMedia; vi.restoreAllMocks(); });

describe("llevarACampo", () => {
  it("con mouse: enfoca el campo, selecciona su texto y hace destellar la fila", () => {
    const campo = montar();
    const seleccionar = vi.spyOn(campo, "select");
    llevarACampo(campo);
    expect(document.activeElement).toBe(campo);
    expect(seleccionar).toHaveBeenCalled();
    expect(document.getElementById("fila").classList.contains("destacada")).toBe(true);
  });

  it("en pantalla táctil no enfoca (para no abrir el teclado de golpe), pero sí destella", () => {
    const campo = montar();
    conPantalla(["coarse"]);
    llevarACampo(campo);
    expect(document.activeElement).not.toBe(campo);
    expect(document.getElementById("fila").classList.contains("destacada")).toBe(true);
  });

  it("con enfocar:false solo destella, y un campo inexistente no falla", () => {
    const campo = montar();
    llevarACampo(campo, { enfocar: false });
    expect(document.activeElement).not.toBe(campo);
    expect(() => llevarACampo(null)).not.toThrow();
  });
});
