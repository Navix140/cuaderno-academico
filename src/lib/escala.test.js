import { describe, it, expect } from "vitest";
import {
  CONFIGURACION_PREDETERMINADA, ESCALA_PREDETERMINADA, FORMATO_PREDETERMINADO,
  analizarCompatibilidad, aprobacionValida, clasificarNecesaria, comoNota, crearFormateador, decimalesDe, estaEnEscala, exigirEscala, marcasDeEscala,
  notaMinimaDe, posicionEnEscala, redondear, redondearArriba, tolerancia, validarEscala,
} from "./escala.js";

// Escalas de uso real, para comprobar que nada depende de un 0, un 5 o un 3 fijos.
const E = {
  "0–5": { min: 0, max: 5, aprobacion: 3, decimales: 1 },
  "1–5": { min: 1, max: 5, aprobacion: 3, decimales: 1 },
  "0–10": { min: 0, max: 10, aprobacion: 6, decimales: 1 },
  "0–100": { min: 0, max: 100, aprobacion: 60, decimales: 0 },
  "1–7": { min: 1, max: 7, aprobacion: 4, decimales: 1 },
  "0–20": { min: 0, max: 20, aprobacion: 10, decimales: 2 },
  "personalizada 2.5–9.5": { min: 2.5, max: 9.5, aprobacion: 5, decimales: 1 },
};

describe("valores predeterminados", () => {
  it("la escala predeterminada es 0.0–5.0 con aprobación en 3.0 y un decimal", () => {
    expect(ESCALA_PREDETERMINADA).toEqual({ min: 0, max: 5, aprobacion: 3, decimales: 1 });
    expect(FORMATO_PREDETERMINADO).toEqual({ separador: ".", mostrarEscala: false });
    expect(CONFIGURACION_PREDETERMINADA.escala).toBe(ESCALA_PREDETERMINADA);
  });
  it("es válida", () => {
    expect(validarEscala(ESCALA_PREDETERMINADA).ok).toBe(true);
  });
  it("un 0.0 es una nota que cabe: se puede haber sacado y debe poder digitarse", () => {
    expect(estaEnEscala(0, ESCALA_PREDETERMINADA)).toBe(true);
    expect(estaEnEscala(5, ESCALA_PREDETERMINADA)).toBe(true);
    expect(estaEnEscala(-0.1, ESCALA_PREDETERMINADA)).toBe(false);
    expect(estaEnEscala(5.1, ESCALA_PREDETERMINADA)).toBe(false);
  });
});

