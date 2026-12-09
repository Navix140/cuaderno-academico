import { describe, it, expect } from "vitest";
import { chipsDelDia, textoChip, tooltipChip } from "./calendarioVista.js";

const ev = (id, hora = "") => ({ id, titulo: `Evento ${id}`, hora });

describe("chipsDelDia", () => {
  it("si caben, los muestra todos", () => {
    expect(chipsDelDia([ev("a"), ev("b")]).resto).toBe(0);
    expect(chipsDelDia([]).visibles).toEqual([]);
  });
  it("si sobra exactamente uno, lo muestra en lugar de decir «+1 más»", () => {
    const r = chipsDelDia([ev("a"), ev("b"), ev("c")]);
    expect(r.visibles).toHaveLength(3);
    expect(r.resto).toBe(0);
  });
  it("si sobran dos o más, recorta y cuenta el resto", () => {
    const r = chipsDelDia([ev("a"), ev("b"), ev("c"), ev("d"), ev("e")]);
    expect(r.visibles.map((x) => x.id)).toEqual(["a", "b"]);
    expect(r.resto).toBe(3);
  });
});

describe("chipsDelDia con eventos completados", () => {
  const hecho = (id) => ({ ...ev(id), completado: true });
  it("al resumir, se muestran primero los pendientes y el resto cuenta los completados", () => {
    const r = chipsDelDia([hecho("a"), hecho("b"), ev("c"), ev("d"), ev("e")]);
    expect(r.visibles.map((x) => x.id)).toEqual(["c", "d"]);
    expect(r.resto).toBe(3);
  });
  it("si caben todos, conserva el orden original", () => {
    expect(chipsDelDia([hecho("a"), ev("b")]).visibles.map((x) => x.id)).toEqual(["a", "b"]);
  });
});

describe("textoChip y tooltipChip", () => {
  it("la etiqueta lleva solo el título; el tooltip agrega la hora cuando existe", () => {
    expect(textoChip(ev("a", "14:00"))).toBe("Evento a");
    expect(tooltipChip(ev("a", "14:00"))).toBe("14:00 · Evento a");
    expect(tooltipChip(ev("a"))).toBe("Evento a");
  });
});
