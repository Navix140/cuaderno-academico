import { describe, it, expect } from "vitest";
import { calcularMateria, formatearPorcentaje } from "./calculos.js";
import { ESCALA_PREDETERMINADA, clasificarNecesaria } from "./escala.js";

// Las pruebas originales (nacidas con la escala 0–5) se conservan tal cual, ahora con la escala dicha explícitamente.
const E05 = ESCALA_PREDETERMINADA;

const mat = (evaluaciones, notaMinima = 3.0) => ({ id: "m", nombre: "X", notaMinima, evaluaciones });
const ev = (porcentaje, nota = "") => ({ id: Math.random().toString(), nombre: "e", porcentaje, nota });

describe("calcularMateria en la escala 0–5 (el comportamiento de siempre)", () => {
  it("sin evaluaciones: estado sin_datos y sin mensaje de distribución", () => {
    const r = calcularMateria(mat([]), E05);
    expect(r.estadoKey).toBe("sin_datos");
    expect(r.distribucionMsg).toBeNull();
    expect(r.notaNecesaria).toBeNull();
  });

  it("calcula acumulada, evaluado y pendiente", () => {
    const r = calcularMateria(mat([ev(30, 3.5), ev(30), ev(40)]), E05);
    expect(r.notaAcumulada).toBeCloseTo(1.05);
    expect(r.porcentajeEvaluado).toBe(30);
    expect(r.porcentajePendiente).toBe(70);
    expect(r.porcentajeTotal).toBe(100);
    expect(r.distribucionOk).toBe(true);
  });

  it("nota necesaria = (mínima − acumulada) ÷ (pendiente ÷ 100)", () => {
    const r = calcularMateria(mat([ev(30, 3.5), ev(30), ev(40)]), E05);
    expect(r.notaNecesaria).toBeCloseTo((3 - 1.05) / 0.7);
  });

  it("estado 'bien' cuando necesitas ≤ 3.0", () => {
    // acumulada 1.5, pendiente 50% → necesitas 3.0
    expect(calcularMateria(mat([ev(50, 3), ev(50)]), E05).estadoKey).toBe("bien");
  });

  it("estado 'mejorar' cuando necesitas entre 3.0 y 4.0", () => {
    // acumulada 1.0 (2.0 × 50%), pendiente 50% → necesitas 4.0
    expect(calcularMateria(mat([ev(50, 2), ev(50)]), E05).estadoKey).toBe("mejorar");
  });

  it("estado 'riesgo' cuando necesitas entre 4.0 y 5.0", () => {
    // acumulada 0.5 (1.0 × 50%), pendiente 50% → necesitas 5.0
    expect(calcularMateria(mat([ev(50, 1), ev(50)]), E05).estadoKey).toBe("riesgo");
  });

  it("estado 'imposible' si ni con 5.0 en lo pendiente se llega", () => {
    expect(calcularMateria(mat([ev(50, 0.5), ev(50)]), E05).estadoKey).toBe("imposible");
  });

  it("'aprobada' en cuanto la acumulada iguala la mínima, aunque falten evaluaciones", () => {
    const r = calcularMateria(mat([ev(60, 5), ev(40)]), E05);
    expect(r.notaAcumulada).toBeCloseTo(3);
    expect(r.estadoKey).toBe("aprobada");
  });

  it("todo evaluado: aprobada si acumulada ≥ mínima, imposible si no", () => {
    expect(calcularMateria(mat([ev(50, 3), ev(50, 3)]), E05).estadoKey).toBe("aprobada");
    expect(calcularMateria(mat([ev(50, 2), ev(50, 2)]), E05).estadoKey).toBe("imposible");
  });

  it("respeta una nota mínima distinta de 3.0", () => {
    expect(calcularMateria(mat([ev(50, 3), ev(50, 3)], 3.5), E05).estadoKey).toBe("imposible");
    expect(calcularMateria(mat([ev(50, 4), ev(50, 4)], 3.5), E05).estadoKey).toBe("aprobada");
  });

  it("tolera la imprecisión de decimales en el borde", () => {
    // 0.1 + 0.2 ≠ 0.3 en coma flotante; el borde 3.0 no debe fallar por eso
    expect(calcularMateria(mat([ev(30, 3), ev(30, 3), ev(40, 3)]), E05).estadoKey).toBe("aprobada");
  });

  it("distribución: falta, completa y excedida", () => {
    expect(calcularMateria(mat([ev(30), ev(30)]), E05).distribucionMsg).toBe("Falta distribuir el 40%.");
    expect(calcularMateria(mat([ev(60), ev(40)]), E05).distribucionMsg).toBe("Distribución completa.");
    const r = calcularMateria(mat([ev(60), ev(60)]), E05);
    expect(r.distribucionOk).toBe(false);
    expect(r.distribucionMsg).toContain("supera el 100%");
  });

  it("una nota 0 cuenta como evaluada; la cadena vacía no", () => {
    const r = calcularMateria(mat([ev(50, 0), ev(50, "")]), E05);
    expect(r.porcentajeEvaluado).toBe(50);
  });

  it("no revienta con evaluaciones ausentes o mal formadas", () => {
    expect(() => calcularMateria({ notaMinima: 3 }, E05)).not.toThrow();
    expect(calcularMateria({ notaMinima: 3 }, E05).estadoKey).toBe("sin_datos");
  });
});

