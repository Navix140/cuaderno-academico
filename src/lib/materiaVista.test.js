import { describe, it, expect } from "vitest";
import { calcularMateria } from "./calculos.js";
import { ESCALA_PREDETERMINADA, FORMATO_PREDETERMINADO, crearFormateador } from "./escala.js";
import { mensajeMateria, proyeccion, notaInicialSimulador, segmentosEvaluaciones } from "./materiaVista.js";

// Las pruebas originales (nacidas con la escala 0–5) se conservan con esa escala dicha explícitamente.
const E05 = ESCALA_PREDETERMINADA;
const F05 = crearFormateador({ escala: E05, formato: FORMATO_PREDETERMINADO });

const mat = (evaluaciones, notaMinima = 3.0) => ({ id: "m", nombre: "X", notaMinima, evaluaciones });
const ev = (porcentaje, nota = "", nombre = "e") => ({ id: nombre + porcentaje, nombre, porcentaje, nota });
const msg = (m) => mensajeMateria(m, calcularMateria(m, E05), F05);

describe("notaMaxima", () => {
  it("es lo acumulado más 5.0 en todo lo pendiente", () => {
    expect(calcularMateria(mat([ev(50, 2), ev(50)]), E05).notaMaxima).toBeCloseTo(1 + 2.5);
  });
  it("sin evaluaciones es 5.0 y con todo calificado es la acumulada", () => {
    expect(calcularMateria(mat([]), E05).notaMaxima).toBe(5);
    expect(calcularMateria(mat([ev(50, 4), ev(50, 2)]), E05).notaMaxima).toBeCloseTo(3);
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
    expect(r.detalle).toBe("Aun sacando 5.0 en el 50% que falta, alcanzarías como máximo 2.75 (la mínima es 3.0).");
    expect(msg(mat([ev(50, 2), ev(50, 2)])).titulo).toBe("La materia terminó");
  });
});

describe("simulador", () => {
  it("proyección: nota final y cuánto falta", () => {
    const calc = calcularMateria(mat([ev(50, 2), ev(50)]), E05);
    const a = proyeccion(calc, 3, 4, E05);
    expect(a.final).toBeCloseTo(3);
    expect(a.aprueba).toBe(true);
    const b = proyeccion(calc, 3, 3, E05);
    expect(b.final).toBeCloseTo(2.5);
    expect(b.aprueba).toBe(false);
    expect(b.falta).toBeCloseTo(0.5);
  });
  it("arranca en la nota necesaria redondeada hacia arriba; sin necesidad usa la mínima", () => {
    expect(notaInicialSimulador(calcularMateria(mat([ev(30, 3.5), ev(30), ev(40)]), E05), 3, E05)).toBe(2.8);
    expect(notaInicialSimulador(calcularMateria(mat([ev(50, 3), ev(50)]), E05), 3, E05)).toBe(3);
    expect(notaInicialSimulador(calcularMateria(mat([ev(60, 5), ev(40)]), E05), 3, E05)).toBe(3);
  });
  it("si aprobar ya no es posible, arranca en 5.0 (lo mejor que aún se puede lograr)", () => {
    expect(notaInicialSimulador(calcularMateria(mat([ev(50, 0.5), ev(50)]), E05), 3, E05)).toBe(5);
  });
});

