import { describe, it, expect } from "vitest";
import {
  CAMPOS_RAIZ, CLAVE_DATOS, MIGRACIONES, SCHEMA_ACTUAL, cargarDatos, claveCopia, configuracionNueva, contenidoOriginal, datosDeCopia, describirCopia, MOTIVOS_COPIA, esTextoSeguroParaArchivo, guardarCopia, guardarDatos, leerCopia, leerDatosExternos, migrarAEscala, obtenerAlmacen, prepararReemplazo, serializar,
} from "./almacenamiento.js";

// Almacén en memoria con la misma interfaz que localStorage. `falla(clave)` simula errores al escribir.
function almacenFalso(inicial = {}, falla = () => false) {
  const m = new Map(Object.entries(inicial));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { if (falla(k)) throw new Error("almacenamiento lleno"); m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
    claves: () => [...m.keys()],
  };
}

const materia = { id: "m1", nombre: "Física", notaMinima: 3, evaluaciones: [{ id: "e1", nombre: "P1", porcentaje: 50, nota: 4 }] };
const evento = { id: "v1", titulo: "Parcial", fecha: "2026-12-20", hora: "", tipo: "Examen", prioridad: "Alta", descripcion: "", completado: false };
const v0 = (extra = {}) => JSON.stringify({ materias: [materia], eventos: [evento], ...extra });
const config = () => configuracionNueva();
// Datos en la versión ACTUAL (con configuración): para probar la limpieza sin pasar por una migración.
const actual = (extra = {}) => JSON.stringify({ schemaVersion: SCHEMA_ACTUAL, configuracion: config(), materias: [materia], eventos: [evento], ...extra });

describe("cargarDatos: primer uso", () => {
  it("sin nada guardado devuelve el ejemplo y permite guardar", () => {
    const a = almacenFalso();
    const r = cargarDatos(a);
    expect(r.estado).toBe("vacio");
    expect(r.puedeGuardar).toBe(true);
    expect(r.datos.materias.length).toBeGreaterThan(0);
  });

  it("si el navegador no deja leer, empieza vacío (sin datos de ejemplo) y no permite guardar", () => {
    const a = { getItem() { throw new Error("bloqueado"); } };
    const r = cargarDatos(a);
    expect(r.estado).toBe("sin_acceso");
    expect(r.puedeGuardar).toBe(false);
    expect(r.datos).toEqual({ materias: [], eventos: [], configuracion: config() });
  });

  it("sin almacén (null) es lo mismo que bloqueado, y guardar devuelve false sin lanzar", () => {
    expect(cargarDatos(null)).toMatchObject({ estado: "sin_acceso", puedeGuardar: false });
    expect(guardarDatos({ materias: [], eventos: [] }, null)).toBe(false);
    expect(guardarCopia(null, "migracion", "x")).toBe(false);
    expect(prepararReemplazo("x", null)).toBe(false);
  });

  it("obtenerAlmacen no lanza aunque ACCEDER a localStorage lance un SecurityError", () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    Object.defineProperty(globalThis, "localStorage", { configurable: true, get() { throw new DOMException("denied", "SecurityError"); } });
    try {
      expect(obtenerAlmacen()).toBeNull();
      expect(cargarDatos().estado).toBe("sin_acceso"); // usando el valor por defecto, como hace la app
      expect(guardarDatos({ materias: [], eventos: [] })).toBe(false);
    } finally {
      Object.defineProperty(globalThis, "localStorage", original);
    }
    expect(obtenerAlmacen()).not.toBeNull();
  });
});

describe("cargarDatos: datos antiguos sin versión (v0)", () => {
  it("migra a la versión actual conservando todo (la nota mínima igual a la general pasa a «usa la general»)", () => {
    const a = almacenFalso({ [CLAVE_DATOS]: v0() });
    const r = cargarDatos(a);
    expect(r.estado).toBe("ok");
    expect(r.migrado).toBe(true);
    expect(r.versionOrigen).toBe(0);
    expect(r.datos.materias).toEqual([{ ...materia, notaMinima: null }]);
    expect(r.datos.eventos).toEqual([evento]);
    expect(r.datos.configuracion).toEqual(config());
  });

  it("guarda una copia idéntica byte a byte del original antes de migrar", () => {
    const original = v0();
    const a = almacenFalso({ [CLAVE_DATOS]: original });
    cargarDatos(a);
    expect(leerCopia(a, "migracion").crudo).toBe(original);
  });

  it("leer no escribe en la clave principal", () => {
    const original = v0();
    const a = almacenFalso({ [CLAVE_DATOS]: original });
    cargarDatos(a);
    expect(a.getItem(CLAVE_DATOS)).toBe(original);
  });

  it("tras guardar queda con schemaVersion y al volver a cargar ya no migra ni toca la copia", () => {
    const original = v0();
    const a = almacenFalso({ [CLAVE_DATOS]: original });
    const primera = cargarDatos(a);
    expect(guardarDatos(primera.datos, a)).toBe(true);
    expect(JSON.parse(a.getItem(CLAVE_DATOS)).schemaVersion).toBe(SCHEMA_ACTUAL);
    const segunda = cargarDatos(a);
    expect(segunda.migrado).toBe(false);
    expect(segunda.datos).toEqual(primera.datos);
    expect(leerCopia(a, "migracion").crudo).toBe(original);
  });

  it("cargar dos veces seguidas (como hace React en desarrollo) es idempotente", () => {
    const original = v0();
    const a = almacenFalso({ [CLAVE_DATOS]: original });
    const r1 = cargarDatos(a);
    const r2 = cargarDatos(a);
    expect(r2.datos).toEqual(r1.datos);
    expect(a.getItem(CLAVE_DATOS)).toBe(original);
  });

  it("si no se puede guardar la copia, NO continúa: modo protegido y datos intactos", () => {
    const original = v0();
    const a = almacenFalso({ [CLAVE_DATOS]: original }, (k) => k === claveCopia("migracion"));
    const r = cargarDatos(a);
    expect(r).toMatchObject({ estado: "protegido", razon: "sin_copia", puedeGuardar: false, crudo: original });
    expect(a.getItem(CLAVE_DATOS)).toBe(original);
  });
});