/* ============================================================
   Otras escalas: nada depende de un 0, un 5 o un 3 fijos
   ============================================================ */
const ESCALAS = {
  "0–5": { min: 0, max: 5, aprobacion: 3, decimales: 1 },
  "1–5": { min: 1, max: 5, aprobacion: 3, decimales: 1 },
  "0–10": { min: 0, max: 10, aprobacion: 6, decimales: 1 },
  "0–100": { min: 0, max: 100, aprobacion: 60, decimales: 0 },
  "1–7": { min: 1, max: 7, aprobacion: 4, decimales: 1 },
  "personalizada 2–12": { min: 2, max: 12, aprobacion: 8, decimales: 1 },
};
const matEn = (escala, evaluaciones, notaMinima = null) => ({ id: "m", nombre: "X", notaMinima, evaluaciones });

describe("calcularMateria: la misma situación da el mismo resultado en cualquier escala", () => {
  // Misma materia expresada en cada escala: cada nota y la nota para aprobar se llevan proporcionalmente.
  const aEscala = (valor, de, a) => a.min + ((valor - de.min) / (de.max - de.min)) * (a.max - a.min);
  const base = ESCALAS["0–5"];
  const equivalentes = ["0–5", "0–10", "0–100", "personalizada 2–12"]; // en estas, 3 de 5 ≈ aprobar (60 % del rango)
  const casos = [
    ["sin notas", [[50, ""], [50, ""]]],
    ["necesitas poco", [[50, 3], [50, ""]]],
    ["tienes que apretar", [[50, 2], [50, ""]]],
    ["situación exigente", [[50, 1], [50, ""]]],
    ["ya no se puede", [[60, 0.5], [40, ""]]],
    ["asegurada con lo que llevas", [[60, 5], [40, ""]]],
    ["terminada y aprobada", [[50, 4], [50, 3]]],
    ["terminada y reprobada", [[50, 2], [50, 2]]],
    ["tres cortes", [[30, 3.5], [30, ""], [40, ""]]],
    ["justo en el borde de aprobar", [[50, 3], [50, 3]]],
    ["notas en los extremos de la escala", [[25, 0], [25, 5], [50, ""]]],
  ];

  for (const nombre of equivalentes) {
    const destino = ESCALAS[nombre];
    for (const [descripcion, ev0] of casos) {
      it(`${nombre} · ${descripcion}`, () => {
        const original = calcularMateria(matEn(base, ev0.map(([p, n]) => ev(p, n))), base);
        const convertida = calcularMateria(
          matEn(destino, ev0.map(([p, n]) => ev(p, n === "" ? "" : aEscala(n, base, destino)))),
          { ...destino, aprobacion: aEscala(3, base, destino) },
        );
        expect(convertida.estadoKey).toBe(original.estadoKey);
        if (original.notaNecesaria !== null) {
          expect(convertida.notaNecesaria).toBeCloseTo(aEscala(original.notaNecesaria, base, destino), 9);
        } else {
          expect(convertida.notaNecesaria).toBeNull();
        }
        expect(convertida.porcentajeEvaluado).toBeCloseTo(original.porcentajeEvaluado, 9);
        // acumulada' = min' · evaluado + (rango' ÷ rango) · acumulada   (cada nota aporta su piso proporcional)
        const k = (destino.max - destino.min) / (base.max - base.min);
        expect(convertida.notaAcumulada).toBeCloseTo(destino.min * (original.porcentajeEvaluado / 100) + k * original.notaAcumulada, 9);
      });
    }
  }
});