describe("validarEscala", () => {
  it.each(Object.entries(E))("acepta la escala %s", (_, escala) => {
    expect(validarEscala(escala)).toEqual({ ok: true, errores: [] });
  });

  const campos = (escala) => validarEscala(escala).errores.map((e) => e.campo);

  it("rechaza lo que no es una escala", () => {
    for (const malo of [null, undefined, "x", 5, [], true]) expect(validarEscala(malo).ok).toBe(false);
  });
  it("exige números en min, max y aprobación", () => {
    expect(campos({ min: "1", max: 5, aprobacion: 3, decimales: 1 })).toContain("min");
    expect(campos({ min: 1, max: NaN, aprobacion: 3, decimales: 1 })).toContain("max");
    expect(campos({ min: 1, max: 5, aprobacion: null, decimales: 1 })).toContain("aprobacion");
    expect(campos({ min: 1, max: Infinity, aprobacion: 3, decimales: 1 })).toContain("max");
  });
  it("la máxima debe ser mayor que la mínima", () => {
    expect(campos({ min: 5, max: 5, aprobacion: 5, decimales: 1 })).toEqual(["max"]);
    expect(campos({ min: 7, max: 1, aprobacion: 4, decimales: 1 })).toEqual(["max"]);
  });
  it("la nota para aprobar no puede quedar fuera de la escala", () => {
    expect(campos({ min: 1, max: 5, aprobacion: 0.5, decimales: 1 })).toEqual(["aprobacion"]);
    expect(campos({ min: 1, max: 5, aprobacion: 5.5, decimales: 1 })).toEqual(["aprobacion"]);
    expect(campos({ min: 0, max: 100, aprobacion: 101, decimales: 0 })).toEqual(["aprobacion"]);
  });
  it("la nota para aprobar nunca puede ser la mínima de la escala (aprobaría cualquiera), pero sí la máxima", () => {
    expect(campos({ min: 0, max: 5, aprobacion: 0, decimales: 1 })).toEqual(["aprobacion"]);
    expect(campos({ min: 1, max: 5, aprobacion: 1, decimales: 1 })).toEqual(["aprobacion"]);
    expect(campos({ min: 0, max: 100, aprobacion: 0, decimales: 0 })).toEqual(["aprobacion"]);
    expect(validarEscala({ min: 0, max: 5, aprobacion: 0.1, decimales: 1 }).ok).toBe(true);
    expect(validarEscala({ min: 1, max: 5, aprobacion: 5, decimales: 1 }).ok).toBe(true);
  });
  it("los decimales deben ser un entero entre 0 y 4", () => {
    for (const d of [-1, 1.5, 5, "1", null, NaN]) expect(campos({ min: 0, max: 5, aprobacion: 3, decimales: d })).toContain("decimales");
    for (const d of [0, 1, 2, 3, 4]) expect(validarEscala({ min: 0, max: 5, aprobacion: 3, decimales: d }).ok).toBe(true);
  });
  it("los valores de la escala no pueden tener más decimales de los permitidos", () => {
    expect(campos({ min: 0, max: 5, aprobacion: 3.25, decimales: 1 })).toEqual(["aprobacion"]);
    expect(campos({ min: 0.25, max: 5, aprobacion: 3, decimales: 1 })).toEqual(["min"]);
    expect(validarEscala({ min: 0, max: 5, aprobacion: 3.25, decimales: 2 }).ok).toBe(true);
  });
  it("rechaza valores absurdamente grandes", () => {
    expect(validarEscala({ min: 0, max: 1e9, aprobacion: 5, decimales: 0 }).ok).toBe(false);
    expect(validarEscala({ min: -1e9, max: 5, aprobacion: 3, decimales: 0 }).ok).toBe(false);
  });
  it("acepta escalas con negativos coherentes", () => {
    expect(validarEscala({ min: -5, max: 5, aprobacion: 0, decimales: 1 }).ok).toBe(true);
  });
  it("los mensajes explican el problema en español", () => {
    expect(validarEscala({ min: 1, max: 5, aprobacion: 7, decimales: 1 }).errores[0].mensaje).toMatch(/no puede superar la nota máxima de la escala \(5\)/);
    expect(validarEscala({ min: 0, max: 5, aprobacion: 0, decimales: 1 }).errores[0].mensaje).toMatch(/debe ser mayor que la nota mínima de la escala \(0\)/);
  });
  it("informa todos los errores a la vez cuando hay varios independientes", () => {
    expect(campos({ min: "a", max: "b", aprobacion: "c", decimales: 9 }).sort()).toEqual(["aprobacion", "decimales", "max", "min"]);
  });
});

describe("decimalesDe", () => {
  it.each([[3, 0], [3.5, 1], [1.25, 2], [0.001, 3], [-2.75, 2], [100, 0], [1e-7, 7], [1.5e-3, 4]])("%s tiene %i decimales", (n, d) => {
    expect(decimalesDe(n)).toBe(d);
  });
  it("no se confunde con valores no finitos", () => {
    expect(decimalesDe(NaN)).toBe(0);
    expect(decimalesDe(Infinity)).toBe(0);
  });
});

