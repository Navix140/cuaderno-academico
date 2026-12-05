import { describe, it, expect } from "vitest";
import { calcularMateria } from "./calculos.js";
import { mensajeMateria, proyeccion, notaInicialSimulador, posicionEnEscala, segmentosEvaluaciones } from "./materiaVista.js";

const mat = (evaluaciones, notaMinima = 3.0) => ({ id: "m", nombre: "X", notaMinima, evaluaciones });
const ev = (porcentaje, nota = "", nombre = "e") => ({ id: nombre + porcentaje, nombre, porcentaje, nota });
const msg = (m) => mensajeMateria(m, calcularMateria(m));

describe("notaMaxima", () => {
  it("es lo acumulado más 5.0 en todo lo pendiente", () => {
    expect(calcularMateria(mat([ev(50, 2), ev(50)])).notaMaxima).toBeCloseTo(1 + 2.5);
  });
  it("sin evaluaciones es 5.0 y con todo calificado es la acumulada", () => {
    expect(calcularMateria(mat([])).notaMaxima).toBe(5);
    expect(calcularMateria(mat([ev(50, 4), ev(50, 2)])).notaMaxima).toBeCloseTo(3);
  });
});

describe("mensajeMateria", () => {
  it("materia vacía: invita a agregar evaluaciones", () => {
    const r = msg(mat([]));
    expect(r.tono).toBe("neutro");
    expect(r.detalle).toContain("Agrega tus evaluaciones");
  });
  it("vas bien: dice cuánto necesitas, en qué porcentaje y la mínima", () => {
    const r = msg(mat([ev(30, 3.5), ev(30), ev(40)]));
    expect(r.tono).toBe("ok");
    expect(r.titulo).toBe("Vas bien");
    expect(r.detalle).toBe("Necesitas 2.79 en el 70% que falta para llegar a 3.0.");
  });
  it("mejorar y riesgo usan tonos distintos; riesgo da ánimo", () => {
    expect(msg(mat([ev(50, 2), ev(50)])).tono).toBe("atencion");
    const r = msg(mat([ev(50, 1.5), ev(50)]));
    expect(r.tono).toBe("riesgo");
    expect(r.titulo).toBe("Exigente, pero se puede");
  });
  it("aprobada con pendiente vs materia terminada", () => {
    expect(msg(mat([ev(60, 5), ev(40)])).titulo).toBe("¡Ya aseguraste la nota mínima!");
    expect(msg(mat([ev(50, 3), ev(50, 3)])).titulo).toBe("¡Materia aprobada!");
  });
  it("imposible: dice el máximo alcanzable; ya terminada: cierra sin dramatismo", () => {
    const r = msg(mat([ev(50, 0.5), ev(50)]));
    expect(r.titulo).toBe("Aprobar ya no es posible");
    expect(r.detalle).toBe("Ni con 5.0 en el 50% que falta llegarías a 2.75 (la mínima es 3.0).");
    expect(msg(mat([ev(50, 2), ev(50, 2)])).titulo).toBe("La materia terminó");
  });
});

describe("simulador", () => {
  it("proyección: nota final y cuánto falta", () => {
    const calc = calcularMateria(mat([ev(50, 2), ev(50)]));
    const a = proyeccion(calc, 3, 4);
    expect(a.final).toBeCloseTo(3);
    expect(a.aprueba).toBe(true);
    const b = proyeccion(calc, 3, 3);
    expect(b.final).toBeCloseTo(2.5);
    expect(b.aprueba).toBe(false);
    expect(b.falta).toBeCloseTo(0.5);
  });
  it("arranca en la nota necesaria redondeada hacia arriba; sin necesidad usa la mínima", () => {
    expect(notaInicialSimulador(calcularMateria(mat([ev(30, 3.5), ev(30), ev(40)])), 3)).toBe(2.8);
    expect(notaInicialSimulador(calcularMateria(mat([ev(50, 3), ev(50)])), 3)).toBe(3);
    expect(notaInicialSimulador(calcularMateria(mat([ev(60, 5), ev(40)])), 3)).toBe(3);
  });
  it("si aprobar ya no es posible, arranca en 5.0 (lo mejor que aún se puede lograr)", () => {
    expect(notaInicialSimulador(calcularMateria(mat([ev(50, 0.5), ev(50)])), 3)).toBe(5);
  });
  it("posición en la escala 0–5 se recorta a [0, 100]", () => {
    expect(posicionEnEscala(2.5)).toBe(50);
    expect(posicionEnEscala(9)).toBe(100);
    expect(posicionEnEscala(-1)).toBe(0);
  });
});

describe("segmentosEvaluaciones", () => {
  it("el ancho es proporcional al porcentaje y deja el resto sin repartir", () => {
    const r = segmentosEvaluaciones(mat([ev(30, 3.5, "a"), ev(30, "", "b")]));
    expect(r.segmentos.map((s) => s.ancho)).toEqual([30, 30]);
    expect(r.sinRepartirPorcentaje).toBe(40);
    expect(r.sinRepartir).toBe(40);
    expect(r.segmentos[0].nota).toBe(3.5);
    expect(r.segmentos[1].nota).toBeNull();
  });
  it("si se pasa de 100 se escala para que quepa y no hay resto", () => {
    const r = segmentosEvaluaciones(mat([ev(80, "", "a"), ev(40, "", "b")]));
    expect(r.segmentos[0].ancho + r.segmentos[1].ancho).toBeCloseTo(100);
    expect(r.sinRepartir).toBe(0);
  });
  it("las evaluaciones de 0% no ocupan espacio y la nota 0 no es 'sin nota'", () => {
    const r = segmentosEvaluaciones(mat([ev(0, "", "a"), ev(100, 0, "b")]));
    expect(r.segmentos).toHaveLength(1);
    expect(r.segmentos[0].nota).toBe(0);
  });
});
