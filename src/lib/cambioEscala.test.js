import { describe, it, expect } from "vitest";
import { calcularMateria } from "./calculos.js";
import {
  analizarCambio, aplicarCambio, cambiaElSentidoDeLasNotas, claveNota, convertirNota, escalasIguales, sugerirAprobacion,
} from "./cambioEscala.js";

const E05 = { min: 0, max: 5, aprobacion: 3, decimales: 1 };
const E15 = { min: 1, max: 5, aprobacion: 3, decimales: 1 };
const E010 = { min: 0, max: 10, aprobacion: 6, decimales: 1 };
const E0100 = { min: 0, max: 100, aprobacion: 60, decimales: 0 };
const E17 = { min: 1, max: 7, aprobacion: 4, decimales: 1 };
const ev = (id, porcentaje, nota) => ({ id, nombre: `Eval ${id}`, porcentaje, nota });
const mat = (id, evaluaciones, notaMinima = null) => ({ id, nombre: `Materia ${id}`, notaMinima, evaluaciones });

describe("convertirNota: proporcional y sin ruido", () => {
  it.each([
    [3.5, E05, E0100, 70], [3.5, E05, E010, 7], [0, E05, E15, 1], [5, E05, E15, 5], [3, E05, E15, 3.4],
    [1, E15, E05, 0], [4, E15, E0100, 75], [4, E17, E15, 3], [0, E0100, E05, 0], [100, E0100, E17, 7], [72, E0100, E05, 3.6],
  ])("%s de %j → %j = %s", (valor, de, a, esperado) => {
    expect(convertirNota(valor, de, a)).toBeCloseTo(esperado, 10);
  });
  it("no deja ruido de decimales (nunca 3.4000000000000004)", () => {
    expect(String(convertirNota(3, E05, E15))).toBe("3.4");
    expect(String(convertirNota(2.9, E05, E0100))).toBe("58");
    expect(String(convertirNota(3.7, E05, E010))).toBe("7.4");
  });
  it("conserva la precisión: no redondea al convertir", () => {
    expect(convertirNota(3.3333, E05, E0100)).toBeCloseTo(66.666, 3);
    expect(convertirNota(1 / 3, E05, E0100)).toBeCloseTo(6.666666666667, 9);
  });
  it("ida y vuelta devuelve la nota original", () => {
    for (const [a, b] of [[E05, E0100], [E15, E17], [E010, E15], [E05, E010]]) {
      for (const n of [a.min, a.max, (a.min + a.max) / 2, a.min + (a.max - a.min) * 0.37]) {
        expect(convertirNota(convertirNota(n, a, b), b, a)).toBeCloseTo(n, 9);
      }
    }
  });
});

describe("escalasIguales, cambiaElSentidoDeLasNotas y sugerirAprobacion", () => {
  it("compara los cuatro valores", () => {
    expect(escalasIguales(E05, { ...E05 })).toBe(true);
    for (const campo of ["min", "max", "aprobacion", "decimales"]) expect(escalasIguales(E05, { ...E05, [campo]: E05[campo] + 1 })).toBe(false);
  });
  it("solo cambiar el mínimo o el máximo cambia el sentido de las notas", () => {
    expect(cambiaElSentidoDeLasNotas(E05, E010)).toBe(true);
    expect(cambiaElSentidoDeLasNotas(E05, E15)).toBe(true);
    expect(cambiaElSentidoDeLasNotas(E05, { ...E05, aprobacion: 3.5 })).toBe(false);
    expect(cambiaElSentidoDeLasNotas(E05, { ...E05, decimales: 2 })).toBe(false);
  });
  it("la aprobación sugerida es la actual llevada proporcionalmente", () => {
    expect(sugerirAprobacion(E05, E0100)).toBe(60);
    expect(sugerirAprobacion(E05, E010)).toBe(6);
    expect(sugerirAprobacion(E05, E15)).toBe(3.4);
    expect(sugerirAprobacion(E010, E05)).toBe(3);
  });
  it("redondea la aprobación sugerida según los decimales de la escala destino", () => {
    const E07 = { min: 0, max: 7, aprobacion: 4, decimales: 1 };
    expect(sugerirAprobacion(E07, { min: 0, max: 10, decimales: 0 })).toBe(6);
    expect(sugerirAprobacion(E07, { min: 0, max: 10, decimales: 1 })).toBe(5.7);
    expect(sugerirAprobacion(E07, { min: 0, max: 10, decimales: 2 })).toBe(5.71);
    expect(sugerirAprobacion(E05, { min: 8, max: 10, decimales: 1 })).toBe(9.2);
    expect(sugerirAprobacion(E05, { min: 8, max: 10, decimales: 0 })).toBe(9);
  });
});

