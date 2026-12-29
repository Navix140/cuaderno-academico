// Almacenamiento versionado y protegido de los datos del cuaderno.
//
// Reglas que este módulo garantiza:
//  1. Leer NUNCA escribe en la clave principal.
//  2. Si lo guardado está dañado, es de una versión más nueva o no se puede migrar, se devuelve
//     estado "protegido": quien llame no debe guardar nada hasta que la persona decida qué hacer.
//  3. Antes de cambiar CUALQUIER cosa de lo guardado (migrar, quitar elementos inválidos, corregir
//     valores existentes como una nota fuera de rango) se guarda una copia del texto original,
//     idéntica byte a byte. Si esa copia no se puede guardar, no se continúa (modo protegido).
//  4. Si el navegador no permite acceder al almacenamiento, no se lee ni se escribe nada:
//     la app avisa y trabaja solo en pantalla.
//  5. Las migraciones son funciones puras: cada una convierte la versión N en la N+1.
//
// COPIAS DE SEGURIDAD — qué se conserva:
//  Hay una clave por motivo ("migracion", "saneamiento", "reemplazo", "escala"). CADA MOTIVO CONSERVA
//  ÚNICAMENTE LA COPIA MÁS RECIENTE: una segunda situación del mismo tipo reemplaza a la anterior.
//  Un historial de copias y una pantalla para recuperarlas quedan previstos para una etapa futura
//  de la hoja de ruta oficial (ver docs/HOJA_DE_RUTA.md).
import { SEED_MATERIAS, analizarConfiguracion, analizarEventos, analizarMaterias } from "./datos.js";
import { CONFIGURACION_PREDETERMINADA, ESCALA_PREDETERMINADA, FORMATO_PREDETERMINADO, comoNota } from "./escala.js";

export const CLAVE_DATOS = "cuaderno-academico";
// Versión 0 = datos antiguos sin `schemaVersion` ({ materias, eventos }).
// Versión 1 = con `schemaVersion`. Versión 2 = con `configuracion` (escala y formato de las notas).
export const SCHEMA_ACTUAL = 2;

// Una configuración nueva y sin compartir objetos (la constante está congelada).
export const configuracionNueva = () => ({ escala: { ...CONFIGURACION_PREDETERMINADA.escala }, formato: { ...CONFIGURACION_PREDETERMINADA.formato } });

export const MOTIVOS_COPIA = ["migracion", "saneamiento", "reemplazo", "escala"];
export const claveCopia = (motivo) => `${CLAVE_DATOS}-copia-${motivo}`;

// El navegador puede bloquear el almacenamiento: incluso LEER `localStorage` puede lanzar un error
// (SecurityError). Esta función nunca lanza: devuelve el almacén o null si no se puede usar.
export function obtenerAlmacen() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

// Versión 1 → 2: aparece la configuración de la escala.
//  - El cuaderno pasa a la escala predeterminada (0.0–5.0, se aprueba con 3.0), que es exactamente la que
//    ya usaba: no cambia ninguna nota ni ningún resultado.
//  - La nota mínima de cada materia que coincide con la general (3.0) pasa a «usa la general»
//    (null); las que tienen otro valor lo conservan.
export function migrarAEscala(datos) {
  // Un archivo de la versión 1 no produce `configuracion`: si la trae, algo ajeno lo tocó. Reemplazarla
  // en silencio perdería información, así que la migración se niega y los datos quedan protegidos.
  if (datos.configuracion !== undefined) throw new Error("Datos de la versión 1 con un campo «configuracion» inesperado");
  const materias = Array.isArray(datos.materias) ? datos.materias : null;
  const nuevas = materias === null
    ? datos.materias
    : materias.map((m) => (m && typeof m === "object" && comoNota(m.notaMinima) === ESCALA_PREDETERMINADA.aprobacion ? { ...m, notaMinima: null } : m));
  return {
    ...datos,
    schemaVersion: 2,
    configuracion: { escala: { ...ESCALA_PREDETERMINADA }, formato: { ...FORMATO_PREDETERMINADO } },
    materias: nuevas,
  };
}

// MIGRACIONES[n] convierte los datos de la versión n a la n+1 (sin tocar el original).
export const MIGRACIONES = {
  0: (datos) => ({ ...datos, schemaVersion: 1 }),
  1: migrarAEscala,
};

// Lo que se guarda. Sin configuración no se guarda nada (ver guardarDatos): una escala por
// defecto escrita por descuido cambiaría el significado de todas las notas.
export const serializar = ({ materias, eventos, configuracion }) => JSON.stringify({ schemaVersion: SCHEMA_ACTUAL, configuracion, materias, eventos });