describe("cargarDatos: datos que no se pueden usar → modo protegido", () => {
  const casos = {
    "JSON roto": "{{{ no es json",
    "texto vacío": "",
    "un número": "42",
    "una lista": "[1,2,3]",
    "null": "null",
    "objeto sin materias ni eventos": "{}",
    "materias que no es lista": JSON.stringify({ materias: "x", eventos: 5 }),
    "eventos que no es lista": JSON.stringify({ materias: [], eventos: "x" }),
    "schemaVersion no numérica": JSON.stringify({ schemaVersion: "uno", materias: [], eventos: [] }),
    "schemaVersion negativa": JSON.stringify({ schemaVersion: -1, materias: [], eventos: [] }),
    "schemaVersion decimal": JSON.stringify({ schemaVersion: 1.5, materias: [], eventos: [] }),
  };
  for (const [nombre, crudo] of Object.entries(casos)) {
    it(`${nombre}: no se pierde ni se modifica nada`, () => {
      const a = almacenFalso({ [CLAVE_DATOS]: crudo });
      const r = cargarDatos(a);
      expect(r.estado).toBe("protegido");
      expect(r.puedeGuardar).toBe(false);
      expect(r.crudo).toBe(crudo);
      expect(a.getItem(CLAVE_DATOS)).toBe(crudo);
      expect(a.claves()).toEqual([CLAVE_DATOS]); // ni siquiera se crean otras claves
    });
  }

  it("una versión más nueva que la actual es incompatible y queda intacta", () => {
    const crudo = JSON.stringify({ schemaVersion: SCHEMA_ACTUAL + 1, materias: [materia], eventos: [], futuro: true });
    const a = almacenFalso({ [CLAVE_DATOS]: crudo });
    const r = cargarDatos(a);
    expect(r).toMatchObject({ estado: "protegido", razon: "incompatible", version: SCHEMA_ACTUAL + 1 });
    expect(a.getItem(CLAVE_DATOS)).toBe(crudo);
  });
});

describe("cargarDatos: migraciones", () => {
  it("una migración que lanza un error deja los datos intactos", () => {
    const original = v0();
    const a = almacenFalso({ [CLAVE_DATOS]: original });
    const r = cargarDatos(a, { migraciones: { 0: () => { throw new Error("falló"); } } });
    expect(r).toMatchObject({ estado: "protegido", razon: "migracion_fallida" });
    expect(a.getItem(CLAVE_DATOS)).toBe(original);
    expect(leerCopia(a, "migracion")).toBeNull();
  });

  it("una migración que devuelve algo inválido se rechaza", () => {
    const original = v0();
    for (const mala of [() => null, () => ({ materias: [], eventos: [] }), () => ({ schemaVersion: 7 })]) {
      const a = almacenFalso({ [CLAVE_DATOS]: original });
      const r = cargarDatos(a, { migraciones: { 0: mala } });
      expect(r.razon).toBe("migracion_fallida");
      expect(a.getItem(CLAVE_DATOS)).toBe(original);
    }
  });

  it("falta un paso de la cadena → migración fallida, sin tocar nada", () => {
    const original = v0();
    const a = almacenFalso({ [CLAVE_DATOS]: original });
    const r = cargarDatos(a, { migraciones: {}, schemaActual: 1 });
    expect(r.razon).toBe("migracion_fallida");
    expect(a.getItem(CLAVE_DATOS)).toBe(original);
  });

  it("encadena varias migraciones en orden (0 → 1 → 2)", () => {
    const orden = [];
    const migraciones = {
      0: (d) => { orden.push(0); return { ...d, schemaVersion: 1 }; },
      1: (d) => { orden.push(1); return { ...d, schemaVersion: 2 }; },
    };
    const a = almacenFalso({ [CLAVE_DATOS]: v0() });
    const r = cargarDatos(a, { migraciones, schemaActual: 2 });
    expect(r.estado).toBe("ok");
    expect(orden).toEqual([0, 1]);
  });

  it("la migración real 0 → 1 no modifica el objeto original", () => {
    const original = { materias: [materia], eventos: [] };
    const copia = JSON.parse(JSON.stringify(original));
    const resultado = MIGRACIONES[0](original);
    expect(original).toEqual(copia);
    expect(resultado.schemaVersion).toBe(1);
  });
});

describe("cargarDatos: elementos inválidos", () => {
  it("si hay que descartar elementos, primero guarda copia del original", () => {
    const original = actual({ materias: [materia, { sin: "nombre" }, 7], eventos: [{ titulo: "x", fecha: "mal" }] });
    const a = almacenFalso({ [CLAVE_DATOS]: original });
    const r = cargarDatos(a);
    expect(r.estado).toBe("ok");
    expect(r.descartados).toBe(3);
    expect(r.datos.materias).toHaveLength(1);
    expect(leerCopia(a, "saneamiento").crudo).toBe(original);
    expect(a.getItem(CLAVE_DATOS)).toBe(original);
  });

  it("si descartaría datos y no puede guardar la copia, entra en modo protegido", () => {
    const original = actual({ materias: [materia, 7], eventos: [] });
    const a = almacenFalso({ [CLAVE_DATOS]: original }, (k) => k === claveCopia("saneamiento"));
    expect(cargarDatos(a)).toMatchObject({ estado: "protegido", razon: "sin_copia" });
    expect(a.getItem(CLAVE_DATOS)).toBe(original);
  });

  it("datos sanos y actuales no generan copias ni descartes", () => {
    const a = almacenFalso();
    guardarDatos({ materias: [materia], eventos: [evento], configuracion: config() }, a);
    const r = cargarDatos(a);
    expect(r).toMatchObject({ estado: "ok", migrado: false, descartados: 0 });
    expect(a.claves()).toEqual([CLAVE_DATOS]);
  });

  it("una lista vacía guardada se respeta (no se sustituye por el ejemplo)", () => {
    const a = almacenFalso();
    guardarDatos({ materias: [], eventos: [], configuracion: config() }, a);
    const r = cargarDatos(a);
    expect(r.estado).toBe("ok");
    expect(r.datos).toEqual({ materias: [], eventos: [], configuracion: config() });
  });
});

describe("guardarDatos", () => {
  it("escribe con schemaVersion y configuración, y comprueba lo escrito", () => {
    const a = almacenFalso();
    expect(guardarDatos({ materias: [materia], eventos: [], configuracion: config() }, a)).toBe(true);
    expect(JSON.parse(a.getItem(CLAVE_DATOS))).toEqual({ schemaVersion: SCHEMA_ACTUAL, configuracion: config(), materias: [materia], eventos: [] });
  });

  it("sin configuración no guarda nada: escribir una escala que nadie eligió cambiaría el sentido de las notas", () => {
    const anterior = actual();
    const a = almacenEspia({ [CLAVE_DATOS]: anterior });
    expect(guardarDatos({ materias: [], eventos: [] }, a)).toBe(false);
    expect(a.escrituras).toEqual([]);
    expect(a.getItem(CLAVE_DATOS)).toBe(anterior);
  });

  it("guarda y vuelve a cargar una escala personalizada sin alterarla", () => {
    const personalizada = { escala: { min: 0, max: 100, aprobacion: 60, decimales: 0 }, formato: { separador: ",", mostrarEscala: true } };
    const a = almacenFalso();
    guardarDatos({ materias: [{ ...materia, notaMinima: 70 }], eventos: [], configuracion: personalizada }, a);
    const r = cargarDatos(a);
    expect(r).toMatchObject({ estado: "ok", migrado: false, descartados: 0, corregidos: 0 });
    expect(r.datos.configuracion).toEqual(personalizada);
    expect(r.datos.materias[0].notaMinima).toBe(70);
  });

  it("si el almacenamiento falla devuelve false y conserva lo anterior", () => {
    const anterior = actual();
    const a = almacenFalso({ [CLAVE_DATOS]: anterior }, (k) => k === CLAVE_DATOS);
    expect(guardarDatos({ materias: [], eventos: [], configuracion: config() }, a)).toBe(false);
    expect(a.getItem(CLAVE_DATOS)).toBe(anterior);
  });

  it("si lo leído de vuelta no coincide, devuelve false", () => {
    const a = { setItem() {}, getItem: () => "otra cosa" };
    expect(guardarDatos({ materias: [], eventos: [], configuracion: config() }, a)).toBe(false);
  });
});

