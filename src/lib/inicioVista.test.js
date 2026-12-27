import { describe, it, expect } from "vitest";
import { saludoPorHora, resumenAgenda, agruparPorDia, fraseResumen, cuandoRelativo, ordenarPorAtencion, datoDestacado, actividades } from "./inicioVista.js";
import { calcularMateria } from "./calculos.js";
import { ESCALA_PREDETERMINADA, FORMATO_PREDETERMINADO, crearFormateador } from "./escala.js";

const E05 = ESCALA_PREDETERMINADA;
const F05 = crearFormateador({ escala: E05, formato: FORMATO_PREDETERMINADO });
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

describe("eventos completados en el resumen", () => {
  const hecho = (id, fecha, hora = "") => ({ ...ev(id, fecha, hora), completado: true });
  it("siguen en la lista pero atenuados al final de su día, y no cuentan como pendientes", () => {
    const r = resumenAgenda([hecho("h1", HOY, "07:00"), ev("p1", HOY, "15:00"), ev("p2", "2026-12-06")], HOY);
    expect(r.hoy.map((x) => x.id)).toEqual(["p1", "h1"]); // pendiente primero aunque sea más tarde
    expect(r.pendientesHoy).toBe(1);
    expect(r.completadasHoy).toBe(1);
    expect(r.pendientesSemana).toBe(2);
    expect(r.semana).toHaveLength(3);
  });
  it("«siguiente» ignora lo ya completado", () => {
    const r = resumenAgenda([hecho("a", "2026-12-20"), ev("b", "2026-12-25")], HOY);
    expect(r.siguiente.id).toBe("b");
  });
  it("frases: hoy cumplido, semana al día y mezcla", () => {
    expect(fraseResumen(resumenAgenda([hecho("a", HOY)], HOY))).toBe("¡Hoy ya cumpliste todo!");
    expect(fraseResumen(resumenAgenda([hecho("a", HOY), ev("b", "2026-12-07")], HOY))).toBe("¡Hoy ya cumpliste todo! Más adelante tienes 1 actividad esta semana.");
    expect(fraseResumen(resumenAgenda([hecho("a", "2026-12-06"), hecho("b", "2026-12-07")], HOY))).toBe("¡Estás al día! Completaste todo lo de esta semana.");
    expect(fraseResumen(resumenAgenda([hecho("a", HOY), ev("b", HOY, "20:00")], HOY))).toBe("Hoy tienes 1 actividad.");
  });
  it("un evento completado de hace tiempo no cambia nada", () => {
    expect(fraseResumen(resumenAgenda([hecho("a", "2026-12-01")], HOY))).toContain("adelantarte");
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
  ], E05).map((m) => m.nombre);
  it("lo urgente primero y las materias sin evaluaciones al final", () => {
    expect(lista).toEqual(["Imposible", "Riesgo", "Bien", "Aprobada", "Vacía"]);
  });
  it("las materias con notas por revisar van primero (antes que las que no se pueden aprobar)", () => {
    const e15 = { min: 1, max: 5, aprobacion: 3, decimales: 1 };
    const orden = ordenarPorAtencion([mat("Imposible", [e(60, 1), e(40)]), mat("Con un 0", [e(50, 0), e(50, 4)]), mat("Bien", [e(50, 4), e(50)])], e15).map((m) => m.nombre);
    expect(orden).toEqual(["Con un 0", "Imposible", "Bien"]);
  });
});

describe("datoDestacado", () => {
  it("muestra lo más útil según el estado", () => {
    expect(datoDestacado(calcularMateria(mat("a", [e(30, 3.5), e(30), e(40)]), E05), F05)).toEqual({ etiqueta: "Necesitas", valor: "2.79" });
    expect(datoDestacado(calcularMateria(mat("a", [e(50, 0.5), e(50)]), E05), F05)).toEqual({ etiqueta: "Máximo", valor: "2.75" });
    expect(datoDestacado(calcularMateria(mat("a", [e(70, 4.5), e(30)]), E05), F05)).toEqual({ etiqueta: "Acumulada", valor: "3.15" });
    expect(datoDestacado(calcularMateria(mat("a", []), E05), F05)).toEqual({ etiqueta: "Sin notas", valor: "—" });
  });
  it("con notas por revisar muestra cuántas, y respeta el formato de la escala", () => {
    const e15 = { min: 1, max: 5, aprobacion: 3, decimales: 1 };
    const f = crearFormateador({ escala: e15, formato: { separador: ",", mostrarEscala: true } });
    expect(datoDestacado(calcularMateria(mat("a", [e(30, 0), e(30, 99), e(40)]), e15), f)).toEqual({ etiqueta: "Por revisar", valor: "2" });
    expect(datoDestacado(calcularMateria(mat("a", [e(50, 2), e(50)]), e15), f)).toEqual({ etiqueta: "Necesitas", valor: "4,00 / 5" });
  });
  it("con distribución > 100% muestra el total de porcentajes y la prioriza arriba", () => {
    const excedida = mat("Excedida", [e(60, 4), e(60)]);
    expect(datoDestacado(calcularMateria(excedida, E05), F05)).toEqual({ etiqueta: "Porcentajes", valor: "120%" });
    const orden = ordenarPorAtencion([mat("Bien", [e(50, 4), e(50)]), excedida], E05).map((m) => m.nombre);
    expect(orden).toEqual(["Excedida", "Bien"]);
  });
});