describe("estado «revisar» y otras escalas", () => {
  const E15 = { min: 1, max: 5, aprobacion: 3, decimales: 1 };
  const F15 = crearFormateador({ escala: E15, formato: FORMATO_PREDETERMINADO });
  const m15 = (ev0, minima = null) => ({ id: "m", nombre: "X", notaMinima: minima, evaluaciones: ev0 });
  const msg15 = (m, fmt = F15, escala = E15) => mensajeMateria(m, calcularMateria(m, escala), fmt);

  it("una nota fuera de la escala pide revisar, dice cuántas y que no se tocó", () => {
    const r = msg15(m15([ev(50, 0, "a"), ev(50, 4, "b")]));
    expect(r.tono).toBe("atencion");
    expect(r.titulo).toBe("Revisa tus notas");
    expect(r.detalle).toBe("Hay una nota fuera de la escala 1.0–5.0: no la conté en el cálculo ni la cambié. Corrígela para ver tu estado real.");
  });
  it("varias notas fuera: plural", () => {
    const r = msg15(m15([ev(30, 0, "a"), ev(30, 99, "b"), ev(40, 4, "c")]));
    expect(r.detalle).toBe("Hay 2 notas fuera de la escala 1.0–5.0: no las conté en el cálculo ni las cambié. Corrígelas para ver tu estado real.");
  });
  it("una nota para aprobar propia igual o menor que la mínima de la escala se explica", () => {
    expect(msg15(m15([ev(50, 4, "a")], 0.5)).detalle).toContain("La nota para aprobar de esta materia (0.5) debe ser mayor que la mínima de la escala (1.0).");
    expect(msg15(m15([ev(50, 4, "a")], 1)).detalle).toContain("(1.0) debe ser mayor que la mínima de la escala (1.0).");
    const f05 = crearFormateador({ escala: E05, formato: FORMATO_PREDETERMINADO });
    expect(mensajeMateria(m15([ev(50, 4, "a")], 0), calcularMateria(m15([ev(50, 4, "a")], 0), E05), f05).detalle).toContain("(0.0) debe ser mayor que la mínima de la escala (0.0).");
  });
  it("una nota mínima propia por encima del máximo se explica como fuera de la escala", () => {
    expect(msg15(m15([ev(50, 4, "a")], 6)).detalle).toContain("La nota mínima de esta materia (6.0) está fuera de la escala 1.0–5.0.");
  });
  it("también con la materia vacía", () => {
    expect(msg15(m15([], 99)).titulo).toBe("Revisa tus notas");
  });
  it("en 1.0–5.0 «ya aseguraste» explica el piso: lo mínimo que puedes terminar sacando", () => {
    const r = msg15(m15([ev(50, 5, "a"), ev(50, "", "b")]));
    expect(r.titulo).toBe("¡Ya aseguraste la nota mínima!");
    expect(r.detalle).toBe("Con lo que llevas, aun sacando lo mínimo en lo que falta terminas en 3.00 o más, y la mínima es 3.0. Lo que falta solo suma.");
  });
  it("los textos usan el máximo, el separador y el «/ 5» de la configuración", () => {
    const f = crearFormateador({ escala: { min: 0, max: 100, aprobacion: 60, decimales: 0 }, formato: { separador: ",", mostrarEscala: true } });
    const e = { min: 0, max: 100, aprobacion: 60, decimales: 0 };
    const justo = mensajeMateria(m15([ev(50, 20, "a"), ev(50, "", "b")]), calcularMateria(m15([ev(50, 20, "a"), ev(50, "", "b")]), e), f);
    expect(justo.detalle).toBe("Necesitas 100,00 / 100 en el 50% que falta para llegar a 60 / 100."); // 10 + 50 = 60: todavía se puede, con el máximo
    const imposible = mensajeMateria(m15([ev(50, 10, "a"), ev(50, "", "b")]), calcularMateria(m15([ev(50, 10, "a"), ev(50, "", "b")]), e), f);
    expect(imposible.detalle).toBe("Aun sacando 100 en el 50% que falta, alcanzarías como máximo 55,00 / 100 (la mínima es 60 / 100).");
    const bien = mensajeMateria(m15([ev(50, 80, "a"), ev(50, "", "b")]), calcularMateria(m15([ev(50, 80, "a"), ev(50, "", "b")]), e), f);
    expect(bien.detalle).toBe("Necesitas 40,00 / 100 en el 50% que falta para llegar a 60 / 100.");
  });
  it("«Necesitas» se redondea hacia arriba: nunca se queda corto", () => {
    // acumulada 1.05, pendiente 70 %, en 0–5: necesita 2.7857… → 2.79 (nunca 2.78)
    expect(msg(mat([ev(30, 3.5), ev(30), ev(40)])).detalle).toContain("Necesitas 2.79");
    const r = msg15(m15([ev(30, 3.4, "a"), ev(30, "", "b"), ev(40, "", "c")]));
    expect(r.detalle).toContain("Necesitas 2.8"); // 1.02 → (3 − 1.02) ÷ 0.7 = 2.8286 → 2.83
  });
  it("proyección y arranque del simulador respetan la escala", () => {
    const e = { min: 0, max: 100, aprobacion: 60, decimales: 0 };
    const calc = calcularMateria(m15([ev(50, 70, "a"), ev(50, "", "b")]), e);
    expect(notaInicialSimulador(calc, 60, e)).toBe(50);
    expect(proyeccion(calc, 60, 50, e)).toMatchObject({ aprueba: true });
    expect(proyeccion(calc, 60, 49, e).aprueba).toBe(false);
    const imposible = calcularMateria(m15([ev(60, 10, "a"), ev(40, "", "b")]), e);
    expect(notaInicialSimulador(imposible, 60, e)).toBe(100);
  });
  it("concordancia de «Corrígela / Corrígelas» según la cantidad de problemas", () => {
    const soloMinima = msg15(m15([ev(50, 4, "a")], 0.5));
    expect(soloMinima.detalle).toContain("Corrígela para ver tu estado real.");
    const notaYMinima = msg15(m15([ev(50, 0, "a")], 0.5));
    expect(notaYMinima.detalle).toContain("Corrígelas para ver tu estado real.");
  });
  it("muestra porcentajes pendientes decimales pequeños sin redondearlos a 0%", () => {
    const r = msg(mat([ev(99.6, 2.5), ev(0.4, "")]));
    expect(r.detalle).toContain("0.4% que falta");
    expect(r.detalle).not.toContain("0% que falta");
  });
  it("distribución > 100% tiene mensaje propio y no se confunde con notas fuera de escala", () => {
    const excedida = msg(mat([ev(60, 4, "a"), ev(60, "", "b")]));
    expect(excedida.titulo).toBe("Revisa los porcentajes");
    expect(excedida.detalle).toBe("La distribución supera el 100% (lleva 120%). Corrige los porcentajes para consultar una proyección confiable.");

    const ambas = msg(mat([ev(60, 9, "a"), ev(60, "", "b")]));
    expect(ambas.titulo).toBe("Revisa tus notas");
    expect(ambas.detalle).toContain("Hay una nota fuera de la escala");
    expect(ambas.detalle).toContain("La distribución supera el 100% (lleva 120%).");
  });
  it("el simulador arranca dentro de la escala, también cuando la nota para aprobar es casi el piso", () => {
    const e = { min: 1, max: 5, aprobacion: 1.1, decimales: 1 };
    const calc = calcularMateria(m15([ev(100, "", "a")]), e);
    expect(notaInicialSimulador(calc, 1.1, e)).toBeGreaterThanOrEqual(1);
    expect(notaInicialSimulador(calc, 1.1, e)).toBeLessThanOrEqual(5);
  });
  it("con decimales distintos de uno el arranque se redondea a esos decimales", () => {
    const e = { min: 0, max: 20, aprobacion: 10, decimales: 2 };
    const calc = calcularMateria(m15([ev(30, 12.5, "a"), ev(70, "", "b")]), e);
    expect(notaInicialSimulador(calc, 10, e)).toBe(Math.ceil(((10 - 3.75) / 0.7) * 100 - 1e-9) / 100);
  });
});