describe("copias y reemplazo", () => {
  it("guardarCopia conserva el texto exacto y leerCopia lo devuelve", () => {
    const a = almacenFalso();
    const raro = '{"a":  1,\n "ñ": "ü" }  ';
    expect(guardarCopia(a, "reemplazo", raro)).toBe(true);
    expect(leerCopia(a, "reemplazo").crudo).toBe(raro);
  });

  it("leerCopia devuelve null si no hay copia o está dañada", () => {
    const a = almacenFalso({ [claveCopia("migracion")]: "{{{" });
    expect(leerCopia(a, "migracion")).toBeNull();
    expect(leerCopia(a, "saneamiento")).toBeNull();
  });

  it("prepararReemplazo copia el original; si no puede, devuelve false", () => {
    const a = almacenFalso();
    expect(prepararReemplazo("original", a)).toBe(true);
    expect(leerCopia(a, "reemplazo").crudo).toBe("original");
    const llena = almacenFalso({}, () => true);
    expect(prepararReemplazo("original", llena)).toBe(false);
  });

  it("prepararReemplazo sin nada que copiar permite continuar", () => {
    expect(prepararReemplazo(null, almacenFalso())).toBe(true);
    expect(prepararReemplazo(undefined, almacenFalso())).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Garantías de protección: se comprueban con muchísimas entradas dañadas, no solo con ejemplos.
// ---------------------------------------------------------------------------
function almacenEspia(inicial = {}) {
  const base = almacenFalso(inicial);
  const escrituras = [];
  return { ...base, escrituras, setItem: (k, v) => { escrituras.push(k); base.setItem(k, v); } };
}

// Generador pseudoaleatorio con semilla fija: la prueba es reproducible.
function aleatorio(semilla) {
  let s = semilla;
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
}

describe("garantía: leer nunca sobrescribe los datos originales", () => {
  const validos = [v0(), JSON.stringify({ schemaVersion: 1, materias: [materia], eventos: [evento] }), actual()];

  it("texto cortado en cualquier punto → protegido, sin escribir en la clave principal", () => {
    let casos = 0;
    for (const base of validos) {
      for (let n = 0; n < base.length; n += 1) {
        const crudo = base.slice(0, n);
        const a = almacenEspia({ [CLAVE_DATOS]: crudo });
        const r = cargarDatos(a);
        expect(r.estado).toBe("protegido");
        expect(r.crudo).toBe(crudo);
        expect(a.escrituras).toEqual([]);
        expect(a.getItem(CLAVE_DATOS)).toBe(crudo);
        casos += 1;
      }
    }
    expect(casos).toBeGreaterThan(300);
  });

  it("2000 mutaciones aleatorias: la clave principal nunca se escribe y toda copia es exacta", () => {
    const azar = aleatorio(12345);
    const alfabeto = ['{', '}', '[', ']', '"', ',', ':', '0', '9', 'a', 'é', '\u0000', 'null', '-1', '1.5', '\\'];
    let protegidos = 0;
    let ok = 0;
    for (let i = 0; i < 2000; i += 1) {
      let crudo = validos[i % validos.length];
      const cambios = 1 + Math.floor(azar() * 3);
      for (let c = 0; c < cambios; c += 1) {
        const pos = Math.floor(azar() * crudo.length);
        const tipo = azar();
        const trozo = alfabeto[Math.floor(azar() * alfabeto.length)];
        if (tipo < 0.4) crudo = crudo.slice(0, pos) + trozo + crudo.slice(pos + 1);
        else if (tipo < 0.7) crudo = crudo.slice(0, pos) + trozo + crudo.slice(pos);
        else crudo = crudo.slice(0, pos) + crudo.slice(pos + 1);
      }
      const a = almacenEspia({ [CLAVE_DATOS]: crudo });
      const r = cargarDatos(a);
      expect(a.escrituras.filter((k) => k === CLAVE_DATOS)).toEqual([]);
      expect(a.getItem(CLAVE_DATOS)).toBe(crudo);
      if (r.estado === "protegido") { protegidos += 1; expect(r.crudo).toBe(crudo); }
      if (r.estado === "ok") {
        ok += 1;
        if (r.migrado) expect(leerCopia(a, "migracion").crudo).toBe(crudo);
        // cualquier cosa que se quite O SE CORRIJA exige copia exacta del original
        if (r.descartados + r.corregidos > 0) expect(leerCopia(a, "saneamiento").crudo).toBe(crudo);
        else expect(leerCopia(a, "saneamiento")).toBeNull();
        // la limpieza es estable: guardar y volver a cargar no detecta nada nuevo
        expect(guardarDatos(r.datos, a)).toBe(true);
        const otra = cargarDatos(a);
        expect(otra).toMatchObject({ estado: "ok", migrado: false, descartados: 0, corregidos: 0 });
        expect(otra.datos).toEqual(r.datos);
      }
    }
    // Comprobación de que el generador ejercita ambos caminos (si no, la prueba no probaría nada).
    expect(protegidos).toBeGreaterThan(200);
    expect(ok).toBeGreaterThan(50);
  });
});

describe("garantía: las copias son recuperables", () => {
  it("copia de migración: al devolverla a la clave principal se obtienen los mismos datos", () => {
    const original = v0();
    const a = almacenFalso({ [CLAVE_DATOS]: original });
    const primera = cargarDatos(a);
    guardarDatos(primera.datos, a); // el uso normal ya sobrescribió la clave principal
    const copia = leerCopia(a, "migracion");
    expect(copia.crudo).toBe(original);
    const recuperado = cargarDatos(almacenFalso({ [CLAVE_DATOS]: copia.crudo }));
    expect(recuperado.datos).toEqual(primera.datos);
  });

  it("copia de saneamiento: conserva los elementos que la limpieza quitó", () => {
    const original = actual({ materias: [materia, { rareza: "sin nombre", importante: 123 }], eventos: [] });
    const a = almacenFalso({ [CLAVE_DATOS]: original });
    const r = cargarDatos(a);
    guardarDatos(r.datos, a);
    expect(a.getItem(CLAVE_DATOS)).not.toContain("importante"); // la versión limpia ya no lo tiene…
    expect(leerCopia(a, "saneamiento").crudo).toContain('"importante":123'); // …pero la copia sí
  });

  it("copia de reemplazo: devuelve el texto original que había antes de reemplazar", () => {
    const a = almacenFalso();
    const dañado = '{"materias": [ {"nombre": "Cálculo" ';
    expect(prepararReemplazo(dañado, a)).toBe(true);
    expect(leerCopia(a, "reemplazo").crudo).toBe(dañado);
  });

  it("las copias guardan el texto exacto aunque tenga BOM, saltos de Windows, emojis o caracteres inválidos", () => {
    for (const raro of ["\uFEFF{\"a\":1}", "uno\r\ndos\r\n", "Ñandú 😀 ok", "roto \ud83d fin", "nulo \u0000 en medio", " \n  espacios  \t"]) {
      const a = almacenFalso();
      expect(guardarCopia(a, "migracion", raro)).toBe(true);
      expect(leerCopia(a, "migracion").crudo).toBe(raro);
    }
  });
});

describe("garantía: con el almacenamiento lleno nunca se modifica nada sin copia", () => {
  const sinEspacioParaCopias = (k) => k.startsWith(`${CLAVE_DATOS}-copia-`);

  it("migración: no se migra", () => {
    const original = v0();
    const a = almacenEspia({ [CLAVE_DATOS]: original });
    a.setItem = (k) => { if (sinEspacioParaCopias(k)) throw new Error("lleno"); };
    expect(cargarDatos(a)).toMatchObject({ estado: "protegido", razon: "sin_copia", puedeGuardar: false });
    expect(a.getItem(CLAVE_DATOS)).toBe(original);
  });

  it("reemplazo: no se reemplaza", () => {
    const a = almacenFalso({}, sinEspacioParaCopias);
    expect(prepararReemplazo("original", a)).toBe(false);
  });

  it("una copia que no se pudo escribir completa se considera fallida", () => {
    const a = { setItem() {}, getItem: () => null };
    expect(guardarCopia(a, "migracion", "x")).toBe(false);
  });
});

describe("contenidoOriginal: lo que se descarga nunca altera el original", () => {
  it("texto normal (BOM, saltos de Windows, emojis, nulos, JSON roto) se entrega tal cual", () => {
    for (const t of ["\uFEFF{\"a\":1}", "a\r\nb\r\n", "Ñandú 😀 {{{", "x\u0000y", ""]) {
      expect(esTextoSeguroParaArchivo(t)).toBe(true);
      expect(contenidoOriginal(t)).toEqual({ texto: t, escapado: false });
    }
  });

  it("con caracteres sueltos inválidos se entrega escapado y JSON.parse devuelve el original exacto", () => {
    for (const t of ["roto \ud83d fin", "\ude00 al inicio", "al final \ud83d", "ok 😀 y roto \ud83d"]) {
      expect(esTextoSeguroParaArchivo(t)).toBe(false);
      const r = contenidoOriginal(t);
      expect(r.escapado).toBe(true);
      expect(JSON.parse(r.texto)).toBe(t);
      expect(r.texto.isWellFormed()).toBe(true); // ahora sí se puede escribir en un archivo sin pérdida
    }
  });
});

// ---------------------------------------------------------------------------
// Ninguna corrección de datos existentes pasa en silencio (notas fuera de rango incluidas).
// ---------------------------------------------------------------------------
describe("saneamiento: cualquier cambio de datos existentes exige copia del original", () => {
  const base = () => ({
    schemaVersion: SCHEMA_ACTUAL,
    configuracion: config(),
    materias: [{ id: "m1", nombre: "Física", notaMinima: 3, evaluaciones: [{ id: "e1", nombre: "P1", porcentaje: 50, nota: 4 }] }],
    eventos: [{ id: "v1", titulo: "Parcial", fecha: "2026-12-20", hora: "08:00", tipo: "Examen", prioridad: "Alta", descripcion: "Salón 3", completado: false }],
  });
  const conMateria = (campos) => { const d = base(); Object.assign(d.materias[0], campos); return d; };
  const conEval = (campos) => { const d = base(); Object.assign(d.materias[0].evaluaciones[0], campos); return d; };
  const conEvento = (campos) => { const d = base(); Object.assign(d.eventos[0], campos); return d; };
  const sin = (d, ruta, campo) => { const o = ruta(d); delete o[campo]; return d; };

  // [descripción, datos, ¿cambia algo existente?]
  const casos = [
    ["nota 99 (no cabe en la escala: se conserva, no se recorta)", conEval({ nota: 99 }), false],
    ["nota negativa (se conserva, no se recorta)", conEval({ nota: -3 }), false],
    ["nota no numérica", conEval({ nota: "abc" }), true],
    ["nota con un objeto", conEval({ nota: {} }), true],
    ["nota booleana", conEval({ nota: true }), true],
    ["nota mínima de la materia fuera de la escala (se conserva)", conMateria({ notaMinima: 99 }), false],
    ["nota mínima no numérica", conMateria({ notaMinima: "x" }), true],
    ["porcentaje mayor de 100", conEval({ porcentaje: 150 }), true],
    ["porcentaje negativo", conEval({ porcentaje: -1 }), true],
    ["porcentaje no numérico", conEval({ porcentaje: "abc" }), true],
    ["evaluaciones que no es una lista", conMateria({ evaluaciones: "x" }), true],
    ["una evaluación que no es un objeto (se quita)", conMateria({ evaluaciones: [7, { id: "e1", nombre: "P1", porcentaje: 50, nota: 4 }] }), true],
    ["campo desconocido en la materia", conMateria({ importante: "dato" }), true],
    ["campo desconocido en la evaluación", conEval({ comentario: "revisar" }), true],
    ["campo desconocido en el evento", conEvento({ lugar: "Sede" }), true],
    ["nombre de evaluación que no es texto", conEval({ nombre: 5 }), true],
    ["id de materia numérico", conMateria({ id: 5 }), true],
    ["tipo de evento desconocido", conEvento({ tipo: "Laboratorio" }), true],
    ["prioridad desconocida", conEvento({ prioridad: "Urgente" }), true],
    ["hora que no es texto", conEvento({ hora: 5 }), true],
    ["descripción que no es texto", conEvento({ descripcion: 5 }), true],
    ["completado como texto", conEvento({ completado: "true" }), true],
    ["materia sin nombre (se quita)", { ...base(), materias: [...base().materias, { id: "x", notaMinima: 3 }] }, true],
    ["evento sin fecha válida (se quita)", { ...base(), eventos: [...base().eventos, { id: "y", titulo: "Sin fecha", fecha: "mañana" }] }, true],
    ["configuración con una escala inválida (se reemplaza)", { ...base(), configuracion: { escala: "0-10", formato: {} } }, true],
    ["configuración con una escala incoherente (aprobación fuera de rango)", { ...base(), configuracion: { escala: { min: 1, max: 5, aprobacion: 9, decimales: 1 } } }, true],
    ["configuración con un campo desconocido", { ...base(), configuracion: { ...config(), tema: "oscuro" } }, true],
    ["campo desconocido dentro de la escala", { ...base(), configuracion: { escala: { ...config().escala, redondeo: "arriba" }, formato: config().formato } }, true],
    ["formato con un separador no permitido", { ...base(), configuracion: { escala: config().escala, formato: { separador: ";" } } }, true],
    ["falta la configuración en datos de la versión actual", (() => { const d = base(); delete d.configuracion; return d; })(), true],
    ["formato ausente (se completa con el predeterminado)", { ...base(), configuracion: { escala: config().escala } }, false],
    ["escala personalizada válida", { ...base(), configuracion: { escala: { min: 0, max: 100, aprobacion: 60, decimales: 0 }, formato: { separador: ",", mostrarEscala: true } } }, false],
    ["campo desconocido en el objeto principal con valor nulo", { ...base(), futuro: null }, true],
    ["varios campos desconocidos en el objeto principal", { ...base(), a: 1, b: [2], c: "x" }, true],
    ["una lista en lugar de una evaluación", conMateria({ evaluaciones: [[]] }), true],
    // Lo que NO cuenta como cambio: completar lo que faltaba o equivalencias exactas.
    ["datos limpios", base(), false],
    ["materia sin id (se le asigna uno)", sin(base(), (d) => d.materias[0], "id"), false],
    ["evento sin los campos opcionales (hora, descripción, completado)", sin(sin(sin(base(), (d) => d.eventos[0], "hora"), (d) => d.eventos[0], "descripcion"), (d) => d.eventos[0], "completado"), false],
    ["evaluación sin nota (pendiente) o con nota null o vacía", { ...base(), materias: [{ id: "m", nombre: "Q", notaMinima: 3, evaluaciones: [{ id: "a", nombre: "A", porcentaje: 10 }, { id: "b", nombre: "B", porcentaje: 10, nota: null }, { id: "c", nombre: "C", porcentaje: 10, nota: "" }] }] }, false],
    ["notas en los límites exactos (0 y 5)", { ...base(), materias: [{ id: "m", nombre: "Q", notaMinima: 5, evaluaciones: [{ id: "a", nombre: "A", porcentaje: 0, nota: 0 }, { id: "b", nombre: "B", porcentaje: 100, nota: 5 }] }] }, false],
    ["número escrito como texto con el mismo valor", conEval({ nota: "4" }), false],
    ["sin materias ni eventos (lista vacía)", { schemaVersion: SCHEMA_ACTUAL, configuracion: config(), materias: [], eventos: [] }, false],
  ];

  for (const [nombre, datos, cambia] of casos) {
    const crudo = JSON.stringify(datos);

    it(`${nombre}: ${cambia ? "guarda copia exacta del original y no toca la clave principal" : "no genera copia ni aviso"}`, () => {
      const a = almacenEspia({ [CLAVE_DATOS]: crudo });
      const r = cargarDatos(a);
      expect(r.estado).toBe("ok");
      expect(a.getItem(CLAVE_DATOS)).toBe(crudo);
      expect(a.escrituras.filter((k) => k === CLAVE_DATOS)).toEqual([]);
      expect(r.descartados + r.corregidos > 0).toBe(cambia);
      if (cambia) expect(leerCopia(a, "saneamiento").crudo).toBe(crudo);
      else expect(leerCopia(a, "saneamiento")).toBeNull();
    });

    if (cambia) {
      it(`${nombre}: si no se puede guardar la copia, modo protegido y datos intactos`, () => {
        const a = almacenFalso({ [CLAVE_DATOS]: crudo }, (k) => k === claveCopia("saneamiento"));
        const r = cargarDatos(a);
        expect(r).toMatchObject({ estado: "protegido", razon: "sin_copia", puedeGuardar: false, crudo });
        expect(a.getItem(CLAVE_DATOS)).toBe(crudo);
      });
    }
  }

  it("una nota 99 NO se recorta: llega intacta a los datos, sin copia ni cambios (la escala decide si cabe)", () => {
    const original = JSON.stringify(conEval({ nota: 99 }));
    const a = almacenFalso({ [CLAVE_DATOS]: original });
    const r = cargarDatos(a);
    expect(r.datos.materias[0].evaluaciones[0].nota).toBe(99);
    expect(r.corregidos + r.descartados).toBe(0);
    guardarDatos(r.datos, a);
    expect(JSON.parse(a.getItem(CLAVE_DATOS)).materias[0].evaluaciones[0].nota).toBe(99);
  });

  it("una nota de 0.0 válida hoy no se toca ni genera copia", () => {
    const a = almacenFalso({ [CLAVE_DATOS]: JSON.stringify(conEval({ nota: 0 })) });
    const r = cargarDatos(a);
    expect(r.corregidos + r.descartados).toBe(0);
    expect(r.datos.materias[0].evaluaciones[0].nota).toBe(0);
  });

  it("datos antiguos (v0) con una nota que no cabe: se migra con copia y la nota se conserva intacta", () => {
    const original = JSON.stringify({ materias: conEval({ nota: 99 }).materias, eventos: [] });
    const a = almacenFalso({ [CLAVE_DATOS]: original });
    const r = cargarDatos(a);
    expect(r).toMatchObject({ estado: "ok", migrado: true, corregidos: 0, descartados: 0 });
    expect(r.datos.materias[0].evaluaciones[0].nota).toBe(99);
    expect(leerCopia(a, "migracion").crudo).toBe(original);
    expect(leerCopia(a, "saneamiento")).toBeNull(); // nada se corrigió: no hay qué recuperar aparte
  });
});

// ---------------------------------------------------------------------------
// Árbitro independiente: si algo que EXISTÍA en los datos desaparece o cambia, el contador debe saberlo.
// No usa el analizador: compara los datos de entrada con los de salida por su cuenta.
// ---------------------------------------------------------------------------
describe("garantía: ningún campo existente desaparece o cambia sin ser detectado (en todos los niveles)", () => {
  const sinValor = (v) => v === undefined || v === null || v === "";
  const esObjeto = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

  // Deja de `salida` solo lo que ya existía en `original`: lo que la limpieza únicamente COMPLETÓ
  // (un id nuevo, «completado: false»…) no cuenta como cambio.
  function restringir(salida, original) {
    if (Array.isArray(salida) && Array.isArray(original)) {
      return salida.length === original.length ? salida.map((x, i) => restringir(x, original[i])) : salida;
    }
    if (esObjeto(salida) && esObjeto(original)) {
      const r = {};
      for (const k of Object.keys(salida)) if (k in original) r[k] = restringir(salida[k], original[k]);
      return r;
    }
    return salida;
  }
  // ¿Es lo mismo? Un valor vacío (null, "" o ausente) equivale a «sin valor»; «4» y 4 son el mismo número.
  function mismo(salida, original) {
    if (sinValor(original)) return true;
    if (typeof salida === "number" && typeof original === "string") return original.trim() !== "" && Number(original) === salida;
    if (Array.isArray(salida) && Array.isArray(original)) return salida.length === original.length && salida.every((x, i) => mismo(x, original[i]));
    if (esObjeto(salida) && esObjeto(original)) {
      const claves = Object.keys(original);
      return Object.keys(salida).length === claves.length && claves.every((k) => k in salida && mismo(salida[k], original[k]));
    }
    return salida === original;
  }

  const copiar = (x) => JSON.parse(JSON.stringify(x));
  // Dos formas de datos válidos: la versión actual (con configuración) y la antigua (sin ella: se migra).
  // Las notas mínimas no valen 3.0 en la antigua para que la migración («3.0 = usa la general») no cambie nada aquí.
  const materiasBase = () => [
    { id: "m1", nombre: "Física", notaMinima: 3.5, evaluaciones: [{ id: "e1", nombre: "P1", porcentaje: 30, nota: 4 }, { id: "e2", nombre: "P2", porcentaje: 70, nota: "" }] },
    { id: "m2", nombre: "Química", notaMinima: 2.5, evaluaciones: [{ id: "e3", nombre: "Taller", porcentaje: 100, nota: 2.5 }] },
  ];
  const eventosBase = () => [
    { id: "v1", titulo: "Parcial", fecha: "2026-12-20", hora: "08:00", tipo: "Examen", prioridad: "Alta", descripcion: "Salón 3", completado: false },
    { id: "v2", titulo: "Entrega", fecha: "2026-12-22", hora: "", tipo: "Entrega", prioridad: "Media", descripcion: "", completado: true },
  ];
  const baseValida = (antigua = false) => (antigua
    ? { schemaVersion: 1, materias: materiasBase(), eventos: eventosBase() }
    : { schemaVersion: SCHEMA_ACTUAL, configuracion: { escala: { min: 0, max: 100, aprobacion: 60, decimales: 0 }, formato: { separador: ",", mostrarEscala: true } }, materias: materiasBase(), eventos: eventosBase() });
  const basura = [99, -1, 0, 5, 3.5, "abc", "", null, true, false, {}, [], "4", { a: 1 }, [1, 2]];

  // Nodos (objetos) y hojas de un árbol, con su camino, para elegir dónde alterar.
  function recorrer(nodo, ruta = [], salida = { objetos: [], hojas: [] }) {
    if (esObjeto(nodo)) {
      salida.objetos.push({ nodo, ruta });
      for (const k of Object.keys(nodo)) {
        if (esObjeto(nodo[k]) || Array.isArray(nodo[k])) recorrer(nodo[k], [...ruta, k], salida);
        else salida.hojas.push({ padre: nodo, clave: k });
      }
    } else if (Array.isArray(nodo)) {
      nodo.forEach((x, i) => {
        if (esObjeto(x) || Array.isArray(x)) recorrer(x, [...ruta, i], salida);
        else salida.hojas.push({ padre: nodo, clave: i });
      });
    }
    return salida;
  }

  function alterar(datos, azar) {
    const elegir = (lista) => lista[Math.floor(azar() * lista.length)];
    const operaciones = 1 + Math.floor(azar() * 3);
    for (let i = 0; i < operaciones; i += 1) {
      const { objetos, hojas } = recorrer(datos);
      const tipo = azar();
      if (tipo < 0.3) { const h = elegir(hojas); h.padre[h.clave] = copiar(elegir(basura)); }                   // cambiar un valor
      else if (tipo < 0.45) { const h = elegir(hojas); if (Array.isArray(h.padre)) h.padre.splice(h.clave, 1); else delete h.padre[h.clave]; } // quitar un campo
      else if (tipo < 0.75) { elegir(objetos).nodo[`desconocido_${i}`] = copiar(elegir(basura)); }               // campo desconocido en cualquier nivel
      else if (tipo < 0.9) { // elemento intruso en cualquiera de las listas
        const listas = [datos.materias, datos.eventos, ...datos.materias.filter((m) => esObjeto(m)).map((m) => m.evaluaciones)].filter(Array.isArray);
        const o = elegir(listas);
        o.splice(Math.floor(azar() * (o.length + 1)), 0, copiar(elegir(basura)));
      }
      else { delete datos.schemaVersion; }                                                                        // formato antiguo (v0)
    }
    return datos;
  }

  it("3000 datos alterados al azar: si la limpieza no cuenta nada, no se perdió ni cambió nada existente", () => {
    const azar = aleatorio(777);
    let sinCambios = 0;
    let conCambios = 0;
    let migrados = 0;
    for (let i = 0; i < 3000; i += 1) {
      const datos = alterar(baseValida(i % 2 === 0), azar);
      const crudo = JSON.stringify(datos);
      const a = almacenFalso({ [CLAVE_DATOS]: crudo });
      const r = cargarDatos(a);
      expect(a.getItem(CLAVE_DATOS)).toBe(crudo); // leer nunca modifica
      if (r.estado !== "ok") { expect(r.crudo).toBe(crudo); continue; }
      const original = JSON.parse(crudo);
      delete original.schemaVersion;
      if (r.migrado) migrados += 1;
      if (r.descartados + r.corregidos === 0) {
        sinCambios += 1;
        const conservado = restringir(r.datos, original);
        if (!mismo(conservado, original)) throw new Error(`Se perdió o cambió algo SIN detectarlo:\nentrada: ${crudo}\nsalida: ${JSON.stringify(r.datos)}`);
      } else {
        conCambios += 1;
        expect(leerCopia(a, "saneamiento").crudo).toBe(crudo); // y cuando sí se detecta, hay copia exacta
      }
    }
    // El generador debe ejercitar ambos caminos; si no, la prueba no demostraría nada.
    expect(sinCambios).toBeGreaterThan(150);
    expect(conCambios).toBeGreaterThan(800);
    expect(migrados).toBeGreaterThan(100); // el camino de datos antiguos también se ejercita
  });
});

describe("campos del objeto principal", () => {
  it("un campo desconocido en un archivo antiguo (v0) también exige copias y se cuenta", () => {
    const original = JSON.stringify({ materias: [materia], eventos: [evento], preferencias: { tema: "oscuro" } });
    const a = almacenFalso({ [CLAVE_DATOS]: original });
    expect(cargarDatos(a)).toMatchObject({ estado: "ok", migrado: true, corregidos: 1, descartados: 0 });
    expect(leerCopia(a, "migracion").crudo).toBe(original);
    expect(leerCopia(a, "saneamiento").crudo).toBe(original);
    expect(a.getItem(CLAVE_DATOS)).toBe(original);
  });

  it("el campo desconocido sigue recuperable en la copia aunque lo guardado ya no lo tenga", () => {
    const original = actual({ materias: [materia], eventos: [], preferencias: { tema: "oscuro" } });
    const a = almacenFalso({ [CLAVE_DATOS]: original });
    guardarDatos(cargarDatos(a).datos, a);
    expect(a.getItem(CLAVE_DATOS)).not.toContain("preferencias");
    expect(JSON.parse(leerCopia(a, "saneamiento").crudo).preferencias).toEqual({ tema: "oscuro" });
  });

  it("si no se puede guardar la copia, un campo desconocido en la raíz activa el modo protegido", () => {
    const original = actual({ materias: [], eventos: [], extra: 1 });
    const a = almacenFalso({ [CLAVE_DATOS]: original }, (k) => k === claveCopia("saneamiento"));
    expect(cargarDatos(a)).toMatchObject({ estado: "protegido", razon: "sin_copia", puedeGuardar: false });
    expect(a.getItem(CLAVE_DATOS)).toBe(original);
  });

  it("CAMPOS_RAIZ coincide con lo que realmente se guarda (si se añade un campo al guardado, hay que declararlo)", () => {
    expect(Object.keys(JSON.parse(serializar({ materias: [], eventos: [], configuracion: config() }))).sort()).toEqual([...CAMPOS_RAIZ].sort());
  });
});

// ---------------------------------------------------------------------------
// Migración 1 → 2: aparece la escala configurable (la predeterminada es la de siempre: 0.0–5.0)
// ---------------------------------------------------------------------------
describe("migración 1 → 2: escala configurable", () => {
  const eva = (nota, id = "e") => ({ id, nombre: "P", porcentaje: 50, nota });
  const mat = (id, notaMinima, evaluaciones) => ({ id, nombre: `Materia ${id}`, notaMinima, evaluaciones });
  const v1 = (materias) => JSON.stringify({ schemaVersion: 1, materias, eventos: [] });
  const ESCALA = { min: 0, max: 5, aprobacion: 3, decimales: 1 };

  it("el cuaderno pasa a la escala 0.0–5.0 (la que ya usaba) con formato por defecto, sin tocar ninguna nota", () => {
    const original = v1([mat("a", 3, [eva(4.5), eva(1)]), mat("b", 3.5, [eva(5)])]);
    const r = cargarDatos(almacenFalso({ [CLAVE_DATOS]: original }));
    expect(r).toMatchObject({ estado: "ok", migrado: true, versionOrigen: 1, corregidos: 0, descartados: 0 });
    expect(r.datos.configuracion).toEqual({ escala: ESCALA, formato: { separador: ".", mostrarEscala: false } });
    expect(r.datos.materias.map((m) => m.evaluaciones.map((e) => e.nota))).toEqual([[4.5, 1], [5]]);
  });

  it("un 0.0 es una nota válida: se conserva y la escala es la misma, sin ninguna decisión que tomar", () => {
    const r = cargarDatos(almacenFalso({ [CLAVE_DATOS]: v1([mat("a", 3, [eva(0), eva(4)])]) }));
    expect(r.datos.configuracion.escala).toEqual(ESCALA);
    expect(r.datos.materias[0].evaluaciones.map((e) => e.nota)).toEqual([0, 4]);
  });

  it("las notas que no caben en 0.0–5.0 (negativas o mayores que 5) se conservan tal cual: se señalan al calcular, no al migrar", () => {
    for (const nota of [-1, 5.1, 7, 99]) {
      const r = cargarDatos(almacenFalso({ [CLAVE_DATOS]: v1([mat("a", 3, [eva(nota)])]) }));
      expect(r.datos.configuracion.escala, String(nota)).toEqual(ESCALA);
      expect(r.datos.materias[0].evaluaciones[0].nota, String(nota)).toBe(nota);
      expect(r.corregidos, String(nota)).toBe(0);
    }
  });

  it("una nota mínima de materia que no es válida se conserva (se señala al calcular)", () => {
    for (const minima of [0, 0.5, 6]) {
      const r = cargarDatos(almacenFalso({ [CLAVE_DATOS]: v1([mat("a", minima, [eva(4)])]) }));
      expect(r.datos.materias[0].notaMinima, String(minima)).toBe(minima);
    }
  });

  it("la nota mínima igual a la general pasa a «usa la general»; las demás se conservan", () => {
    const original = v1([mat("a", 3, [eva(4)]), mat("b", 3.5, [eva(4)]), mat("c", "3", [eva(4)]), mat("d", null, [eva(4)]), mat("e", 4, [eva(4)])]);
    const r = cargarDatos(almacenFalso({ [CLAVE_DATOS]: original }));
    expect(r.datos.materias.map((m) => m.notaMinima)).toEqual([null, 3.5, null, null, 4]);
  });

  it("el cuaderno vacío (sin materias) pasa a la escala predeterminada", () => {
    expect(cargarDatos(almacenFalso({ [CLAVE_DATOS]: v1([]) })).datos.configuracion.escala).toEqual(ESCALA);
  });

  it("deja copia exacta del original antes de migrar", () => {
    const original = v1([mat("a", 3, [eva(0)])]);
    const a = almacenFalso({ [CLAVE_DATOS]: original });
    cargarDatos(a);
    expect(leerCopia(a, "migracion").crudo).toBe(original);
    expect(a.getItem(CLAVE_DATOS)).toBe(original);
  });

  it("si no se puede guardar la copia, no migra: modo protegido y datos intactos", () => {
    const original = v1([mat("a", 3, [eva(4)])]);
    const a = almacenFalso({ [CLAVE_DATOS]: original }, (k) => k === claveCopia("migracion"));
    expect(cargarDatos(a)).toMatchObject({ estado: "protegido", razon: "sin_copia" });
    expect(a.getItem(CLAVE_DATOS)).toBe(original);
  });

  it("un archivo de la versión 1 que ya trae «configuracion» no se migra: se protege en lugar de sobrescribirla", () => {
    const original = JSON.stringify({ schemaVersion: 1, configuracion: { escala: { min: 0, max: 100 } }, materias: [], eventos: [] });
    const a = almacenFalso({ [CLAVE_DATOS]: original });
    expect(cargarDatos(a)).toMatchObject({ estado: "protegido", razon: "migracion_fallida", crudo: original });
    expect(a.getItem(CLAVE_DATOS)).toBe(original);
  });

  it("migrar desde la versión 0 pasa por la 1 y llega a la 2", () => {
    const r = cargarDatos(almacenFalso({ [CLAVE_DATOS]: JSON.stringify({ materias: [mat("a", 3, [eva(4)])], eventos: [] }) }));
    expect(r).toMatchObject({ estado: "ok", migrado: true, versionOrigen: 0 });
    expect(r.datos.configuracion.escala).toEqual(ESCALA);
  });

  it("al guardar y volver a cargar, ya no migra ni cambia nada", () => {
    const a = almacenFalso({ [CLAVE_DATOS]: v1([mat("a", 3, [eva(0), eva(4)])]) });
    const primera = cargarDatos(a);
    guardarDatos(primera.datos, a);
    const segunda = cargarDatos(a);
    expect(segunda).toMatchObject({ migrado: false, descartados: 0, corregidos: 0 });
    expect(segunda.datos).toEqual(primera.datos);
  });

  it("migrarAEscala es pura: no modifica lo que recibe", () => {
    const entrada = { schemaVersion: 1, materias: [mat("a", 3, [eva(4)])], eventos: [] };
    const copia = JSON.parse(JSON.stringify(entrada));
    const salida = migrarAEscala(entrada);
    expect(entrada).toEqual(copia);
    expect(salida.materias[0]).not.toBe(entrada.materias[0]);
    expect(salida.schemaVersion).toBe(2);
  });

  it("no revienta con datos de forma extraña: lo resuelve la limpieza posterior", () => {
    expect(() => migrarAEscala({ schemaVersion: 1, materias: "x", eventos: [] })).not.toThrow();
    expect(() => migrarAEscala({ schemaVersion: 1, materias: [null, 7, "x", [], { evaluaciones: 5 }], eventos: [] })).not.toThrow();
    expect(cargarDatos(almacenFalso({ [CLAVE_DATOS]: JSON.stringify({ schemaVersion: 1, materias: "x", eventos: [] }) })).estado).toBe("protegido");
  });

  it("cada cuaderno recibe su propia copia de la configuración (no comparten objetos)", () => {
    const a = cargarDatos(almacenFalso()).datos.configuracion;
    const b = cargarDatos(almacenFalso()).datos.configuracion;
    expect(a).toEqual(b);
    expect(a).not.toBe(b);
    expect(a.escala).not.toBe(b.escala);
    expect(Object.isFrozen(a.escala)).toBe(false);
  });
});

describe("copia del cambio de escala", () => {
  const personalizada = { escala: { min: 0, max: 100, aprobacion: 60, decimales: 0 }, formato: { separador: ",", mostrarEscala: false } };
  const estado = (configuracion) => ({ materias: [{ ...materia, notaMinima: null }], eventos: [evento], configuracion });

  it("«escala» es uno de los motivos de copia", () => {
    expect(MOTIVOS_COPIA).toContain("escala");
  });
  it("una copia de escala se puede leer de vuelta con todos sus datos validados", () => {
    const a = almacenFalso();
    expect(guardarCopia(a, "escala", serializar(estado(personalizada)))).toBe(true);
    const datos = datosDeCopia(leerCopia(a, "escala"));
    expect(datos.configuracion).toEqual(personalizada);
    expect(datos.materias).toEqual(estado(personalizada).materias);
    expect(datos.eventos).toEqual([evento]);
  });
  it("describirCopia da la escala y la fecha", () => {
    const a = almacenFalso();
    guardarCopia(a, "escala", serializar(estado(personalizada)), new Date("2026-12-10T15:00:00Z"));
    const d = describirCopia(leerCopia(a, "escala"));
    expect(d.escala).toEqual(personalizada.escala);
    expect(d.formato).toEqual(personalizada.formato);
    expect(d.guardadoEn.toISOString()).toBe("2026-12-10T15:00:00.000Z");
  });
  it("una copia ausente, dañada o con datos inválidos devuelve null y nunca lanza", () => {
    expect(datosDeCopia(null)).toBeNull();
    expect(datosDeCopia({ crudo: 5 })).toBeNull();
    expect(datosDeCopia({ crudo: "{{{ no es json" })).toBeNull();
    expect(datosDeCopia({ crudo: JSON.stringify({ schemaVersion: 99, materias: [], eventos: [] }) })).toBeNull();
    expect(describirCopia({ crudo: "{{{" })).toBeNull();
    expect(describirCopia(undefined)).toBeNull();
  });
  it("leer una copia no toca el almacenamiento real", () => {
    const a = almacenEspia();
    guardarCopia(a, "escala", serializar(estado(personalizada)));
    const antes = a.escrituras.length;
    datosDeCopia(leerCopia(a, "escala"));
    describirCopia(leerCopia(a, "escala"));
    expect(a.escrituras.length).toBe(antes);
  });
  it("la copia de escala es independiente de las demás (una no pisa a la otra)", () => {
    const a = almacenFalso();
    guardarCopia(a, "migracion", "uno");
    guardarCopia(a, "escala", "dos");
    expect(leerCopia(a, "migracion").crudo).toBe("uno");
  });
});

describe("leerDatosExternos", () => {
  it("valida datos v2 limpios sin tocar el almacenamiento global", () => {
    localStorage.clear();
    const raw = serializar({
      materias: [{ id: "m1", nombre: "Física", notaMinima: null, evaluaciones: [] }],
      eventos: [],
      configuracion: { escala: { min: 0, max: 100, aprobacion: 60, decimales: 0 }, formato: { separador: ",", mostrarEscala: true } },
    });
    const r = leerDatosExternos(raw);
    expect(r.estado).toBe("ok");
    expect(r.migrado).toBe(false);
    expect(r.descartados).toBe(0);
    expect(r.corregidos).toBe(0);
    expect(r.datos.materias[0].nombre).toBe("Física");
    expect(localStorage.getItem(CLAVE_DATOS)).toBeNull();
  });

  it("marca como protegido JSON inválido, versión futura y eliminación (null)", () => {
    expect(leerDatosExternos(null)).toMatchObject({ estado: "protegido", razon: "eliminado" });
    expect(leerDatosExternos("{{{ no json")).toMatchObject({ estado: "protegido", razon: "ilegible" });
    expect(leerDatosExternos(JSON.stringify({ schemaVersion: 99, materias: [], eventos: [] }))).toMatchObject({ estado: "protegido", razon: "incompatible" });
  });

  it("detecta migraciones o saneamientos sin escribir en localStorage", () => {
    localStorage.clear();
    const antiguo = JSON.stringify({ materias: [{ id: "m1", nombre: "Química", notaMinima: 3, evaluaciones: [] }], eventos: [] });
    const r = leerDatosExternos(antiguo);
    expect(r.estado).toBe("ok");
    expect(r.migrado).toBe(true);
    expect(localStorage.getItem(CLAVE_DATOS)).toBeNull();
    expect(localStorage.getItem(claveCopia("migracion"))).toBeNull();
  });
});