describe("redondear (la mitad sube) y redondearArriba", () => {
  it.each([
    [1.005, 2, 1.01], [2.675, 2, 2.68], [1.45, 1, 1.5], [3.449, 2, 3.45], [0.5, 0, 1], [1.5, 0, 2], [2.5, 0, 3],
    [-1.5, 0, -2], [-2.675, 2, -2.68], [4.9999999999, 2, 5], [0, 2, 0], [3.14159, 3, 3.142], [59.5, 0, 60],
  ])("redondear(%s, %i) = %s", (valor, dec, esperado) => {
    expect(redondear(valor, dec)).toBe(esperado);
  });
  it("nunca devuelve -0", () => {
    expect(Object.is(redondear(-0.0001, 2), 0)).toBe(true);
    expect(Object.is(redondearArriba(-0.0001, 2), 0)).toBe(true);
  });
  it("no rompe con valores no finitos", () => {
    expect(redondear(NaN, 2)).toBeNaN();
    expect(redondear(Infinity, 2)).toBe(Infinity);
  });
  it.each([[3.4167, 2, 3.42], [3.411, 2, 3.42], [3.0, 2, 3], [2.9999999999999996, 2, 3], [3.0000000000000004, 2, 3], [0.01, 2, 0.01], [4.001, 2, 4.01], [59.01, 0, 60]])(
    "redondearArriba(%s, %i) = %s (sin falsos saltos por ruido binario)", (valor, dec, esperado) => {
      expect(redondearArriba(valor, dec)).toBe(esperado);
    },
  );
  it("redondearArriba nunca queda por debajo del valor real (lo que necesitas no se subestima)", () => {
    for (let i = 0; i < 500; i += 1) {
      const v = 1 + i * 0.00731;
      expect(redondearArriba(v, 2)).toBeGreaterThanOrEqual(v - 1e-9);
    }
  });
});

describe("comoNota y estaEnEscala", () => {
  it("interpreta números, textos numéricos y vacíos", () => {
    expect(comoNota(4.5)).toBe(4.5);
    expect(comoNota("4.5")).toBe(4.5);
    for (const v of ["", " ", null, undefined, true, {}, [], "abc"]) expect(Number.isFinite(comoNota(v))).toBe(false);
  });
  it.each(Object.entries(E))("en la escala %s, los extremos caben y lo de afuera no", (_, e) => {
    expect(estaEnEscala(e.min, e)).toBe(true);
    expect(estaEnEscala(e.max, e)).toBe(true);
    expect(estaEnEscala((e.min + e.max) / 2, e)).toBe(true);
    expect(estaEnEscala(e.min - 0.1, e)).toBe(false);
    expect(estaEnEscala(e.max + 0.1, e)).toBe(false);
  });
  it("0.0 no cabe en 1.0–5.0 pero sí en 0.0–5.0", () => {
    expect(estaEnEscala(0, E["1–5"])).toBe(false);
    expect(estaEnEscala(0, E["0–5"])).toBe(true);
  });
  it("un valor no numérico nunca cabe", () => {
    expect(estaEnEscala(NaN, E["0–5"])).toBe(false);
    expect(estaEnEscala(Infinity, E["0–5"])).toBe(false);
  });
});

describe("tolerancia, posición y nota mínima", () => {
  it("la tolerancia en 0–5 es la de siempre (0.001) y crece con el rango", () => {
    expect(tolerancia(E["0–5"])).toBeCloseTo(0.001, 10);
    expect(tolerancia(E["0–100"])).toBeCloseTo(0.02, 10);
  });
  it.each(Object.entries(E))("posicionEnEscala en %s: mínimo = 0 %%, máximo = 100 %%, y se mantiene entre 0 y 100", (_, e) => {
    expect(posicionEnEscala(e.min, e)).toBeCloseTo(0, 9);
    expect(posicionEnEscala(e.max, e)).toBeCloseTo(100, 9);
    expect(posicionEnEscala((e.min + e.max) / 2, e)).toBeCloseTo(50, 9);
    expect(posicionEnEscala(e.min - 50, e)).toBe(0);
    expect(posicionEnEscala(e.max + 50, e)).toBe(100);
  });
  it("la nota mínima de la materia manda; sin ella, la general", () => {
    expect(notaMinimaDe({ notaMinima: 3.5 }, E["1–5"])).toBe(3.5);
    expect(notaMinimaDe({ notaMinima: null }, E["0–10"])).toBe(6);
    expect(notaMinimaDe({}, E["0–100"])).toBe(60);
    expect(notaMinimaDe({ notaMinima: 0 }, E["0–100"])).toBe(0); // un 0 explícito es un valor, no «vacío»
    expect(notaMinimaDe(undefined, E["1–7"])).toBe(4);
  });
});

