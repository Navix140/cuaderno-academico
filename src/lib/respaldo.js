// Respaldo de datos: crear, leer (validando todo) y recordar cuándo se hizo.
import { FECHA_ISO, sanitizarEventos, sanitizarMaterias, uid } from "./datos.js";
import { obtenerAlmacen } from "./almacenamiento.js";
import { diasEntre, isoLocal } from "./fechas.js";

export const APP_ID = "cuaderno-academico";
export const VERSION_RESPALDO = 1;
export const LIMITE_BYTES = 5 * 1024 * 1024; // un respaldo real pesa unos pocos KB
export const CLAVE_FECHA = "cuaderno-academico-respaldo"; // { fecha: "AAAA-MM-DD" }
export const CLAVE_ANTERIOR = "cuaderno-academico-anterior"; // { guardadoEn, materias, eventos }

export function crearRespaldo({ materias, eventos }, ahora = new Date()) {
  return { aplicacion: APP_ID, version: VERSION_RESPALDO, exportadoEn: ahora.toISOString(), materias, eventos };
}

export const nombreArchivo = (ahora = new Date()) => `cuaderno-respaldo-${isoLocal(ahora)}.json`;

export const contar = (n, singular, plural) => `${n} ${n === 1 ? singular : plural}`;

// Si hay ids repetidos (archivo editado a mano o dañado) se reasignan; React los usa como claves.
export function asegurarIdsUnicos(lista) {
  const vistos = new Set();
  const nuevoId = (id) => {
    let r = id;
    while (!r || vistos.has(r)) r = uid();
    vistos.add(r);
    return r;
  };
  return lista.map((item) => {
    const copia = { ...item, id: nuevoId(item.id) };
    if (Array.isArray(item.evaluaciones)) {
      const idsEval = new Set();
      copia.evaluaciones = item.evaluaciones.map((e) => {
        let id = e.id;
        while (!id || idsEval.has(id)) id = uid();
        idsEval.add(id);
        return { ...e, id };
      });
    }
    return copia;
  });
}

const error = (mensaje) => ({ ok: false, error: mensaje });

// Lee y valida el texto de un archivo. Nunca lanza: devuelve { ok:false, error } o { ok:true, ... }.
export function leerRespaldo(texto) {
  if (typeof texto !== "string" || texto.trim() === "") return error("El archivo está vacío.");
  let datos;
  try {
    datos = JSON.parse(texto);
  } catch {
    return error("El archivo no es un respaldo válido (no se pudo leer como JSON).");
  }
  if (!datos || typeof datos !== "object" || Array.isArray(datos)) return error("El archivo no parece un respaldo del cuaderno.");
  if (datos.aplicacion !== undefined && datos.aplicacion !== APP_ID) return error("Este archivo no es un respaldo de este cuaderno.");
  if (datos.version !== undefined && (!Number.isInteger(datos.version) || datos.version > VERSION_RESPALDO)) {
    return error("Este respaldo se creó con una versión más nueva del cuaderno y no se puede leer aquí.");
  }
  const crudasM = Array.isArray(datos.materias) ? datos.materias : null;
  const crudasE = Array.isArray(datos.eventos) ? datos.eventos : null;
  if (!crudasM && !crudasE) return error("No se encontraron materias ni eventos en el archivo.");

  const materias = asegurarIdsUnicos(sanitizarMaterias(crudasM ?? []));
  const eventos = asegurarIdsUnicos(sanitizarEventos(crudasE ?? []));
  const recibidos = (crudasM?.length ?? 0) + (crudasE?.length ?? 0);
  const ignorados = recibidos - materias.length - eventos.length;
  if (recibidos > 0 && materias.length + eventos.length === 0) return error("El archivo no contiene materias ni eventos válidos.");

  const fecha = typeof datos.exportadoEn === "string" ? new Date(datos.exportadoEn) : null;
  return { ok: true, materias, eventos, ignorados, exportadoEn: fecha && !Number.isNaN(fecha.getTime()) ? fecha : null };
}

// Cuándo fue el último respaldo, en palabras. nivel: "vacio" | "pendiente" | "reciente" | "antiguo"
export function estadoRespaldo(ultimaFecha, hayDatos, hoy) {
  if (!hayDatos) return { nivel: "vacio", texto: "Cuando tengas materias o eventos podrás descargar un respaldo." };
  if (!ultimaFecha) return { nivel: "pendiente", texto: "Aún no has hecho un respaldo." };
  const dias = Math.max(0, diasEntre(ultimaFecha, hoy));
  if (dias === 0) return { nivel: "reciente", texto: "Último respaldo: hoy." };
  if (dias === 1) return { nivel: "reciente", texto: "Último respaldo: ayer." };
  if (dias <= 30) return { nivel: "reciente", texto: `Último respaldo: hace ${dias} días.` };
  return { nivel: "antiguo", texto: `Último respaldo: hace ${dias} días. Conviene actualizarlo.` };
}

/* ---------- memoria del navegador (con try/catch: puede estar bloqueada o llena) ---------- */
export function leerUltimoRespaldo(almacen = obtenerAlmacen()) {
  try {
    const v = JSON.parse(almacen.getItem(CLAVE_FECHA));
    return typeof v?.fecha === "string" && FECHA_ISO.test(v.fecha) ? v.fecha : null;
  } catch {
    return null;
  }
}

export function guardarUltimoRespaldo(fecha, almacen = obtenerAlmacen()) {
  try {
    almacen.setItem(CLAVE_FECHA, JSON.stringify({ fecha }));
    return true;
  } catch {
    return false;
  }
}

// Copia de lo que había antes de importar, para poder volver atrás.
export function guardarAnterior({ materias, eventos }, ahora = new Date(), almacen = obtenerAlmacen()) {
  try {
    const texto = JSON.stringify({ guardadoEn: ahora.toISOString(), materias, eventos });
    almacen.setItem(CLAVE_ANTERIOR, texto);
    return almacen.getItem(CLAVE_ANTERIOR) === texto; // comprobado leyendo de vuelta
  } catch {
    return false; // si falla, la copia que ya existía sigue como estaba
  }
}

export function leerAnterior(almacen = obtenerAlmacen()) {
  try {
    const v = JSON.parse(almacen.getItem(CLAVE_ANTERIOR));
    const materias = sanitizarMaterias(v?.materias);
    const eventos = sanitizarEventos(v?.eventos);
    if (!materias || !eventos) return null;
    return { materias: asegurarIdsUnicos(materias), eventos: asegurarIdsUnicos(eventos), guardadoEn: v.guardadoEn };
  } catch {
    return null;
  }
}

export function borrarAnterior(almacen = obtenerAlmacen()) {
  try { almacen.removeItem(CLAVE_ANTERIOR); } catch { /* sin acceso: nada que borrar */ }
}