describe("calcularMateria: el «piso» de la escala", () => {
  it("en 0–5, con 5.0 en la mitad aún no hay nada asegurado (lo pendiente podría aportar 0)", () => {
    expect(calcularMateria(matEn(null, [ev(50, 5), ev(50)]), ESCALAS["0–5"]).estadoKey).not.toBe("aprobada");
  });
  it("en 1–5, 5.0 en la mitad ya asegura 3.0: lo pendiente nunca aporta menos de 1.0", () => {
    const r = calcularMateria(matEn(null, [ev(50, 5), ev(50)]), ESCALAS["1–5"]);
    expect(r.notaMinimaPosible).toBeCloseTo(3.0);
    expect(r.estadoKey).toBe("aprobada");
  });
  it("en 1–5, un 1.0 en el 60 % ya hace imposible llegar a 3.0 (0.6 + 0.4×5 = 2.6)", () => {
    const r = calcularMateria(matEn(null, [ev(60, 1), ev(40)]), ESCALAS["1–5"]);
    expect(r.notaMaxima).toBeCloseTo(2.6);
    expect(r.estadoKey).toBe("imposible");
  });
  it("sin ninguna nota no se declara aprobada, aunque la nota para aprobar sea muy baja", () => {
    const e = { min: 1, max: 5, aprobacion: 1.1, decimales: 1 };
    const r = calcularMateria(matEn(null, [ev(50), ev(50)]), e);
    expect(r.estadoKey).toBe("bien");
    expect(r.notaNecesaria).toBeCloseTo(1.1);
  });
  it("expone la nota mínima y la máxima posibles", () => {
    const r = calcularMateria(matEn(null, [ev(50, 4), ev(50)]), ESCALAS["1–7"]);
    expect(r.notaAcumulada).toBeCloseTo(2);
    expect(r.notaMaxima).toBeCloseTo(2 + 0.5 * 7);
    expect(r.notaMinimaPosible).toBeCloseTo(2 + 0.5 * 1);
  });
});

describe("calcularMateria: estados con los cortes proporcionales en 1.0–5.0 (3.4 y 4.2)", () => {
  const e = ESCALAS["1–5"];
  // El peso pendiente es 50 %: necesaria = (3 − acumulada) ÷ 0.5
  const conNota = (nota) => calcularMateria(matEn(null, [ev(50, nota), ev(50)]), e);
  it.each([
    [2.6, 3.4, "bien"],    // justo en el corte de «vas bien»
    [2.5, 3.5, "mejorar"],
    [1.8, 4.2, "mejorar"], // justo en el corte de «necesitas mejorar»
    [1.7, 4.3, "riesgo"],
    [1.5, 4.5, "riesgo"],
    [4.8, 1.2, "bien"],    // el piso de 1.0 ya aporta 0.5: con 4.8 solo faltan 1.2
    [5.0, null, "aprobada"], // 2.5 + piso de 0.5 = 3.0: asegurada
  ])("nota %s en el 50 %% → necesitas %s → %s", (nota, necesaria, estado) => {
    const r = conNota(nota);
    expect(r.estadoKey).toBe(estado);
    if (necesaria !== null) expect(r.notaNecesaria).toBeCloseTo(necesaria, 9);
    else expect(r.notaNecesaria).toBeNull();
  });
});

