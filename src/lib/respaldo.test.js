import { describe, it, expect } from "vitest";
import {
  APP_ID, VERSION_RESPALDO, crearRespaldo, nombreArchivo, leerRespaldo, asegurarIdsUnicos, estadoRespaldo, contar,
  leerUltimoRespaldo, guardarUltimoRespaldo, guardarAnterior, leerAnterior, borrarAnterior,
} from "./respaldo.js";

const materia = (id, evaluaciones = []) => ({ id, nombre: `Materia ${id}`, notaMinima: 3, evaluaciones });
const evaluacion = (id, porcentaje = 50, nota = "") => ({ id, nombre: `E${id}`, porcentaje, nota });
const evento = (id, fecha = "2026-12-10") => ({ id, titulo: `Evento ${id}`, fecha, hora: "", tipo: "Examen", prioridad: "Alta", descripcion: "", completado: false });
const DATOS = { materias: [materia("m1", [evaluacion("a", 30, 3.5), evaluacion("b", 70)])], eventos: [evento("e1"), evento("e2", "2026-12-12")] };

// almacén falso con la misma interfaz que localStorage
const almacen = (inicial = {}, falla = false) => {
  const datos = { ...inicial };
  return {
    getItem: (k) => (k in datos ? datos[k] : null),
    setItem: (k, v) => { if (falla) throw new Error("lleno"); datos[k] = v; },
    removeItem: (k) => { delete datos[k]; },
  };
};

describe("crearRespaldo / nombreArchivo", () => {
  it("lleva la marca de la app, la versión, la fecha y los datos", () => {
    const r = crearRespaldo(DATOS, new Date("2026-12-06T15:30:00Z"));
    expect(r).toMatchObject({ aplicacion: APP_ID, version: VERSION_RESPALDO, exportadoEn: "2026-12-06T15:30:00.000Z" });
    expect(r.materias).toEqual(DATOS.materias);
    expect(r.eventos).toEqual(DATOS.eventos);
  });
  it("el nombre del archivo lleva la fecha local", () => {
    expect(nombreArchivo(new Date(2026, 11, 6, 23, 59))).toBe("cuaderno-respaldo-2026-12-06.json");
  });
});

describe("leerRespaldo: lo que acepta", () => {
  it("exportar y volver a leer devuelve exactamente los mismos datos", () => {
    const r = leerRespaldo(JSON.stringify(crearRespaldo(DATOS)));
    expect(r.ok).toBe(true);
    expect(r.materias).toEqual(DATOS.materias);
    expect(r.eventos).toEqual(DATOS.eventos);
    expect(r.ignorados).toBe(0);
    expect(r.corregidos).toBe(0);
    expect(r.exportadoEn).toBeInstanceOf(Date);
  });
  it("acepta el formato interno sin marca ni versión (copiado de la memoria del navegador)", () => {
    const r = leerRespaldo(JSON.stringify(DATOS));
    expect(r.ok).toBe(true);
    expect(r.exportadoEn).toBeNull();
  });
  it("conserva los eventos completados y trata como pendientes los de respaldos antiguos sin el campo", () => {
    const antiguo = { id: "x", titulo: "Viejo", fecha: "2026-12-10", hora: "", tipo: "Examen", prioridad: "Alta", descripcion: "" }; // sin «completado»
    const r = leerRespaldo(JSON.stringify({ materias: [], eventos: [{ ...evento("hecho"), completado: true }, antiguo, { ...evento("raro"), completado: "si" }] }));
    expect(r.eventos.map((e) => e.completado)).toEqual([true, false, false]); // solo `true` cuenta
  });
  it("acepta un respaldo vacío (sin nada que perder ni ganar)", () => {
    const r = leerRespaldo(JSON.stringify({ aplicacion: APP_ID, version: 1, materias: [], eventos: [] }));
    expect(r).toMatchObject({ ok: true, materias: [], eventos: [] });
  });
  it("acepta un archivo con solo materias o solo eventos", () => {
    expect(leerRespaldo(JSON.stringify({ materias: DATOS.materias })).eventos).toEqual([]);
    expect(leerRespaldo(JSON.stringify({ eventos: DATOS.eventos })).materias).toEqual([]);
  });
});