const protegido = (razon, crudo, extra = {}) => ({ estado: "protegido", razon, crudo, datos: null, puedeGuardar: false, ...extra });

// Guarda el texto original tal cual y comprueba que quedó escrito. Devuelve true/false.
export function guardarCopia(almacen, motivo, crudo, ahora = new Date()) {
  try {
    const texto = JSON.stringify({ guardadoEn: ahora.toISOString(), motivo, crudo });
    almacen.setItem(claveCopia(motivo), texto);
    return almacen.getItem(claveCopia(motivo)) === texto;
  } catch {
    return false;
  }
}

// Lee una copia guardada (o null). Sirve para recuperar el texto original.
export function leerCopia(almacen, motivo) {
  try {
    const v = JSON.parse(almacen.getItem(claveCopia(motivo)));
    return v && typeof v.crudo === "string" ? v : null;
  } catch {
    return null;
  }
}

// Campos que el esquema actual conoce en el objeto principal. Cualquier otro se perdería al guardar,
// así que se cuenta como cambio (y exige copia del original antes de seguir). Al añadir un campo nuevo
// en una versión futura (por ejemplo, la configuración de escala), hay que agregarlo aquí.
export const CAMPOS_RAIZ = ["schemaVersion", "configuracion", "materias", "eventos"];

// Limpia la forma de los datos y cuenta TODO lo que cambia, en todos los niveles: objeto principal,
// materias, evaluaciones y eventos. Devuelve null si no tienen forma de cuaderno.
function normalizar(datos) {
  const { materias: crudasM, eventos: crudasE } = datos;
  if (crudasM === undefined && crudasE === undefined) return null;
  const m = analizarMaterias(crudasM === undefined ? [] : crudasM);
  const e = analizarEventos(crudasE === undefined ? [] : crudasE);
  if (!m || !e) return null;
  const c = analizarConfiguracion(datos.configuracion);
  return {
    materias: m.items,
    eventos: e.items,
    configuracion: c.config,
    descartados: m.descartados + e.descartados,
    corregidos: m.corregidos + e.corregidos + c.corregidos + Object.keys(datos).filter((k) => !CAMPOS_RAIZ.includes(k)).length,
  };
}

// Resultado: { estado: "vacio" | "ok" | "sin_acceso" | "protegido", datos, puedeGuardar, ... }
// razon (si es "protegido"): "ilegible" | "incompatible" | "migracion_fallida" | "sin_copia"
export function cargarDatos(almacen = obtenerAlmacen(), { migraciones = MIGRACIONES, schemaActual = SCHEMA_ACTUAL, ahora = new Date() } = {}) {
  // Sin acceso al almacenamiento: no se lee ni se escribe nada. Se empieza vacío (no con datos de
  // ejemplo, que parecerían reales) y quien llame debe avisar de que nada se está guardando.
  const sinAcceso = { estado: "sin_acceso", datos: { materias: [], eventos: [], configuracion: configuracionNueva() }, puedeGuardar: false };
  if (!almacen) return sinAcceso;
  let crudo;
  try {
    crudo = almacen.getItem(CLAVE_DATOS);
  } catch {
    return sinAcceso;
  }
  if (crudo === null) return { estado: "vacio", datos: { materias: SEED_MATERIAS, eventos: [], configuracion: configuracionNueva() }, puedeGuardar: true };

  let leido;
  try {
    leido = JSON.parse(crudo);
  } catch {
    return protegido("ilegible", crudo);
  }
  if (!leido || typeof leido !== "object" || Array.isArray(leido)) return protegido("ilegible", crudo);

  const version = leido.schemaVersion === undefined ? 0 : leido.schemaVersion;
  if (!Number.isInteger(version) || version < 0) return protegido("ilegible", crudo);
  if (version > schemaActual) return protegido("incompatible", crudo, { version });

  let datos = leido;
  try {
    for (let v = version; v < schemaActual; v += 1) {
      const paso = migraciones[v];
      if (typeof paso !== "function") throw new Error(`Falta la migración de la versión ${v}`);
      datos = paso(datos);
      if (!datos || typeof datos !== "object" || datos.schemaVersion !== v + 1) throw new Error(`La migración ${v} devolvió algo inválido`);
    }
  } catch {
    return protegido("migracion_fallida", crudo, { version });
  }

  const limpio = normalizar(datos);
  if (!limpio) return protegido("ilegible", crudo);

  const migrado = version < schemaActual;
  // Copia del original ANTES de que el primer guardado lo cambie. Si no se puede, no seguimos.
  if (migrado && !guardarCopia(almacen, "migracion", crudo, ahora)) return protegido("sin_copia", crudo, { version });
  // Cualquier valor existente que se corrija o elemento que se quite también cuenta como cambio.
  if (limpio.descartados + limpio.corregidos > 0 && !guardarCopia(almacen, "saneamiento", crudo, ahora)) return protegido("sin_copia", crudo, { version });

  return {
    estado: "ok",
    datos: { materias: limpio.materias, eventos: limpio.eventos, configuracion: limpio.configuracion },
    migrado,
    versionOrigen: version,
    descartados: limpio.descartados,
    corregidos: limpio.corregidos,
    puedeGuardar: true,
  };
}