describe("calcularMateria: escalas que no son 0–5", () => {
  it("0–100: aprobar con 60", () => {
    const e = ESCALAS["0–100"];
    expect(calcularMateria(matEn(null, [ev(50, 60), ev(50, 60)]), e).estadoKey).toBe("aprobada");
    expect(calcularMateria(matEn(null, [ev(50, 50), ev(50, 50)]), e).estadoKey).toBe("imposible");
    const r = calcularMateria(matEn(null, [ev(50, 70), ev(50)]), e);
    expect(r.notaAcumulada).toBeCloseTo(35);
    expect(r.notaNecesaria).toBeCloseTo(50); // (60 − 35) ÷ 0.5
    expect(r.estadoKey).toBe("bien");
  });
  it("0–100: la tolerancia del borde se adapta al rango (59.99 ≈ 60, 59.5 no)", () => {
    const e = ESCALAS["0–100"];
    expect(calcularMateria(matEn(null, [ev(100, 59.99)]), e).estadoKey).toBe("aprobada");
    expect(calcularMateria(matEn(null, [ev(100, 59.5)]), e).estadoKey).toBe("imposible");
  });
  it("0–10: aprobar con 6", () => {
    const e = ESCALAS["0–10"];
    expect(calcularMateria(matEn(null, [ev(40, 8), ev(60)]), e).notaNecesaria).toBeCloseTo((6 - 3.2) / 0.6);
  });
  it("1–7: aprobar con 4 y el máximo posible llega hasta 7", () => {
    const e = ESCALAS["1–7"];
    const r = calcularMateria(matEn(null, [ev(50, 5), ev(50)]), e);
    expect(r.notaMaxima).toBeCloseTo(2.5 + 3.5);
    expect(r.notaNecesaria).toBeCloseTo((4 - 2.5) / 0.5);
  });
  it("la nota mínima de la materia manda sobre la general, en cada escala", () => {
    for (const [nombre, e] of Object.entries(ESCALAS)) {
      const exigente = e.aprobacion + (e.max - e.aprobacion) / 2;
      const r = calcularMateria(matEn(null, [ev(100, e.aprobacion)], exigente), e);
      expect(r.notaMinima, nombre).toBe(exigente);
      expect(r.estadoKey, nombre).toBe("imposible"); // llegó a la general pero no a la suya
      expect(calcularMateria(matEn(null, [ev(100, e.aprobacion)], null), e).estadoKey, nombre).toBe("aprobada");
    }
  });
  it("sin nota mínima propia (null o ausente) usa la general de la escala", () => {
    const e = ESCALAS["0–10"];
    expect(calcularMateria(matEn(null, [ev(100, 6)], null), e).notaMinima).toBe(6);
    expect(calcularMateria({ evaluaciones: [ev(100, 6)] }, e).notaMinima).toBe(6);
  });
  it("una nota para aprobar propia de 0 NO es válida (aprobaría cualquiera): se señala, y no se confunde con «sin nota propia»", () => {
    const r = calcularMateria(matEn(null, [ev(100, 0)], 0), ESCALAS["0–5"]);
    expect(r.minimaFueraDeEscala).toBe(true);
    expect(r.estadoKey).toBe("revisar");
    expect(calcularMateria(matEn(null, [ev(100, 0)], null), ESCALAS["0–5"]).minimaFueraDeEscala).toBe(false); // null = usa la general
  });
  it("un 0.0 es una nota válida: cuenta en el cálculo y no pide revisar", () => {
    const r = calcularMateria(matEn(null, [ev(50, 0), ev(50, 4)]), ESCALAS["0–5"]);
    expect(r.fueraDeEscala).toEqual([]);
    expect(r.notaAcumulada).toBeCloseTo(2);
    expect(r.estadoKey).toBe("imposible"); // 2.0 y ya no queda nada por evaluar: la mínima era 3.0
  });
  it("los extremos de la escala son notas válidas", () => {
    for (const [nombre, e] of Object.entries(ESCALAS)) {
      const r = calcularMateria(matEn(null, [ev(50, e.min), ev(50, e.max)]), e);
      expect(r.fueraDeEscala, nombre).toEqual([]);
      expect(r.porcentajeEvaluado, nombre).toBe(100);
    }
  });
  it("sin escala NO calcula: falla con un error claro en vez de asumir una", () => {
    const m = matEn(null, [ev(50, 5), ev(50)]);
    expect(() => calcularMateria(m)).toThrow(/Falta la escala/);
    expect(() => calcularMateria(m, null)).toThrow(/Falta la escala/);
    expect(() => calcularMateria(m, { min: 5, max: 1, aprobacion: 3, decimales: 1 })).toThrow(/Falta la escala/); // incoherente
    expect(() => calcularMateria(m, { min: 1, max: 5 })).toThrow(/Falta la escala/); // incompleta
  });
});