describe("aprobacionValida: la nota para aprobar es mayor que la mínima de la escala", () => {
  it.each(Object.entries(E))("en la escala %s", (_, e) => {
    expect(aprobacionValida(e.aprobacion, e)).toBe(true);
    expect(aprobacionValida(e.max, e)).toBe(true);
    expect(aprobacionValida(e.min, e)).toBe(false); // con la mínima aprobaría cualquiera
    expect(aprobacionValida(e.min - 1, e)).toBe(false);
    expect(aprobacionValida(e.max + 0.1, e)).toBe(false);
  });
  it("en 0–5, el 0 no vale como nota para aprobar pero un 0.0 sí vale como nota", () => {
    expect(aprobacionValida(0, E["0–5"])).toBe(false);
    expect(estaEnEscala(0, E["0–5"])).toBe(true);
    expect(aprobacionValida(0.5, E["0–5"])).toBe(true);
  });
  it("no acepta valores no numéricos", () => {
    for (const v of [NaN, Infinity, undefined, null]) expect(aprobacionValida(v, E["0–5"])).toBe(false);
  });
});

describe("clasificarNecesaria: los estados significan lo mismo en toda escala", () => {
  it("en 0–5 reproduce exactamente los cortes de siempre (3.0 y 4.0)", () => {
    const e = E["0–5"];
    expect(clasificarNecesaria(0, e)).toBe("bien");
    expect(clasificarNecesaria(3.0, e)).toBe("bien");
    expect(clasificarNecesaria(3.01, e)).toBe("mejorar");
    expect(clasificarNecesaria(4.0, e)).toBe("mejorar");
    expect(clasificarNecesaria(4.01, e)).toBe("riesgo");
    expect(clasificarNecesaria(5, e)).toBe("riesgo");
  });
  it("en 1.0–5.0 los cortes quedan en 3.4 y 4.2", () => {
    const e = E["1–5"];
    expect(clasificarNecesaria(3.4, e)).toBe("bien");
    expect(clasificarNecesaria(3.41, e)).toBe("mejorar");
    expect(clasificarNecesaria(4.2, e)).toBe("mejorar");
    expect(clasificarNecesaria(4.21, e)).toBe("riesgo");
  });
  it.each(Object.entries(E))("en %s: 60 %% y 80 %% del rango son los cortes", (_, e) => {
    const rango = e.max - e.min;
    expect(clasificarNecesaria(e.min, e)).toBe("bien");
    expect(clasificarNecesaria(e.min + rango * 0.6, e)).toBe("bien");
    expect(clasificarNecesaria(e.min + rango * 0.6 + rango * 0.01, e)).toBe("mejorar");
    expect(clasificarNecesaria(e.min + rango * 0.8, e)).toBe("mejorar");
    expect(clasificarNecesaria(e.min + rango * 0.8 + rango * 0.01, e)).toBe("riesgo");
    expect(clasificarNecesaria(e.max, e)).toBe("riesgo");
  });
  it("la proporción de un mismo esfuerzo da el mismo estado al cambiar de escala", () => {
    // «pedir el 70 % del rango» es «mejorar» en cualquier escala
    for (const e of Object.values(E)) expect(clasificarNecesaria(e.min + (e.max - e.min) * 0.7, e)).toBe("mejorar");
  });
});

