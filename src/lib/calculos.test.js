import { describe, it, expect } from "vitest";
import { calcularMateria } from "./calculos.js";

const mat = (evaluaciones, notaMinima = 3.0) => ({ id: "m", nombre: "X", notaMinima, evaluaciones });
const ev = (porcentaje, nota = "") => ({ id: Math.random().toString(), nombre: "e", porcentaje, nota });

describe("calcularMateria", () => {
  it("sin evaluaciones: estado sin_datos y sin mensaje de distribución", () => {
    const r = calcularMateria(mat([]));
    expect(r.estadoKey).toBe("sin_datos");
    expect(r.distribucionMsg).toBeNull();
    expect(r.notaNecesaria).toBeNull();
  });

  it("calcula acumulada, evaluado y pendiente", () => {
    const r = calcularMateria(mat([ev(30, 3.5), ev(30), ev(40)]));
    expect(r.notaAcumulada).toBeCloseTo(1.05);
    expect(r.porcentajeEvaluado).toBe(30);
    expect(r.porcentajePendiente).toBe(70);
    expect(r.porcentajeTotal).toBe(100);
    expect(r.distribucionOk).toBe(true);
  });

  it("nota necesaria = (mínima − acumulada) ÷ (pendiente ÷ 100)", () => {
    const r = calcularMateria(mat([ev(30, 3.5), ev(30), ev(40)]));
    expect(r.notaNecesaria).toBeCloseTo((3 - 1.05) / 0.7);
  });

  it("estado 'bien' cuando necesitas ≤ 3.0", () => {
    // acumulada 1.5, pendiente 50% → necesitas 3.0
    expect(calcularMateria(mat([ev(50, 3), ev(50)])).estadoKey).toBe("bien");
  });

  it("estado 'mejorar' cuando necesitas entre 3.0 y 4.0", () => {
    // acumulada 1.0 (2.0 × 50%), pendiente 50% → necesitas 4.0
    expect(calcularMateria(mat([ev(50, 2), ev(50)])).estadoKey).toBe("mejorar");
  });

  it("estado 'riesgo' cuando necesitas entre 4.0 y 5.0", () => {
    // acumulada 0.5 (1.0 × 50%), pendiente 50% → necesitas 5.0
    expect(calcularMateria(mat([ev(50, 1), ev(50)])).estadoKey).toBe("riesgo");
  });

  it("estado 'imposible' si ni con 5.0 en lo pendiente se llega", () => {
    expect(calcularMateria(mat([ev(50, 0.5), ev(50)])).estadoKey).toBe("imposible");
  });

  it("'aprobada' en cuanto la acumulada iguala la mínima, aunque falten evaluaciones", () => {
    const r = calcularMateria(mat([ev(60, 5), ev(40)]));
    expect(r.notaAcumulada).toBeCloseTo(3);
    expect(r.estadoKey).toBe("aprobada");
  });

  it("todo evaluado: aprobada si acumulada ≥ mínima, imposible si no", () => {
    expect(calcularMateria(mat([ev(50, 3), ev(50, 3)])).estadoKey).toBe("aprobada");
    expect(calcularMateria(mat([ev(50, 2), ev(50, 2)])).estadoKey).toBe("imposible");
  });

  it("respeta una nota mínima distinta de 3.0", () => {
    expect(calcularMateria(mat([ev(50, 3), ev(50, 3)], 3.5)).estadoKey).toBe("imposible");
    expect(calcularMateria(mat([ev(50, 4), ev(50, 4)], 3.5)).estadoKey).toBe("aprobada");
  });

  it("tolera la imprecisión de decimales en el borde", () => {
    // 0.1 + 0.2 ≠ 0.3 en coma flotante; el borde 3.0 no debe fallar por eso
    expect(calcularMateria(mat([ev(30, 3), ev(30, 3), ev(40, 3)])).estadoKey).toBe("aprobada");
  });

  it("distribución: falta, completa y excedida", () => {
    expect(calcularMateria(mat([ev(30), ev(30)])).distribucionMsg).toBe("Falta distribuir el 40%.");
    expect(calcularMateria(mat([ev(60), ev(40)])).distribucionMsg).toBe("Distribución completa.");
    const r = calcularMateria(mat([ev(60), ev(60)]));
    expect(r.distribucionOk).toBe(false);
    expect(r.distribucionMsg).toContain("supera el 100%");
  });

  it("una nota 0 cuenta como evaluada; la cadena vacía no", () => {
    const r = calcularMateria(mat([ev(50, 0), ev(50, "")]));
    expect(r.porcentajeEvaluado).toBe(50);
  });

  it("no revienta con evaluaciones ausentes o mal formadas", () => {
    expect(() => calcularMateria({ notaMinima: 3 })).not.toThrow();
    expect(calcularMateria({ notaMinima: 3 }).estadoKey).toBe("sin_datos");
  });
});
