import { describe, it, expect } from "vitest";
import { analizarConfiguracion, analizarEventos, analizarMaterias, esFechaIsoValida, sanitizarMaterias, sanitizarEventos, limitar, SEED_MATERIAS } from "./datos.js";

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
    expect(m.notaMinima).toBeNull(); // sin nota mínima propia: usa la general del cuaderno
    expect(m.evaluaciones).toEqual([]);
  });

  it("los porcentajes se limitan a 0–100, pero las notas y la nota mínima NO se recortan: dependen de la escala", () => {
    const [m] = sanitizarMaterias([
      { nombre: "X", notaMinima: 9, evaluaciones: [{ porcentaje: 150, nota: 8 }, { porcentaje: -5, nota: -1 }, { porcentaje: 10, nota: 99 }] },
    ]);
    expect(m.notaMinima).toBe(9);
    expect(m.evaluaciones[0]).toMatchObject({ porcentaje: 100, nota: 8 });
    expect(m.evaluaciones[1]).toMatchObject({ porcentaje: 0, nota: -1 });
    expect(m.evaluaciones[2]).toMatchObject({ porcentaje: 10, nota: 99 });
  });

  it("una nota mínima vacía o no numérica queda como «usa la general» (null)", () => {
    const r = sanitizarMaterias([{ nombre: "A", notaMinima: "" }, { nombre: "B", notaMinima: "abc" }, { nombre: "C", notaMinima: null }, { nombre: "D", notaMinima: 0 }]);
    expect(r.map((m) => m.notaMinima)).toEqual([null, null, null, 0]);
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
      { titulo: "x", fecha: "2026-02-31" },
      { titulo: "x", fecha: "2025-02-29" },
      { titulo: "x", fecha: 5 },
    ]);
    expect(r).toHaveLength(1);
  });

  it("esFechaIsoValida acepta fechas reales (incluyendo bisiestos) y rechaza imposibles", () => {
    for (const valida of ["2024-02-29", "2000-02-29", "2026-12-24", "2026-01-31"]) {
      expect(esFechaIsoValida(valida), valida).toBe(true);
    }
    for (const invalida of ["2025-02-29", "1900-02-29", "2026-02-31", "2026-04-31", "2026-13-01", "2026-00-10", "2026-01-00", "20/11/2026", "", null, 5]) {
      expect(esFechaIsoValida(invalida), String(invalida)).toBe(false);
    }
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

describe("analizarMaterias: cuenta todo lo que cambia", () => {
  const materia = (extra = {}, evaluacion = {}) => ({ id: "m", nombre: "Q", notaMinima: 3, evaluaciones: [{ id: "e", nombre: "P", porcentaje: 50, nota: 4, ...evaluacion }], ...extra });

  it("null si no es una lista", () => {
    expect(analizarMaterias("x")).toBeNull();
    expect(analizarEventos({})).toBeNull();
  });

  it("datos limpios: nada descartado ni corregido, y devuelve lo mismo que sanitizarMaterias", () => {
    const r = analizarMaterias([materia()]);
    expect(r).toMatchObject({ descartados: 0, corregidos: 0 });
    expect(r.items).toEqual(sanitizarMaterias([materia()]));
  });

  it("solo cuenta como cambio lo que realmente se altera: el porcentaje recortado; las notas fuera de escala se conservan", () => {
    const r = analizarMaterias([materia({ notaMinima: 99 }, { nota: 99, porcentaje: 150 })]);
    expect(r.corregidos).toBe(1);
    expect(r.items[0]).toMatchObject({ notaMinima: 99 });
    expect(r.items[0].evaluaciones[0]).toMatchObject({ nota: 99, porcentaje: 100 });
  });

  it("cuenta los valores no numéricos que se reemplazan", () => {
    const r = analizarMaterias([materia({ notaMinima: "x" }, { nota: "abc", porcentaje: {} })]);
    expect(r.corregidos).toBe(3);
    expect(r.items[0].notaMinima).toBeNull();
    expect(r.items[0].evaluaciones[0]).toMatchObject({ nota: "", porcentaje: 0 });
  });

  it("cuenta las evaluaciones y materias que se quitan, y los campos desconocidos que se pierden", () => {
    const r = analizarMaterias([materia({ evaluaciones: [7, null, { id: "e", nombre: "P", porcentaje: 10, nota: 1, raro: true }], otro: 1 }), "texto"]);
    expect(r.descartados).toBe(3); // 2 evaluaciones + 1 materia
    expect(r.corregidos).toBe(2); // campo `raro` y campo `otro`
  });

  it("una lista dentro de las evaluaciones se cuenta como cambio (se convierte en una evaluación en blanco)", () => {
    const r = analizarMaterias([{ nombre: "Q", evaluaciones: [[]] }]);
    expect(r.corregidos).toBe(1);
    expect(r.items[0].evaluaciones).toHaveLength(1);
  });

  it("completar lo que faltaba no cuenta como cambio", () => {
    const r = analizarMaterias([{ nombre: "Sin nada" }, { nombre: "Q", evaluaciones: [{ porcentaje: 10 }] }]);
    expect(r).toMatchObject({ descartados: 0, corregidos: 0 });
  });

  it("un número escrito como texto con el mismo valor no cuenta; un texto no numérico sí", () => {
    expect(analizarMaterias([materia({}, { nota: "4" })]).corregidos).toBe(0);
    expect(analizarMaterias([materia({}, { nota: "99" })]).corregidos).toBe(0); // se conserva como 99, sin recorte
    expect(analizarMaterias([materia({}, { nota: " " })]).corregidos).toBe(1);
    expect(analizarMaterias([materia({}, { nota: "x" })]).corregidos).toBe(1);
  });
});

describe("analizarEventos: cuenta todo lo que cambia", () => {
  const evento = (extra = {}) => ({ id: "v", titulo: "T", fecha: "2026-12-20", hora: "08:00", tipo: "Examen", prioridad: "Alta", descripcion: "d", completado: true, ...extra });

  it("datos limpios: nada cambia", () => {
    expect(analizarEventos([evento()])).toMatchObject({ descartados: 0, corregidos: 0 });
  });

  it("cuenta tipo, prioridad, hora, descripción, completado, id y campos desconocidos alterados", () => {
    const r = analizarEventos([evento({ tipo: "Lab", prioridad: "Urgente", hora: 5, descripcion: 7, completado: "si", id: 3, lugar: "Sede" })]);
    expect(r.corregidos).toBe(7);
    expect(r.items[0]).toMatchObject({ tipo: "Otro", prioridad: "Media", hora: "", descripcion: "", completado: false });
  });

  it("cuenta los eventos que se quitan", () => {
    expect(analizarEventos([evento(), { titulo: "x", fecha: "mal" }, 5]).descartados).toBe(2);
  });

  it("eventos antiguos sin los campos opcionales no cuentan como cambio", () => {
    expect(analizarEventos([{ titulo: "Viejo", fecha: "2026-12-20" }])).toMatchObject({ descartados: 0, corregidos: 0 });
  });
});

describe("analizarConfiguracion", () => {
  const valida = () => ({ escala: { min: 0, max: 10, aprobacion: 6, decimales: 1 }, formato: { separador: ",", mostrarEscala: true } });

  it("una configuración válida se conserva tal cual y no cuenta cambios", () => {
    expect(analizarConfiguracion(valida())).toEqual({ config: valida(), corregidos: 0 });
  });
  it("devuelve copias: no comparte objetos con lo que recibe ni con las constantes", () => {
    const entrada = valida();
    const { config } = analizarConfiguracion(entrada);
    expect(config.escala).not.toBe(entrada.escala);
    const { config: pred } = analizarConfiguracion(undefined);
    expect(Object.isFrozen(pred.escala)).toBe(false);
  });
  it.each([undefined, null, "x", 5, [], true])("si falta o no es un objeto (%j) usa la predeterminada y lo cuenta", (malo) => {
    const r = analizarConfiguracion(malo);
    expect(r.corregidos).toBe(1);
    expect(r.config).toEqual({ escala: { min: 0, max: 5, aprobacion: 3, decimales: 1 }, formato: { separador: ".", mostrarEscala: false } });
  });
  it("una escala incoherente se reemplaza entera y se cuenta; el formato válido se respeta", () => {
    const c = valida();
    c.escala.aprobacion = 99;
    const r = analizarConfiguracion(c);
    expect(r.corregidos).toBe(1);
    expect(r.config.escala).toEqual({ min: 0, max: 5, aprobacion: 3, decimales: 1 });
    expect(r.config.formato).toEqual({ separador: ",", mostrarEscala: true });
  });
  it("una escala cuya nota para aprobar es la mínima se reemplaza y se cuenta", () => {
    const c = valida();
    c.escala.aprobacion = 0;
    expect(analizarConfiguracion(c).corregidos).toBe(1);
  });
  it("una escala ausente dentro de una configuración se cuenta", () => {
    const r = analizarConfiguracion({ formato: { separador: ",", mostrarEscala: false } });
    expect(r.corregidos).toBe(1);
    expect(r.config.formato.separador).toBe(",");
  });
  it("formato con valores no permitidos se reemplaza por el predeterminado y se cuenta", () => {
    const r = analizarConfiguracion({ escala: valida().escala, formato: { separador: ";", mostrarEscala: "sí" } });
    expect(r.corregidos).toBe(2);
    expect(r.config.formato).toEqual({ separador: ".", mostrarEscala: false });
  });
  it("un formato ausente o con campos vacíos se completa sin contar cambio", () => {
    expect(analizarConfiguracion({ escala: valida().escala })).toMatchObject({ corregidos: 0, config: { formato: { separador: ".", mostrarEscala: false } } });
    expect(analizarConfiguracion({ escala: valida().escala, formato: {} }).corregidos).toBe(0);
  });
  it("cuenta cada campo desconocido en cualquier nivel", () => {
    const c = valida();
    c.extra = 1; c.escala.nota = "x"; c.formato.color = "azul";
    expect(analizarConfiguracion(c).corregidos).toBe(3);
  });
  it("un formato que no es un objeto se cuenta", () => {
    expect(analizarConfiguracion({ escala: valida().escala, formato: "x" }).corregidos).toBe(1);
  });
});