describe("analizarCambio", () => {
  const materias = [
    mat("a", [ev("1", 30, 3.5), ev("2", 30, 4.5), ev("3", 40, "")], 3.5),
    mat("b", [ev("1", 50, 2), ev("2", 50, 0)]),
    mat("c", [ev("1", 100, 99)], 0),
  ];
  it("cuenta notas y notas para aprobar propias", () => {
    const r = analizarCambio({ materias, escalaActual: E05, escalaNueva: E0100 });
    expect(r.totalNotas).toBe(5);
    expect(r.totalMinimas).toBe(2);
  });
  it("da ejemplos reales de las notas que hoy caben, convertidos", () => {
    const r = analizarCambio({ materias, escalaActual: E05, escalaNueva: E0100 });
    expect(r.ejemplos.map((e) => [e.materiaNombre, e.nota, e.convertida])).toEqual([["Materia a", 3.5, 70], ["Materia a", 4.5, 90], ["Materia b", 2, 40], ["Materia b", 0, 0]]);
  });
  it("no pasa de 4 ejemplos", () => {
    const muchas = [mat("x", Array.from({ length: 10 }, (_, i) => ev(String(i), 10, 3)))];
    expect(analizarCambio({ materias: muchas, escalaActual: E05, escalaNueva: E010 }).ejemplos).toHaveLength(4);
  });
  it("al conservar los valores, señala lo que no cabría en la escala nueva (solo lo que hoy sí cabe)", () => {
    const r = analizarCambio({ materias, escalaActual: E05, escalaNueva: { min: 0, max: 4, aprobacion: 2.5, decimales: 1 } });
    expect(r.conservar.notasFuera.map((n) => n.nota)).toEqual([4.5]);
    expect(r.conservar.minimasFuera).toEqual([]); // la de 3.5 cabe en 0–4 como nota para aprobar
  });
  it("conservar de 0–5 a 1–5 deja fuera el 0.0 y una nota para aprobar de materia que no sea mayor que 1", () => {
    const r = analizarCambio({ materias: [mat("z", [ev("1", 50, 0), ev("2", 50, 4)], 1.5)], escalaActual: E05, escalaNueva: E15 });
    expect(r.conservar.notasFuera.map((n) => n.nota)).toEqual([0]);
    expect(r.conservar.minimasFuera).toEqual([]);
    const r2 = analizarCambio({ materias: [mat("z", [ev("1", 100, 4)], 0.5)], escalaActual: E05, escalaNueva: E15 });
    expect(r2.conservar.minimasFuera.map((m) => m.valor)).toEqual([0.5]);
  });
  it("lo que ya está fuera de la escala actual se cuenta aparte y no entra en lo que habría que decidir", () => {
    const r = analizarCambio({ materias, escalaActual: E05, escalaNueva: E0100 });
    expect(r.yaFueraDeEscala).toBe(2); // la nota 99 y la nota para aprobar de 0
    expect(r.conservar.notasFuera).toEqual([]);
  });
  it("avisa de las notas con más decimales de los que tendrá la escala nueva", () => {
    const m = [mat("a", [ev("1", 50, 3.45), ev("2", 50, 4)])];
    expect(analizarCambio({ materias: m, escalaActual: E05, escalaNueva: { ...E05, decimales: 1 } }).decimalesExtra).toBe(1);
    expect(analizarCambio({ materias: m, escalaActual: E05, escalaNueva: { ...E05, decimales: 2 } }).decimalesExtra).toBe(0);
  });
  it("un cuaderno sin notas no tiene nada que decidir", () => {
    const r = analizarCambio({ materias: [mat("a", [ev("1", 100, "")])], escalaActual: E05, escalaNueva: E0100 });
    expect([r.totalNotas, r.totalMinimas, r.ejemplos.length]).toEqual([0, 0, 0]);
  });
  it("tolera estructuras raras", () => {
    expect(() => analizarCambio({ materias: [null, 7, { evaluaciones: "x" }, { id: "q", evaluaciones: [null, { nota: "abc" }] }], escalaActual: E05, escalaNueva: E010 })).not.toThrow();
    expect(analizarCambio({ materias: "x", escalaActual: E05, escalaNueva: E010 }).totalNotas).toBe(0);
  });
});