describe("leerRespaldo: lo que rechaza (sin lanzar nunca)", () => {
  const malo = (texto) => { const r = leerRespaldo(texto); expect(r.ok).toBe(false); return r.error; };
  it("vacío, no-JSON y cosas que no son un objeto", () => {
    expect(malo("")).toContain("vacío");
    expect(malo("   ")).toContain("vacío");
    expect(malo("{ esto no es json")).toContain("JSON");
    expect(malo("[1,2,3]")).toContain("no parece");
    expect(malo("null")).toContain("no parece");
    expect(malo('"hola"')).toContain("no parece");
    expect(malo(undefined)).toContain("vacío");
  });
  it("de otra aplicación o de una versión inválida o más nueva", () => {
    expect(malo(JSON.stringify({ aplicacion: "otra-app", materias: [], eventos: [] }))).toContain("no es un respaldo de este cuaderno");
    expect(malo(JSON.stringify({ version: 99, materias: [], eventos: [] }))).toContain("versión más nueva");
    for (const v of [0, -1, -99, 1.5, "uno", null, {}]) {
      expect(malo(JSON.stringify({ version: v, materias: [], eventos: [] })), JSON.stringify(v)).toContain("no es válida");
    }
  });
  it("rechaza si materias o eventos existen con un tipo distinto de lista", () => {
    expect(malo(JSON.stringify({ materias: "x", eventos: [] }))).toContain("formato inválido");
    expect(malo(JSON.stringify({ materias: [], eventos: {} }))).toContain("formato inválido");
  });
  it("sin materias ni eventos, o con todo inválido", () => {
    expect(malo(JSON.stringify({ aplicacion: APP_ID }))).toContain("No se encontraron");
    expect(malo(JSON.stringify({ materias: "x", eventos: 5 }))).toContain("No se encontraron");
    expect(malo(JSON.stringify({ materias: [null, 3, {}], eventos: [{ titulo: "x" }] }))).toContain("no contiene materias ni eventos válidos");
  });
});

describe("leerRespaldo: limpieza de lo dudoso", () => {
  it("omite lo inválido y cuenta cuántos elementos descartó", () => {
    const r = leerRespaldo(JSON.stringify({ materias: [materia("ok"), null, { sinNombre: true }], eventos: [evento("ok"), { titulo: "sin fecha" }, { titulo: "x", fecha: "10/12/2026" }] }));
    expect(r.ok).toBe(true);
    expect(r.materias).toHaveLength(1);
    expect(r.eventos).toHaveLength(1);
    expect(r.ignorados).toBe(4);
  });
  it("reporta los valores corregidos durante la normalización del respaldo", () => {
    const r = leerRespaldo(JSON.stringify({
      materias: [{ ...materia("m", [evaluacion("a", 150, 3.5)]), extra: true }],
      eventos: [{ ...evento("e1"), tipo: "Inventado", prioridad: "Urgente" }],
    }));
    expect(r.ok).toBe(true);
    expect(r.ignorados).toBe(0);
    expect(r.corregidos).toBe(4); // porcentaje 150→100, campo extra, tipo y prioridad
    expect(r.materias[0].evaluaciones[0].porcentaje).toBe(100);
    expect(r.eventos[0]).toMatchObject({ tipo: "Otro", prioridad: "Media" });
  });
  it("limita los porcentajes pero conserva las notas: si no caben en la escala, se señalan al calcular", () => {
    const r = leerRespaldo(JSON.stringify({ materias: [{ ...materia("m", [evaluacion("a", 500, 9)]), notaMinima: 8 }], eventos: [] }));
    expect(r.materias[0].notaMinima).toBe(8);
    expect(r.materias[0].evaluaciones[0]).toMatchObject({ porcentaje: 100, nota: 9 });
  });
  it("reasigna los ids repetidos (materias, eventos y evaluaciones)", () => {
    const r = leerRespaldo(JSON.stringify({
      materias: [materia("igual", [evaluacion("x"), evaluacion("x")]), materia("igual")],
      eventos: [evento("dup"), evento("dup")],
    }));
    expect(new Set(r.materias.map((m) => m.id)).size).toBe(2);
    expect(new Set(r.eventos.map((e) => e.id)).size).toBe(2);
    expect(new Set(r.materias[0].evaluaciones.map((e) => e.id)).size).toBe(2);
  });
  it("una fecha de exportación ilegible no impide importar", () => {
    expect(leerRespaldo(JSON.stringify({ exportadoEn: "ayer", materias: DATOS.materias })).exportadoEn).toBeNull();
  });
  it("no ejecuta ni conserva campos desconocidos o peligrosos", () => {
    const r = leerRespaldo(JSON.stringify({ materias: [{ ...materia("m"), __proto__: { x: 1 }, script: "<img onerror=alert(1)>" }], eventos: [] }));
    expect(Object.keys(r.materias[0]).sort()).toEqual(["evaluaciones", "id", "nombre", "notaMinima"]);
  });
});