describe("calcularMateria: notas que no caben en la escala (nunca se recortan)", () => {
  const e = ESCALAS["1–5"];

  it("un 0.0 en 1.0–5.0 se señala, se deja fuera del cálculo y pide revisar", () => {
    const r = calcularMateria(matEn(null, [ev(30, 0), ev(30, 4), ev(40)]), e);
    expect(r.fueraDeEscala).toEqual([{ id: expect.any(String), nombre: "e", nota: 0, porcentaje: 30 }]);
    expect(r.porcentajeEvaluado).toBe(30); // solo cuenta el 4
    expect(r.notaAcumulada).toBeCloseTo(1.2);
    expect(r.estadoKey).toBe("revisar");
    expect(r.notaNecesaria).toBeNull();
  });
  it("lo mismo con valores por encima del máximo y negativos", () => {
    for (const nota of [5.1, 6, 99, -3, 1000]) {
      const r = calcularMateria(matEn(null, [ev(50, nota), ev(50, 4)]), e);
      expect(r.fueraDeEscala.map((f) => f.nota), String(nota)).toEqual([nota]);
      expect(r.estadoKey, String(nota)).toBe("revisar");
    }
  });
  it("la misma nota 0.0 es perfectamente válida en 0.0–5.0", () => {
    const r = calcularMateria(matEn(null, [ev(30, 0), ev(30, 4), ev(40)]), ESCALAS["0–5"]);
    expect(r.fueraDeEscala).toEqual([]);
    expect(r.estadoKey).not.toBe("revisar");
    expect(r.porcentajeEvaluado).toBe(60);
  });
  it("una escala distinta cambia qué notas caben, sin tocar las notas", () => {
    const materia = matEn(null, [ev(50, 72), ev(50, 85)]);
    const copia = JSON.parse(JSON.stringify(materia));
    expect(calcularMateria(materia, ESCALAS["0–100"]).fueraDeEscala).toEqual([]);
    expect(calcularMateria(materia, ESCALAS["1–5"]).fueraDeEscala).toHaveLength(2);
    expect(materia).toEqual(copia);
  });
  it("una nota mínima propia fuera de la escala también pide revisar", () => {
    for (const minima of [0.5, 1, 6, -1, 99, 0]) {
      const r = calcularMateria(matEn(null, [ev(50, 4), ev(50)], minima), e);
      expect(r.minimaFueraDeEscala, String(minima)).toBe(true);
      expect(r.estadoKey, String(minima)).toBe("revisar");
    }
    expect(calcularMateria(matEn(null, [ev(50, 4), ev(50)], 1.5), e).minimaFueraDeEscala).toBe(false);
    expect(calcularMateria(matEn(null, [ev(50, 4), ev(50)], 5), e).minimaFueraDeEscala).toBe(false);
  });
  it("una materia sin evaluaciones pero con nota mínima fuera de la escala también pide revisar", () => {
    expect(calcularMateria(matEn(null, [], 99), e).estadoKey).toBe("revisar");
  });
  it("las notas escritas como texto se interpretan; las no numéricas se ignoran", () => {
    const r = calcularMateria(matEn(null, [ev(50, "4"), ev(50, "abc")]), e);
    expect(r.porcentajeEvaluado).toBe(50);
    expect(r.fueraDeEscala).toEqual([]);
  });
  it("el estado «revisar» nunca aparece cuando todo cabe", () => {
    for (const [nombre, esc] of Object.entries(ESCALAS)) {
      const r = calcularMateria(matEn(null, [ev(50, esc.max), ev(50, esc.min)]), esc);
      expect(r.estadoKey, nombre).not.toBe("revisar");
    }
  });
});