describe("aplicarCambio: convertir", () => {
  const materias = [mat("a", [ev("1", 50, 3.5), ev("2", 50, "")], 4), mat("b", [ev("1", 100, 0)]), mat("c", [ev("1", 100, 99)], 0)];
  const r = aplicarCambio({ materias, escalaActual: E05, escalaNueva: E0100, estrategia: "convertir" });
  it("lleva las notas y las notas para aprobar propias proporcionalmente", () => {
    expect(r.ok).toBe(true);
    expect(r.materias[0].evaluaciones.map((e) => e.nota)).toEqual([70, ""]);
    expect(r.materias[0].notaMinima).toBe(80);
    expect(r.materias[1].evaluaciones[0].nota).toBe(0);
  });
  it("lo que ya estaba fuera de la escala actual se deja tal cual (sigue señalado)", () => {
    expect(r.materias[2].evaluaciones[0].nota).toBe(99);
    expect(r.materias[2].notaMinima).toBe(0);
  });
  it("no modifica lo que recibe y conserva ids y nombres", () => {
    const copia = JSON.parse(JSON.stringify(materias));
    aplicarCambio({ materias, escalaActual: E05, escalaNueva: E0100, estrategia: "convertir" });
    expect(materias).toEqual(copia);
    expect(r.materias.map((m) => m.id)).toEqual(["a", "b", "c"]);
    expect(r.materias[0].evaluaciones.map((e) => e.nombre)).toEqual(["Eval 1", "Eval 2"]);
  });
  it("las notas convertidas siempre caben en la escala nueva", () => {
    const grandes = [mat("a", [ev("1", 25, 0), ev("2", 25, 5), ev("3", 25, 2.5), ev("4", 25, 1.1)])];
    for (const nueva of [E15, E010, E0100, E17, { min: -5, max: 5, aprobacion: 0, decimales: 1 }]) {
      const out = aplicarCambio({ materias: grandes, escalaActual: E05, escalaNueva: nueva, estrategia: "convertir" }).materias[0];
      expect(calcularMateria(out, nueva).fueraDeEscala).toEqual([]);
    }
  });
  it("EQUIVALENCIA: la misma materia da el mismo estado antes y después de convertir (con la aprobación llevada proporcionalmente)", () => {
    const casos = [[ev("1", 50, 3), ev("2", 50, "")], [ev("1", 60, 0.5), ev("2", 40, "")], [ev("1", 60, 5), ev("2", 40, "")], [ev("1", 30, 3.5), ev("2", 30, ""), ev("3", 40, "")], [ev("1", 50, 2), ev("2", 50, 2)], [ev("1", 25, 0), ev("2", 25, 5), ev("3", 50, "")]];
    for (const evaluaciones of casos) {
      const antes = calcularMateria(mat("a", evaluaciones), E05);
      for (const nueva of [E010, E0100, { min: 0, max: 20, aprobacion: 12, decimales: 1 }]) {
        const despues = aplicarCambio({ materias: [mat("a", evaluaciones)], escalaActual: E05, escalaNueva: nueva, estrategia: "convertir" }).materias[0];
        expect(calcularMateria(despues, nueva).estadoKey).toBe(antes.estadoKey);
      }
    }
  });
});

