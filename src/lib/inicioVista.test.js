import { describe, it, expect } from "vitest";
import { saludoPorHora, resumenAgenda, agruparPorDia, fraseResumen, cuandoRelativo, ordenarPorAtencion, datoDestacado, actividades } from "./inicioVista.js";
import { calcularMateria } from "./calculos.js";
import { fechaConDia, etiquetaDia } from "./fechas.js";

const HOY = "2026-12-04"; // viernes
const ev = (id, fecha, hora = "", titulo = id) => ({ id, titulo, fecha, hora, tipo: "Examen", prioridad: "Alta", descripcion: "" });
const mat = (nombre, evaluaciones, notaMinima = 3) => ({ id: nombre, nombre, notaMinima, evaluaciones });
const e = (porcentaje, nota = "") => ({ id: Math.random().toString(), nombre: "e", porcentaje, nota });

describe("saludoPorHora", () => {
  it("cubre toda la jornada", () => {
    expect(saludoPorHora(5)).toBe("Buenos días");
    expect(saludoPorHora(11)).toBe("Buenos días");
    expect(saludoPorHora(12)).toBe("Buenas tardes");
    expect(saludoPorHora(18)).toBe("Buenas tardes");
    expect(saludoPorHora(19)).toBe("Buenas noches");
    expect(saludoPorHora(0)).toBe("Buenas noches");
    expect(saludoPorHora(4)).toBe("Buenas noches");
  });
});

describe("resumenAgenda", () => {
  const eventos = [
    ev("pasado", "2026-12-01"), ev("manana", "2026-12-05"), ev("hoy2", HOY, "16:00"), ev("hoy1", HOY, "08:00"),
    ev("dia6", "2026-12-10"), ev("dia7", "2026-12-11"), ev("lejos", "2026-12-30"),
  ];
  const r = resumenAgenda(eventos, HOY);
  it("separa hoy y semana, ordenados, sin pasados", () => {
    expect(r.hoy.map((x) => x.id)).toEqual(["hoy1", "hoy2"]);
    expect(r.semana.map((x) => x.id)).toEqual(["hoy1", "hoy2", "manana", "dia6"]);
  });
  it("la ventana son 7 días: el día 7 queda fuera y pasa a ser «siguiente» (con el más cercano)", () => {
    expect(r.semana.some((x) => x.id === "dia7")).toBe(false);
    expect(r.siguiente.id).toBe("dia7");
  });
  it("sin eventos: nada que mostrar", () => {
    const vacio = resumenAgenda([], HOY);
    expect(vacio.semana).toEqual([]);
    expect(vacio.siguiente).toBeNull();
    expect(vacio.hayEventos).toBe(false);
  });
  it("agruparPorDia respeta el orden", () => {
    expect(agruparPorDia(r.semana).map(([f, l]) => [f, l.length])).toEqual([[HOY, 2], ["2026-12-05", 1], ["2026-12-10", 1]]);
  });
});

describe("fraseResumen", () => {
  it("hoy con actividades (singular/plural y 'más en los próximos días')", () => {
    expect(fraseResumen(resumenAgenda([ev("a", HOY)], HOY))).toBe("Hoy tienes 1 actividad.");
    expect(fraseResumen(resumenAgenda([ev("a", HOY), ev("b", HOY), ev("c", "2026-12-06")], HOY))).toBe("Hoy tienes 2 actividades y 1 más en los próximos días.");
  });
  it("hoy libre pero con semana", () => {
    expect(fraseResumen(resumenAgenda([ev("a", "2026-12-06"), ev("b", "2026-12-07")], HOY))).toBe("Hoy estás libre; en los próximos 7 días tienes 2 actividades.");
  });
  it("semana tranquila, todo pasado y sin nada", () => {
    expect(fraseResumen(resumenAgenda([ev("a", "2026-12-30")], HOY))).toContain("Semana tranquila");
    expect(fraseResumen(resumenAgenda([ev("a", "2026-12-01")], HOY))).toContain("adelantarte");
    expect(fraseResumen(resumenAgenda([], HOY))).toBe("Todo listo para empezar el semestre.");
  });
  it("actividades()", () => {
    expect(actividades(1)).toBe("1 actividad");
    expect(actividades(3)).toBe("3 actividades");
  });
});

describe("cuandoRelativo y fechas", () => {
  it("Hoy / Mañana / En N días", () => {
    expect(cuandoRelativo(HOY, HOY)).toBe("Hoy");
    expect(cuandoRelativo("2026-12-05", HOY)).toBe("Mañana");
    expect(cuandoRelativo("2026-12-09", HOY)).toBe("En 5 días");
  });
  it("fechaConDia y etiquetaDia", () => {
    expect(fechaConDia("2026-12-04")).toBe("viernes, 4 de diciembre");
    expect(etiquetaDia("2026-12-04", HOY)).toBe("Hoy");
  });
});

describe("ordenarPorAtencion", () => {
  const lista = ordenarPorAtencion([
    mat("Vacía", []),
    mat("Aprobada", [e(70, 4.5), e(30)]),
    mat("Bien", [e(30, 3.5), e(30), e(40)]),
    mat("Riesgo", [e(50, 1.5), e(50)]),
    mat("Imposible", [e(50, 0.5), e(50)]),
  ]).map((m) => m.nombre);
  it("lo urgente primero y las materias sin evaluaciones al final", () => {
    expect(lista).toEqual(["Imposible", "Riesgo", "Bien", "Aprobada", "Vacía"]);
  });
});

describe("datoDestacado", () => {
  it("muestra lo más útil según el estado", () => {
    expect(datoDestacado(calcularMateria(mat("a", [e(30, 3.5), e(30), e(40)])))).toEqual({ etiqueta: "Necesitas", valor: "2.79" });
    expect(datoDestacado(calcularMateria(mat("a", [e(50, 0.5), e(50)])))).toEqual({ etiqueta: "Máximo", valor: "2.75" });
    expect(datoDestacado(calcularMateria(mat("a", [e(70, 4.5), e(30)])))).toEqual({ etiqueta: "Acumulada", valor: "3.15" });
    expect(datoDestacado(calcularMateria(mat("a", [])))).toEqual({ etiqueta: "Sin notas", valor: "—" });
  });
});