describe("calcularMateria: casos límite", () => {
  it("el resultado no depende de que clasificarNecesaria y calcularMateria estén de acuerdo en el borde", () => {
    for (const [nombre, e] of Object.entries(ESCALAS)) {
      const r = calcularMateria(matEn(null, [ev(50, e.min + (e.aprobacion - e.min) * 0.5), ev(50)]), e);
      if (r.notaNecesaria !== null) expect(r.estadoKey, nombre).toBe(clasificarNecesaria(r.notaNecesaria, e));
    }
  });
  it("porcentajes que suman menos o más de 100 no rompen el cálculo", () => {
    const e = ESCALAS["1–5"];
    expect(() => calcularMateria(matEn(null, [ev(30, 4), ev(30, 4)]), e)).not.toThrow();
    expect(() => calcularMateria(matEn(null, [ev(80, 4), ev(80, 4)]), e)).not.toThrow();
  });
  it("evaluaciones con porcentaje 0 o vacío no cuentan", () => {
    const r = calcularMateria(matEn(null, [ev(0, 4), ev(100, 3)]), ESCALAS["1–5"]);
    expect(r.notaAcumulada).toBeCloseTo(3);
  });
  it("no modifica la materia que recibe", () => {
    const m = matEn(null, [ev(50, 0), ev(50, 4)]);
    const copia = JSON.parse(JSON.stringify(m));
    calcularMateria(m, ESCALAS["1–5"]);
    expect(m).toEqual(copia);
  });
  it("formatearPorcentaje conserva decimales pequeños y limpia ruido binario", () => {
    expect(formatearPorcentaje(0)).toBe("0");
    expect(formatearPorcentaje(40)).toBe("40");
    expect(formatearPorcentaje(0.4)).toBe("0.4");
    expect(formatearPorcentaje(100 - 99.6)).toBe("0.4");
    expect(formatearPorcentaje(0.05)).toBe("0.05");
    expect(formatearPorcentaje(0.004)).toBe("<0.01");
    expect(formatearPorcentaje(100.4)).toBe("100.4");
    expect(formatearPorcentaje(66.66666666666667)).toBe("66.67");
  });
  it("distribuciones con decimales (< 100%, = 100% y > 100%) generan mensajes precisos", () => {
    const faltaPequeno = calcularMateria(mat([ev(99.6, 4)]), E05);
    expect(faltaPequeno.distribucionOk).toBe(false);
    expect(faltaPequeno.distribucionMsg).toBe("Falta distribuir el 0.4%.");
    expect(faltaPequeno.porcentajePendiente).toBeCloseTo(0.4);

    const completaFloat = calcularMateria(mat([ev(10.1, 3), ev(20.2, 3), ev(69.7, 3)]), E05);
    expect(completaFloat.distribucionOk).toBe(true);
    expect(completaFloat.distribucionMsg).toBe("Distribución completa.");

    const excesoDecimal = calcularMateria(mat([ev(60, 4), ev(40.4, "")]), E05);
    expect(excesoDecimal.distribucionOk).toBe(false);
    expect(excesoDecimal.distribucionExcedida).toBe(true);
    expect(excesoDecimal.distribucionMsg).toBe("La distribución supera el 100% (lleva 100.4%). Corrige los porcentajes para consultar una proyección confiable.");
    expect(excesoDecimal.estadoKey).toBe("revisar_porcentajes");
    expect(excesoDecimal.notaNecesaria).toBeNull();

    const excesoTotal = calcularMateria(mat([ev(60, 4), ev(60, "")]), E05);
    expect(excesoTotal.distribucionOk).toBe(false);
    expect(excesoTotal.distribucionExcedida).toBe(true);
    expect(excesoTotal.distribucionMsg).toBe("La distribución supera el 100% (lleva 120%). Corrige los porcentajes para consultar una proyección confiable.");
    expect(excesoTotal.estadoKey).toBe("revisar_porcentajes");
    expect(excesoTotal.notaNecesaria).toBeNull();
    expect(excesoTotal.porcentajePendiente).toBe(40); // contrato sin modificar
  });
  it("distribución > 100%: tolerancia, < 100%, todas calificadas y coexistencia con notas fuera de escala", () => {
    // Diferencia dentro de TOL_PORCENTAJE (1e-6): sigue siendo válida
    const dentroTolerancia = calcularMateria(mat([ev(60, 4), ev(40 + 5e-7, "")]), E05);
    expect(dentroTolerancia.distribucionExcedida).toBe(false);
    expect(dentroTolerancia.distribucionOk).toBe(true);
    expect(dentroTolerancia.distribucionMsg).toBe("Distribución completa.");
    expect(dentroTolerancia.notaNecesaria).toBeCloseTo(1.5);

    // Inferior al 100%: NO bloquea cálculos
    const inferior = calcularMateria(mat([ev(60, 4), ev(20, "")]), E05);
    expect(inferior.distribucionExcedida).toBe(false);
    expect(inferior.distribucionOk).toBe(false);
    expect(inferior.estadoKey).toBe("bien");
    expect(inferior.notaNecesaria).toBeCloseTo(1.5);

    // Todas calificadas con distribución > 100%: NO se marca como aprobada ni imposible
    const todasCalificadas = calcularMateria(mat([ev(60, 4), ev(60, 4)]), E05);
    expect(todasCalificadas.distribucionExcedida).toBe(true);
    expect(todasCalificadas.estadoKey).toBe("revisar_porcentajes");
    expect(todasCalificadas.notaNecesaria).toBeNull();

    // Coexistencia con nota fuera de escala: conserva estado «revisar» y distribucionExcedida = true
    const ambosProblemas = calcularMateria(mat([ev(60, 9), ev(60, "")]), E05);
    expect(ambosProblemas.estadoKey).toBe("revisar");
    expect(ambosProblemas.distribucionExcedida).toBe(true);
    expect(ambosProblemas.notaNecesaria).toBeNull();
  });
});