describe("marcasDeEscala", () => {
  it.each([
    ["0–5", [0, 1, 2, 3, 4, 5]],
    ["1–5", [1, 2, 3, 4, 5]],
    ["0–10", [0, 2, 4, 6, 8, 10]],
    ["0–100", [0, 20, 40, 60, 80, 100]],
    ["1–7", [1, 3, 5, 7]],
  ])("marcas de %s", (nombre, esperado) => {
    expect(marcasDeEscala(E[nombre])).toEqual(esperado);
  });
  it.each(Object.entries(E))("en %s hay pocas marcas, ordenadas, dentro de la escala y con el mínimo incluido", (_, e) => {
    const m = marcasDeEscala(e);
    expect(m.length).toBeGreaterThanOrEqual(2);
    expect(m.length).toBeLessThanOrEqual(7);
    expect(m[0]).toBe(e.min);
    expect([...m].sort((a, b) => a - b)).toEqual(m);
    for (const v of m) expect(estaEnEscala(v, e)).toBe(true);
  });
  it("no se queda en bucle con escalas raras", () => {
    for (const e of [{ min: 0, max: 0.3, aprobacion: 0.1, decimales: 1 }, { min: -1000, max: 1000, aprobacion: 0, decimales: 0 }, { min: 0, max: 999999, aprobacion: 5, decimales: 0 }]) {
      expect(marcasDeEscala(e).length).toBeLessThan(20);
    }
  });
});

describe("analizarCompatibilidad: señala lo que no cabe sin modificar nada", () => {
  const materias = [
    { id: "m1", nombre: "Física", notaMinima: null, evaluaciones: [{ id: "a", nombre: "P1", nota: 0 }, { id: "b", nombre: "P2", nota: 3.5 }, { id: "c", nombre: "P3", nota: "" }] },
    { id: "m2", nombre: "Química", notaMinima: 0.5, evaluaciones: [{ id: "d", nombre: "Taller", nota: 5 }, { id: "e", nombre: "Final", nota: 99 }] },
  ];
  it("con 1.0–5.0 detecta el 0.0, el 99 y la mínima de 0.5", () => {
    const r = analizarCompatibilidad(materias, E["1–5"]);
    expect(r.ok).toBe(false);
    expect(r.notas.map((n) => [n.materiaNombre, n.evaluacionNombre, n.nota])).toEqual([["Física", "P1", 0], ["Química", "Final", 99]]);
    expect(r.minimas).toEqual([{ materiaId: "m2", materiaNombre: "Química", valor: 0.5 }]);
  });
  it("con 0–100 todo cabe: el 0, el 99 y la mínima de 0.5", () => {
    const r = analizarCompatibilidad(materias, E["0–100"]);
    expect(r.notas).toEqual([]);
    expect(r.minimas).toEqual([]);
    expect(r.ok).toBe(true);
  });
  it("una nota para aprobar de materia igual a la mínima de la escala se señala (un 0 no puede ser la nota para aprobar)", () => {
    const m = [{ id: "m", nombre: "X", notaMinima: 0, evaluaciones: [{ id: "e", nombre: "P", nota: 0 }] }];
    const r = analizarCompatibilidad(m, E["0–5"]);
    expect(r.notas).toEqual([]); // el 0.0 como nota es válido
    expect(r.minimas).toEqual([{ materiaId: "m", materiaNombre: "X", valor: 0 }]);
    expect(analizarCompatibilidad([{ ...m[0], notaMinima: 0.1 }], E["0–5"]).ok).toBe(true);
  });
  it("no modifica lo que analiza", () => {
    const copia = JSON.parse(JSON.stringify(materias));
    analizarCompatibilidad(materias, E["1–5"]);
    expect(materias).toEqual(copia);
  });
  it("ignora vacíos, textos no numéricos y estructuras raras", () => {
    const r = analizarCompatibilidad([null, 7, { id: "x", nombre: "X", notaMinima: "abc", evaluaciones: [null, { nota: "" }, { nota: "no" }, { nota: null }, 5] }, { evaluaciones: "x" }], E["1–5"]);
    expect(r).toEqual({ ok: true, notas: [], minimas: [] });
    expect(analizarCompatibilidad("x", E["1–5"]).ok).toBe(true);
  });
  it("un cuaderno vacío es compatible con cualquier escala", () => {
    expect(analizarCompatibilidad([], E["1–5"]).ok).toBe(true);
  });
});