describe("asegurarIdsUnicos", () => {
  it("no toca lo que ya es único", () => {
    expect(asegurarIdsUnicos([{ id: "a" }, { id: "b" }])).toEqual([{ id: "a" }, { id: "b" }]);
  });
  it("conserva la primera aparición y cambia las repetidas o vacías", () => {
    const r = asegurarIdsUnicos([{ id: "a" }, { id: "a" }, { id: "" }]);
    expect(r[0].id).toBe("a");
    expect(new Set(r.map((x) => x.id)).size).toBe(3);
  });
});

describe("estadoRespaldo", () => {
  const HOY = "2026-12-06";
  it("sin datos: no hay nada que respaldar", () => expect(estadoRespaldo(null, false, HOY).nivel).toBe("vacio"));
  it("con datos y sin respaldo: pendiente", () => expect(estadoRespaldo(null, true, HOY)).toMatchObject({ nivel: "pendiente" }));
  it("hoy, ayer y hace N días", () => {
    expect(estadoRespaldo("2026-12-06", true, HOY).texto).toBe("Último respaldo: hoy.");
    expect(estadoRespaldo("2026-12-05", true, HOY).texto).toBe("Último respaldo: ayer.");
    expect(estadoRespaldo("2026-11-26", true, HOY)).toEqual({ nivel: "reciente", texto: "Último respaldo: hace 10 días." });
  });
  it("pasado el mes, sugiere actualizarlo", () => {
    expect(estadoRespaldo("2026-11-06", true, HOY).nivel).toBe("reciente"); // 30 días exactos
    expect(estadoRespaldo("2026-11-05", true, HOY)).toMatchObject({ nivel: "antiguo", texto: "Último respaldo: hace 31 días. Conviene actualizarlo." });
  });
  it("si el reloj retrocedió, no muestra días negativos", () => {
    expect(estadoRespaldo("2026-12-20", true, HOY).texto).toBe("Último respaldo: hoy.");
  });
  it("contar() usa singular y plural", () => {
    expect(contar(1, "materia", "materias")).toBe("1 materia");
    expect(contar(0, "evento", "eventos")).toBe("0 eventos");
  });
});

