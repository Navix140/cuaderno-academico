import { describe, it, expect } from "vitest";
import { sanitizarMaterias, sanitizarEventos, limitar, SEED_MATERIAS } from "./datos.js";

describe("limitar", () => {
  it("recorta a [min, max]", () => {
    expect(limitar(7, 0, 5)).toBe(5);
    expect(limitar(-1, 0, 5)).toBe(0);
    expect(limitar(3, 0, 5)).toBe(3);
  });
});

describe("sanitizarMaterias", () => {
  it("devuelve null si no es una lista", () => {
    for (const malo of [null, undefined, {}, "x", 5]) expect(sanitizarMaterias(malo)).toBeNull();
  });

  it("descarta elementos sin nombre de texto", () => {
    const r = sanitizarMaterias([null, 3, { nombre: 5 }, { nombre: "Física" }]);
    expect(r).toHaveLength(1);
    expect(r[0].nombre).toBe("Física");
  });

  it("completa id, nota mínima y evaluaciones por defecto", () => {
    const [m] = sanitizarMaterias([{ nombre: "Física" }]);
    expect(m.id).toBeTruthy();
    expect(m.notaMinima).toBe(3.0);
    expect(m.evaluaciones).toEqual([]);
  });

  it("limita nota mínima, porcentajes y notas a sus rangos", () => {
    const [m] = sanitizarMaterias([
      { nombre: "X", notaMinima: 9, evaluaciones: [{ porcentaje: 150, nota: 8 }, { porcentaje: -5, nota: -1 }] },
    ]);
    expect(m.notaMinima).toBe(5);
    expect(m.evaluaciones[0]).toMatchObject({ porcentaje: 100, nota: 5 });
    expect(m.evaluaciones[1]).toMatchObject({ porcentaje: 0, nota: 0 });
  });

  it("una nota vacía o no numérica queda como cadena vacía (pendiente)", () => {
    const [m] = sanitizarMaterias([{ nombre: "X", evaluaciones: [{ porcentaje: 10, nota: "" }, { porcentaje: 10, nota: "abc" }, { porcentaje: 10, nota: null }] }]);
    expect(m.evaluaciones.map((e) => e.nota)).toEqual(["", "", ""]);
  });

  it("acepta números guardados como texto", () => {
    const [m] = sanitizarMaterias([{ nombre: "X", notaMinima: "3.5", evaluaciones: [{ porcentaje: "40", nota: "4.2" }] }]);
    expect(m.notaMinima).toBe(3.5);
    expect(m.evaluaciones[0]).toMatchObject({ porcentaje: 40, nota: 4.2 });
  });

  it("conserva una lista vacía válida (no la confunde con dato dañado)", () => {
    expect(sanitizarMaterias([])).toEqual([]);
  });

  it("la materia de ejemplo supera su propia validación", () => {
    const r = sanitizarMaterias(JSON.parse(JSON.stringify(SEED_MATERIAS)));
    expect(r[0].nombre).toBe(SEED_MATERIAS[0].nombre);
    expect(r[0].evaluaciones).toHaveLength(3);
  });
});

describe("sanitizarEventos", () => {
  const base = { titulo: "Parcial", fecha: "2026-11-20" };

  it("devuelve null si no es una lista", () => {
    expect(sanitizarEventos(undefined)).toBeNull();
    expect(sanitizarEventos({})).toBeNull();
  });

  it("descarta eventos sin título o con fecha inválida", () => {
    const r = sanitizarEventos([
      base,
      { fecha: "2026-11-20" },
      { titulo: "x", fecha: "20/11/2026" },
      { titulo: "x", fecha: 5 },
    ]);
    expect(r).toHaveLength(1);
  });

  it("aplica valores por defecto a tipo, prioridad, hora y descripción", () => {
    const [e] = sanitizarEventos([{ ...base, tipo: "Inventado", prioridad: "Urgente", hora: 9 }]);
    expect(e).toMatchObject({ tipo: "Otro", prioridad: "Media", hora: "", descripcion: "" });
    expect(e.id).toBeTruthy();
  });

  it("«completado» solo es verdadero si el valor es exactamente true (lo demás, pendiente)", () => {
    const r = sanitizarEventos([{ ...base, completado: true }, { ...base, completado: "true" }, { ...base, completado: 1 }, base]);
    expect(r.map((e) => e.completado)).toEqual([true, false, false, false]);
  });

  it("conserva tipo y prioridad válidos", () => {
    const [e] = sanitizarEventos([{ ...base, tipo: "Examen", prioridad: "Alta", hora: "08:30" }]);
    expect(e).toMatchObject({ tipo: "Examen", prioridad: "Alta", hora: "08:30" });
  });
});
