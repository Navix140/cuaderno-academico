// Constantes del modelo de datos y validación defensiva de lo guardado.
import { CONFIGURACION_PREDETERMINADA, FORMATO_PREDETERMINADO, SEPARADORES, validarEscala } from "./escala.js";

export const uid = () => Math.random().toString(36).slice(2, 10);
export const TIPOS_EVENTO = ["Examen", "Parcial", "Quiz", "Taller", "Trabajo", "Proyecto", "Entrega", "Presentación", "Tarea", "Otro"];
export const PRIORIDADES = ["Alta", "Media", "Baja"];

export const SEED_MATERIAS = [
  {
    id: uid(),
    nombre: "Cálculo Integral",
    notaMinima: null, // null = usa la nota mínima general del cuaderno
    evaluaciones: [
      { id: uid(), nombre: "Parcial 1", porcentaje: 30, nota: 3.5 },
      { id: uid(), nombre: "Parcial 2", porcentaje: 30, nota: "" },
      { id: uid(), nombre: "Final", porcentaje: 40, nota: "" },
    ],
  },
];

export const limitar = (n, min, max) => Math.min(max, Math.max(min, n));
export const esTexto = (v) => typeof v === "string";
export const comoNumero = (v) => (v === "" || v === null || v === undefined ? NaN : Number(v));
export const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/;

// Comprueba formato AAAA-MM-DD y existencia real en el calendario (incluye años bisiestos).
export function esFechaIsoValida(valor) {
  if (!esTexto(valor) || !FECHA_ISO.test(valor)) return false;
  const [anio, mes, dia] = valor.split("-").map(Number);
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return false;
  const fecha = new Date(Date.UTC(2000, 0, 1));
  fecha.setUTCFullYear(anio, mes - 1, dia);
  return (
    fecha.getUTCFullYear() === anio
    && fecha.getUTCMonth() === mes - 1
    && fecha.getUTCDate() === dia
  );
}

/* ============================================================
   Saneamiento: deja los datos con una forma segura Y avisa de todo lo que cambia.
   Una limpieza nunca debe alterar información en silencio. Por eso cada función cuenta:
     - descartados: elementos que no se pueden conservar y se quitan (materias, evaluaciones o eventos).
     - corregidos:  valores o campos que EXISTÍAN y se cambian o se pierden (un porcentaje recortado a 0–100,
                    un tipo de evento desconocido, un campo que la app no conoce…). Las notas fuera de escala
                    se conservan sin recortarse y se señalan aparte.
   Completar un campo que no estaba (un id nuevo, «completado: false») no cuenta: no se pierde nada.
   ============================================================ */
const CAMPOS_MATERIA = ["id", "nombre", "notaMinima", "evaluaciones"];
const CAMPOS_EVALUACION = ["id", "nombre", "porcentaje", "nota"];
const CAMPOS_EVENTO = ["id", "titulo", "fecha", "hora", "tipo", "prioridad", "descripcion", "completado"];

const sinValor = (v) => v === undefined || v === null || v === "";
const camposExtra = (obj, conocidos) => Object.keys(obj).filter((k) => !conocidos.includes(k)).length;
// 1 si había un valor numérico y el resultado es distinto (recortado, reemplazado o de otro tipo).
const cambioNumero = (original, resultado) => {
  if (sinValor(original)) return 0;
  const igual = typeof original === "number"
    ? original === resultado
    : typeof original === "string" && original.trim() !== "" && Number(original) === resultado;
  return igual ? 0 : 1;
};
const cambioTexto = (original) => (original === undefined || original === null || esTexto(original) ? 0 : 1);
const cambioLista = (original, permitidos) => (original === undefined || original === null || permitidos.includes(original) ? 0 : 1);
const cambioBooleano = (original) => (original === undefined || original === null || typeof original === "boolean" ? 0 : 1);
const cambioId = (original) => (sinValor(original) || esTexto(original) ? 0 : 1);