// Guarda y comprueba leyendo de vuelta. Si falla, la clave principal conserva lo anterior.
// Nunca guarda sin configuración: sería escribir una escala que nadie eligió.
export function guardarDatos({ materias, eventos, configuracion }, almacen = obtenerAlmacen()) {
  if (!configuracion) return false;
  const texto = serializar({ materias, eventos, configuracion });
  try {
    almacen.setItem(CLAVE_DATOS, texto);
    return almacen.getItem(CLAVE_DATOS) === texto;
  } catch {
    return false;
  }
}

// Antes de reemplazar lo que hay guardado (importar un respaldo o empezar de cero) se copia el original.
// Devuelve true si ya se puede continuar (copia hecha o nada que copiar).
export function prepararReemplazo(crudo, almacen = obtenerAlmacen(), ahora = new Date()) {
  if (typeof crudo !== "string") return true;
  return guardarCopia(almacen, "reemplazo", crudo, ahora);
}

// ¿Este texto se puede escribir en un archivo sin que cambie? Un carácter UTF-16 suelto e inválido
// (por ejemplo, la mitad de un emoji) se convertiría en «�» al guardarlo como archivo.
export function esTextoSeguroParaArchivo(texto) {
  for (let i = 0; i < texto.length; i += 1) {
    const c = texto.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const d = texto.charCodeAt(i + 1);
      if (d >= 0xdc00 && d <= 0xdfff) { i += 1; continue; }
      return false;
    }
    if (c >= 0xdc00 && c <= 0xdfff) return false;
  }
  return true;
}

// Contenido para descargar los datos originales sin alterarlos:
//  - normal: el texto tal cual.
//  - si tiene caracteres inválidos: el mismo texto escrito como cadena JSON con escapes
//    (JSON.parse del archivo devuelve exactamente el original).
export function contenidoOriginal(crudo) {
  return esTextoSeguroParaArchivo(crudo) ? { texto: crudo, escapado: false } : { texto: JSON.stringify(crudo), escapado: true };
}

// Los datos completos y ya validados que guarda una copia (del motivo "escala"), o null si no hay copia
// o no se puede leer con seguridad. Pasa por el mismo cargador que lo guardado: validación y migración incluidas.
export function datosDeCopia(copia, ahora = new Date()) {
  if (!copia || typeof copia.crudo !== "string") return null;
  const memoria = new Map([[CLAVE_DATOS, copia.crudo]]);
  const almacenTemporal = { getItem: (k) => (memoria.has(k) ? memoria.get(k) : null), setItem: (k, v) => { memoria.set(k, String(v)); } };
  const r = cargarDatos(almacenTemporal, { ahora });
  return r.estado === "ok" ? r.datos : null;
}

// Qué escala tenían los datos de una copia y cuándo se guardó (para mostrarlo), o null.
export function describirCopia(copia) {
  const datos = datosDeCopia(copia);
  if (!datos) return null;
  const fecha = new Date(copia.guardadoEn);
  return { escala: datos.configuracion.escala, formato: datos.configuracion.formato, guardadoEn: Number.isNaN(fecha.getTime()) ? null : fecha };
}

// Valida datos provenientes de otra pestaña reutilizando cargarDatos sobre un almacén en memoria:
// nunca escribe en localStorage ni modifica el texto original externo.
export function leerDatosExternos(crudo, ahora = new Date()) {
  if (typeof crudo !== "string") return protegido("eliminado", null);
  const memoria = new Map([[CLAVE_DATOS, crudo]]);
  const almacenTemporal = {
    getItem: (k) => (memoria.has(k) ? memoria.get(k) : null),
    setItem: (k, v) => { memoria.set(k, String(v)); },
  };
  return cargarDatos(almacenTemporal, { ahora });
}