describe("segmentosEvaluaciones", () => {
  it("marca las notas que no caben en la escala, sin esconderlas ni cambiarlas", () => {
    const r = segmentosEvaluaciones(mat([ev(30, 0, "a"), ev(30, 4, "b"), ev(40, "", "c")]), { min: 1, max: 5, aprobacion: 3, decimales: 1 });
    expect(r.segmentos.map((s) => [s.nota, s.fuera])).toEqual([[0, true], [4, false], [null, false]]);
  });
  it("sin escala falla con un error claro (nada se calcula con una escala supuesta)", () => {
    const calc = calcularMateria(mat([ev(100, 3, "a")]), E05);
    expect(() => segmentosEvaluaciones(mat([ev(100, 0, "a")]))).toThrow(/Falta la escala/);
    expect(() => proyeccion(calc, 3, 4)).toThrow(/Falta la escala/);
    expect(() => notaInicialSimulador(calc, 3)).toThrow(/Falta la escala/);
  });
  it("el ancho es proporcional al porcentaje y deja el resto sin repartir", () => {
    const r = segmentosEvaluaciones(mat([ev(30, 3.5, "a"), ev(30, "", "b")]), E05);
    expect(r.segmentos.map((s) => s.ancho)).toEqual([30, 30]);
    expect(r.sinRepartirPorcentaje).toBe(40);
    expect(r.sinRepartir).toBe(40);
    expect(r.segmentos[0].nota).toBe(3.5);
    expect(r.segmentos[1].nota).toBeNull();
  });
  it("si se pasa de 100 se escala para que quepa y no hay resto", () => {
    const r = segmentosEvaluaciones(mat([ev(80, "", "a"), ev(40, "", "b")]), E05);
    expect(r.segmentos[0].ancho + r.segmentos[1].ancho).toBeCloseTo(100);
    expect(r.sinRepartir).toBe(0);
  });
  it("las evaluaciones de 0% no ocupan espacio y la nota 0 no es 'sin nota'", () => {
    const r = segmentosEvaluaciones(mat([ev(0, "", "a"), ev(100, 0, "b")]), E05);
    expect(r.segmentos).toHaveLength(1);
    expect(r.segmentos[0].nota).toBe(0);
  });
});