// Devuelve { items, descartados, corregidos }, o null si lo guardado no tiene forma de lista.
export function analizarMaterias(lista) {
  if (!Array.isArray(lista)) return null;
  let descartados = 0;
  let corregidos = 0;
  const items = [];
  for (const m of lista) {
    if (!(m && typeof m === "object" && esTexto(m.nombre))) { descartados += 1; continue; }
    // La nota mínima y las notas NO se recortan a ninguna escala: pueden no caber en la escala vigente
    // y eso se señala (calcularMateria / analizarCompatibilidad), pero el valor escrito se conserva.
    // null = «usa la nota mínima general del cuaderno».
    const minima = comoNumero(m.notaMinima);
    const notaMinima = Number.isFinite(minima) ? minima : null;
    corregidos += cambioNumero(m.notaMinima, notaMinima) + cambioId(m.id) + camposExtra(m, CAMPOS_MATERIA);

    let crudasEval = [];
    if (Array.isArray(m.evaluaciones)) crudasEval = m.evaluaciones;
    else if (!sinValor(m.evaluaciones)) corregidos += 1; // «evaluaciones» existía pero no era una lista: se pierde su contenido

    const evaluaciones = [];
    for (const e of crudasEval) {
      if (!(e && typeof e === "object")) { descartados += 1; continue; }
      if (Array.isArray(e)) corregidos += 1; // una lista no es una evaluación: se convierte en una en blanco
      const p = comoNumero(e.porcentaje);
      const n = comoNumero(e.nota);
      const porcentaje = Number.isFinite(p) ? limitar(p, 0, 100) : 0;
      const nota = Number.isFinite(n) ? n : "";
      corregidos += cambioNumero(e.porcentaje, porcentaje) + cambioNumero(e.nota, nota)
        + cambioTexto(e.nombre) + cambioId(e.id) + camposExtra(e, CAMPOS_EVALUACION);
      evaluaciones.push({ id: esTexto(e.id) && e.id ? e.id : uid(), nombre: esTexto(e.nombre) ? e.nombre : "", porcentaje, nota });
    }
    items.push({ id: esTexto(m.id) && m.id ? m.id : uid(), nombre: m.nombre, notaMinima, evaluaciones });
  }
  return { items, descartados, corregidos };
}

// Devuelve { items, descartados, corregidos }, o null si lo guardado no tiene forma de lista.
export function analizarEventos(lista) {
  if (!Array.isArray(lista)) return null;
  let descartados = 0;
  let corregidos = 0;
  const items = [];
  for (const e of lista) {
    if (!(e && typeof e === "object" && esTexto(e.titulo) && esFechaIsoValida(e.fecha))) { descartados += 1; continue; }
    corregidos += cambioTexto(e.hora) + cambioLista(e.tipo, TIPOS_EVENTO) + cambioLista(e.prioridad, PRIORIDADES)
      + cambioTexto(e.descripcion) + cambioBooleano(e.completado) + cambioId(e.id) + camposExtra(e, CAMPOS_EVENTO);
    items.push({
      id: esTexto(e.id) && e.id ? e.id : uid(),
      titulo: e.titulo,
      fecha: e.fecha,
      hora: esTexto(e.hora) ? e.hora : "",
      tipo: TIPOS_EVENTO.includes(e.tipo) ? e.tipo : "Otro",
      prioridad: PRIORIDADES.includes(e.prioridad) ? e.prioridad : "Media",
      descripcion: esTexto(e.descripcion) ? e.descripcion : "",
      completado: e.completado === true,
    });
  }
  return { items, descartados, corregidos };
}

// Devuelve una lista segura de materias, o null si lo guardado no tiene forma de lista.
export const sanitizarMaterias = (lista) => analizarMaterias(lista)?.items ?? null;

// Devuelve una lista segura de eventos, o null si lo guardado no tiene forma de lista.
export const sanitizarEventos = (lista) => analizarEventos(lista)?.items ?? null;

/* ---------- configuración (escala y formato) ---------- */
const CAMPOS_CONFIG = ["escala", "formato"];
const CAMPOS_ESCALA = ["min", "max", "aprobacion", "decimales"];
const CAMPOS_FORMATO = ["separador", "mostrarEscala"];
const esObjeto = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const copiarConfig = (c) => ({ escala: { ...c.escala }, formato: { ...c.formato } });

// Devuelve { config, corregidos }. Una configuración ausente o inválida se reemplaza por la
// predeterminada, y eso cuenta como cambio (para que haya copia del original y aviso).
export function analizarConfiguracion(cruda) {
  if (!esObjeto(cruda)) return { config: copiarConfig(CONFIGURACION_PREDETERMINADA), corregidos: 1 };
  let corregidos = camposExtra(cruda, CAMPOS_CONFIG);

  let escala;
  if (esObjeto(cruda.escala) && validarEscala(cruda.escala).ok) {
    const e = cruda.escala;
    escala = { min: e.min, max: e.max, aprobacion: e.aprobacion, decimales: e.decimales };
    corregidos += camposExtra(e, CAMPOS_ESCALA);
  } else {
    escala = { ...CONFIGURACION_PREDETERMINADA.escala };
    corregidos += 1;
  }

  const formato = { ...FORMATO_PREDETERMINADO };
  const f = cruda.formato;
  if (esObjeto(f)) {
    corregidos += camposExtra(f, CAMPOS_FORMATO);
    if (SEPARADORES.includes(f.separador)) formato.separador = f.separador;
    else if (f.separador !== undefined && f.separador !== null) corregidos += 1;
    if (typeof f.mostrarEscala === "boolean") formato.mostrarEscala = f.mostrarEscala;
    else if (f.mostrarEscala !== undefined && f.mostrarEscala !== null) corregidos += 1;
  } else if (f !== undefined && f !== null) {
    corregidos += 1;
  }
  return { config: { escala, formato }, corregidos };
}