describe("memoria del navegador", () => {
  it("guarda y lee la fecha del último respaldo; ignora basura", () => {
    const a = almacen();
    expect(leerUltimoRespaldo(a)).toBeNull();
    expect(guardarUltimoRespaldo("2026-12-06", a)).toBe(true);
    expect(leerUltimoRespaldo(a)).toBe("2026-12-06");
    expect(leerUltimoRespaldo(almacen({ "cuaderno-academico-respaldo": "{{{" }))).toBeNull();
    expect(leerUltimoRespaldo(almacen({ "cuaderno-academico-respaldo": JSON.stringify({ fecha: "mañana" }) }))).toBeNull();
    expect(leerUltimoRespaldo(almacen({ "cuaderno-academico-respaldo": JSON.stringify({ fecha: "2026-02-31" }) }))).toBeNull();
  });
  it("guarda lo anterior y permite recuperarlo; se puede borrar", () => {
    const a = almacen();
    expect(leerAnterior(a)).toBeNull();
    expect(guardarAnterior(DATOS, new Date("2026-12-06T10:00:00Z"), a)).toBe(true);
    const r = leerAnterior(a);
    expect(r.materias).toEqual(DATOS.materias);
    expect(r.eventos).toEqual(DATOS.eventos);
    expect(r.guardadoEn).toBe("2026-12-06T10:00:00.000Z");
    borrarAnterior(a);
    expect(leerAnterior(a)).toBeNull();
  });
  it("si falla guardar una copia nueva, la copia anterior que ya existía queda intacta", () => {
    const a = almacen();
    expect(guardarAnterior(DATOS, new Date("2026-12-06T10:00:00Z"), a)).toBe(true);
    const antes = a.getItem("cuaderno-academico-anterior");
    // ahora el almacén rechaza toda escritura (disco lleno)
    const llena = { getItem: a.getItem, setItem() { throw new Error("lleno"); }, removeItem: a.removeItem };
    expect(guardarAnterior({ materias: [], eventos: [] }, new Date("2026-12-07T10:00:00Z"), llena)).toBe(false);
    expect(a.getItem("cuaderno-academico-anterior")).toBe(antes);
    expect(leerAnterior(a).materias).toEqual(DATOS.materias);
  });
  it("una copia que no queda escrita igual que se envió cuenta como fallida", () => {
    const a = { setItem() {}, getItem: () => "otra cosa", removeItem() {} };
    expect(guardarAnterior(DATOS, new Date(), a)).toBe(false);
  });
  it("si la memoria está llena o bloqueada, no lanza y avisa con false", () => {
    const llena = almacen({}, true);
    expect(guardarUltimoRespaldo("2026-12-06", llena)).toBe(false);
    expect(guardarAnterior(DATOS, new Date(), llena)).toBe(false);
    expect(() => borrarAnterior({ removeItem() { throw new Error("bloqueado"); } })).not.toThrow();
    expect(leerAnterior({ getItem() { throw new Error("bloqueado"); } })).toBeNull();
  });
});

describe("el respaldo y la copia «anterior» llevan la escala", () => {
  const cfg = { escala: { min: 0, max: 100, aprobacion: 60, decimales: 0 }, formato: { separador: ",", mostrarEscala: true } };
  const base = { materias: [{ id: "m", nombre: "X", notaMinima: null, evaluaciones: [] }], eventos: [] };

  it("crearRespaldo incluye la configuración si se le da, y no inventa una si no", () => {
    expect(crearRespaldo({ ...base, configuracion: cfg }).configuracion).toEqual(cfg);
    expect("configuracion" in crearRespaldo(base)).toBe(false);
  });
  it("leerRespaldo devuelve la escala del respaldo cuando es válida", () => {
    const r = leerRespaldo(JSON.stringify(crearRespaldo({ ...base, configuracion: cfg })));
    expect(r.ok).toBe(true);
    expect(r.configuracion).toEqual(cfg);
    expect(r.escalaInvalida).toBe(false);
  });
  it("un respaldo sin escala (de versiones anteriores) sigue importándose: configuracion es null", () => {
    const r = leerRespaldo(JSON.stringify(crearRespaldo(base)));
    expect(r.ok).toBe(true);
    expect(r.configuracion).toBeNull();
    expect(r.escalaInvalida).toBe(false);
  });
  it("una escala inválida o incompleta en el respaldo se ignora (sin reemplazar la del estudiante) y se avisa", () => {
    for (const mala of [{ escala: { min: 5, max: 1, aprobacion: 3, decimales: 1 }, formato: {} }, "x", { formato: cfg.formato }, { ...cfg, extra: 1 }]) {
      const r = leerRespaldo(JSON.stringify({ ...crearRespaldo(base), configuracion: mala }));
      expect(r.ok, JSON.stringify(mala)).toBe(true);
      expect(r.configuracion, JSON.stringify(mala)).toBeNull();
      expect(r.escalaInvalida, JSON.stringify(mala)).toBe(true);
    }
  });
  it("la copia anterior guarda y devuelve la escala; una copia antigua sin escala devuelve null", () => {
    const a = almacen();
    expect(guardarAnterior({ ...base, configuracion: cfg }, new Date(), a)).toBe(true);
    expect(leerAnterior(a).configuracion).toEqual(cfg);
    const vieja = almacen({ "cuaderno-academico-anterior": JSON.stringify({ guardadoEn: new Date().toISOString(), materias: base.materias, eventos: [] }) });
    expect(leerAnterior(vieja).configuracion).toBeNull();
  });
});