describe("aplicarCambio: conservar los valores", () => {
  const estrecha = { min: 0, max: 4, aprobacion: 2.5, decimales: 1 };
  const materias = [mat("a", [ev("1", 50, 4.5), ev("2", 50, 3)], 4.5), mat("b", [ev("1", 100, 2)])];

  it("exige una decisión por cada nota y nota para aprobar que no cabe: sin ellas no se aplica", () => {
    const r = aplicarCambio({ materias, escalaActual: E05, escalaNueva: estrecha, estrategia: "conservar" });
    expect(r.ok).toBe(false);
    expect(r.faltan.map((f) => [f.tipo, f.valor ?? f.nota])).toEqual([["nota", 4.5], ["minima", 4.5]]);
  });
  it("decisiones incompletas o inválidas siguen sin aplicar", () => {
    expect(aplicarCambio({ materias, escalaActual: E05, escalaNueva: estrecha, estrategia: "conservar", decisiones: { notas: { [claveNota("a", "1")]: "ajustar" } } }).ok).toBe(false);
    expect(aplicarCambio({ materias, escalaActual: E05, escalaNueva: estrecha, estrategia: "conservar", decisiones: { notas: { [claveNota("a", "1")]: "ajustar" }, minimas: { a: "inventada" } } }).ok).toBe(false);
  });
  it("con todo decidido: «ajustar» lleva la nota al límite y «pendiente» la deja sin nota; lo demás no cambia", () => {
    const decisiones = { notas: { [claveNota("a", "1")]: "ajustar" }, minimas: { a: "general" } };
    const r = aplicarCambio({ materias, escalaActual: E05, escalaNueva: estrecha, estrategia: "conservar", decisiones });
    expect(r.ok).toBe(true);
    expect(r.materias[0].evaluaciones.map((e) => e.nota)).toEqual([4, 3]);
    expect(r.materias[0].notaMinima).toBeNull();
    expect(r.materias[1].evaluaciones[0].nota).toBe(2);
    const r2 = aplicarCambio({ materias, escalaActual: E05, escalaNueva: estrecha, estrategia: "conservar", decisiones: { notas: { [claveNota("a", "1")]: "pendiente" }, minimas: { a: "ajustar" } } });
    expect(r2.materias[0].evaluaciones.map((e) => e.nota)).toEqual(["", 3]);
    expect(r2.materias[0].notaMinima).toBe(4);
  });
  it("tras decidir todo, nada queda fuera de la escala nueva", () => {
    const decisiones = { notas: { [claveNota("a", "1")]: "ajustar" }, minimas: { a: "general" } };
    for (const m of aplicarCambio({ materias, escalaActual: E05, escalaNueva: estrecha, estrategia: "conservar", decisiones }).materias) {
      expect(calcularMateria(m, estrecha).estadoKey).not.toBe("revisar");
    }
  });
  it("si todo cabe, conservar no necesita decisiones y no cambia nada", () => {
    const r = aplicarCambio({ materias, escalaActual: E05, escalaNueva: E0100, estrategia: "conservar" });
    expect(r.ok).toBe(true);
    expect(r.materias).toEqual(materias);
  });
  it("de 0–5 a 1–5 conservando: el 0.0 hay que decidirlo (subirlo a 1.0 o dejarlo pendiente)", () => {
    const m = [mat("z", [ev("1", 50, 0), ev("2", 50, 4)])];
    expect(aplicarCambio({ materias: m, escalaActual: E05, escalaNueva: E15, estrategia: "conservar" }).ok).toBe(false);
    const subir = aplicarCambio({ materias: m, escalaActual: E05, escalaNueva: E15, estrategia: "conservar", decisiones: { notas: { [claveNota("z", "1")]: "ajustar" } } });
    expect(subir.materias[0].evaluaciones.map((e) => e.nota)).toEqual([1, 4]);
    const pend = aplicarCambio({ materias: m, escalaActual: E05, escalaNueva: E15, estrategia: "conservar", decisiones: { notas: { [claveNota("z", "1")]: "pendiente" } } });
    expect(pend.materias[0].evaluaciones.map((e) => e.nota)).toEqual(["", 4]);
  });
  it("no modifica lo que recibe", () => {
    const copia = JSON.parse(JSON.stringify(materias));
    aplicarCambio({ materias, escalaActual: E05, escalaNueva: estrecha, estrategia: "conservar", decisiones: { notas: { [claveNota("a", "1")]: "pendiente" }, minimas: { a: "general" } } });
    expect(materias).toEqual(copia);
  });
  it("una nota para aprobar ajustada nunca queda igual a la mínima de la escala nueva", () => {
    const m = [mat("a", [ev("1", 100, 4)], 1.2)];
    const nueva = { min: 1, max: 5, aprobacion: 3, decimales: 1 };
    const r = aplicarCambio({ materias: [mat("a", [ev("1", 100, 4)], 0.9)], escalaActual: { min: 0, max: 5, aprobacion: 3, decimales: 1 }, escalaNueva: nueva, estrategia: "conservar", decisiones: { minimas: { a: "ajustar" } } });
    expect(r.materias[0].notaMinima).toBeGreaterThan(nueva.min);
    expect(m).toBeTruthy();
  });
});