describe("crearFormateador", () => {
  const cfg = (escala, formato = FORMATO_PREDETERMINADO) => ({ escala, formato });

  it("usa los decimales de la escala para las notas y al menos 2 para los cálculos", () => {
    const f = crearFormateador(cfg(E["1–5"]));
    expect(f.nota(3.5)).toBe("3.5");
    expect(f.calculo(3.4167)).toBe("3.42");
    expect(crearFormateador(cfg(E["0–100"])).nota(72)).toBe("72");
    expect(crearFormateador(cfg(E["0–100"])).calculo(71.666)).toBe("71.67");
    expect(crearFormateador(cfg(E["0–20"])).nota(13.456)).toBe("13.46");
  });
  it("«necesaria» redondea hacia arriba para no subestimar lo que falta", () => {
    const f = crearFormateador(cfg(E["1–5"]));
    expect(f.necesaria(3.411)).toBe("3.42");
    expect(f.calculo(3.411)).toBe("3.41");
    expect(f.necesaria(3.0)).toBe("3.00");
  });
  it("el separador decimal puede ser coma", () => {
    const f = crearFormateador(cfg(E["1–5"], { separador: ",", mostrarEscala: false }));
    expect(f.nota(3.5)).toBe("3,5");
    expect(f.calculo(3.4167)).toBe("3,42");
    expect(f.rango).toBe("1,0–5,0");
  });
  it("puede mostrar la escala: «4.2 / 5»", () => {
    const f = crearFormateador(cfg(E["1–5"], { separador: ".", mostrarEscala: true }));
    expect(f.nota(4.2)).toBe("4.2 / 5");
    expect(f.calculo(4.2)).toBe("4.20 / 5");
    expect(f.notaSola(4.2)).toBe("4.2");
    expect(crearFormateador(cfg(E["0–100"], { separador: ",", mostrarEscala: true })).nota(72)).toBe("72 / 100");
    expect(crearFormateador(cfg({ min: 0, max: 7.5, aprobacion: 4, decimales: 1 }, { separador: ",", mostrarEscala: true })).nota(4)).toBe("4,0 / 7,5");
  });
  it("publica el rango, el mínimo y el máximo ya formateados", () => {
    const f = crearFormateador(cfg(E["0–100"]));
    expect([f.minimo, f.maximo, f.rango]).toEqual(["0", "100", "0–100"]);
    expect(crearFormateador(CONFIGURACION_PREDETERMINADA).rango).toBe("0.0–5.0");
  });
  it("«valor» muestra hasta 2 decimales sin ceros de más ni «/ máx», con el separador elegido", () => {
    const f = crearFormateador(cfg(E["0–100"], { separador: ",", mostrarEscala: true }));
    expect([f.valor(70), f.valor(66.6666), f.valor(3.4), f.valor(0), f.valor(100)]).toEqual(["70", "66,67", "3,4", "0", "100"]);
    expect(crearFormateador(cfg(E["1–5"])).valor(3.45)).toBe("3.45");
  });
  it("corrige el ruido binario al mostrar (nunca «3.4000000000000004»)", () => {
    const f = crearFormateador(cfg(E["1–5"]));
    expect(f.nota(0.1 + 0.2 + 3.1)).toBe("3.4");
    expect(f.calculo(2.675)).toBe("2.68");
  });
  it("sin configuración (o con una escala inválida) falla con un error claro", () => {
    expect(() => crearFormateador()).toThrow(/Falta la configuración/);
    expect(() => crearFormateador({ formato: FORMATO_PREDETERMINADO })).toThrow(/Falta la escala/);
    expect(() => crearFormateador(cfg({ min: 5, max: 1, aprobacion: 3, decimales: 1 }))).toThrow(/Falta la escala/);
  });
  it("con la configuración predeterminada, el rango es 0.0–5.0", () => {
    expect(crearFormateador(CONFIGURACION_PREDETERMINADA).rango).toBe("0.0–5.0");
  });
});

describe("exigirEscala", () => {
  it("devuelve la misma escala si es válida", () => {
    const e = { min: 0, max: 10, aprobacion: 6, decimales: 1 };
    expect(exigirEscala(e)).toBe(e);
  });
  it.each([undefined, null, "x", 5, [], {}, { min: 0, max: 5 }, { min: 5, max: 5, aprobacion: 5, decimales: 1 }])("rechaza %j", (mala) => {
    expect(() => exigirEscala(mala)).toThrow(/Falta la escala/);
  });
});
