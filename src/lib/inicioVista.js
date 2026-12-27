// Lógica pura de la pantalla de Inicio: saludo, resumen de la agenda y orden de las materias.
import { diasEntre } from "./fechas.js";
import { calcularMateria, formatearPorcentaje } from "./calculos.js";

export const DIAS_VENTANA = 7; // «esta semana» = hoy y los 6 días siguientes

export function saludoPorHora(hora) {
  if (hora >= 5 && hora < 12) return "Buenos días";
  if (hora >= 12 && hora < 19) return "Buenas tardes";
  return "Buenas noches";
}

export const actividades = (n) => `${n} ${n === 1 ? "actividad" : "actividades"}`;

// Por día; dentro de cada día, lo pendiente primero y lo completado al final.
const porFechaYHora = (a, b) =>
  a.fecha.localeCompare(b.fecha)
  || Number(Boolean(a.completado)) - Number(Boolean(b.completado))
  || (a.hora || "").localeCompare(b.hora || "")
  || a.titulo.localeCompare(b.titulo);

// Eventos de hoy y de la semana (los completados se siguen viendo, atenuados), con sus conteos.
// El resumen y las frases cuentan solo lo pendiente; «siguiente» es el primer pendiente después de la ventana.
export function resumenAgenda(eventos, hoy) {
  const futuros = eventos.filter((e) => e.fecha >= hoy).sort(porFechaYHora);
  const semana = futuros.filter((e) => diasEntre(hoy, e.fecha) < DIAS_VENTANA);
  const deHoy = semana.filter((e) => e.fecha === hoy);
  const pendientes = (lista) => lista.filter((e) => !e.completado).length;
  return {
    hoy: deHoy,
    semana,
    pendientesHoy: pendientes(deHoy),
    pendientesSemana: pendientes(semana),
    completadasHoy: deHoy.length - pendientes(deHoy),
    siguiente: futuros.find((e) => !e.completado && diasEntre(hoy, e.fecha) >= DIAS_VENTANA) ?? null,
    hayEventos: eventos.length > 0,
  };
}

// Agrupa una lista ordenada de eventos por día: [[fecha, [eventos]], ...]
export function agruparPorDia(eventos) {
  const mapa = new Map();
  for (const e of eventos) {
    if (!mapa.has(e.fecha)) mapa.set(e.fecha, []);
    mapa.get(e.fecha).push(e);
  }
  return [...mapa.entries()];
}

export function fraseResumen(res) {
  const { pendientesHoy, pendientesSemana, completadasHoy } = res;
  if (pendientesHoy > 0) {
    const resto = pendientesSemana - pendientesHoy;
    return resto > 0
      ? `Hoy tienes ${actividades(pendientesHoy)} y ${resto} más en los próximos días.`
      : `Hoy tienes ${actividades(pendientesHoy)}.`;
  }
  if (completadasHoy > 0) {
    return pendientesSemana > 0 ? `¡Hoy ya cumpliste todo! Más adelante tienes ${actividades(pendientesSemana)} esta semana.` : "¡Hoy ya cumpliste todo!";
  }
  if (pendientesSemana > 0) return `Hoy estás libre; en los próximos 7 días tienes ${actividades(pendientesSemana)}.`;
  if (res.semana.length > 0) return "¡Estás al día! Completaste todo lo de esta semana.";
  if (res.siguiente) return "Semana tranquila: no tienes actividades en los próximos 7 días.";
  return res.hayEventos ? "No tienes actividades por delante. ¡Buen momento para adelantarte!" : "Todo listo para empezar el semestre.";
}

// «Hoy», «Mañana» o «En 3 días».
export function cuandoRelativo(iso, hoy) {
  const d = diasEntre(hoy, iso);
  if (d === 0) return "Hoy";
  if (d === 1) return "Mañana";
  return `En ${d} días`;
}

// Lo que más atención necesita primero; las materias sin evaluaciones, al final.
export const ORDEN_ESTADO = { revisar: -1, revisar_porcentajes: -1, imposible: 0, riesgo: 1, mejorar: 2, bien: 3, aprobada: 4, sin_datos: 5 };

export function ordenarPorAtencion(materias, escala) {
  return materias
    .map((m) => ({ ...m, calc: calcularMateria(m, escala) }))
    .sort((a, b) => ORDEN_ESTADO[a.calc.estadoKey] - ORDEN_ESTADO[b.calc.estadoKey]);
}

// Dato destacado de cada materia en la lista: etiqueta + valor.
export function datoDestacado(calc, fmt) {
  if (calc.estadoKey === "revisar") return { etiqueta: "Por revisar", valor: String(calc.fueraDeEscala.length + (calc.minimaFueraDeEscala ? 1 : 0)) };
  if (calc.estadoKey === "revisar_porcentajes") return { etiqueta: "Porcentajes", valor: `${formatearPorcentaje(calc.porcentajeTotal)}%` };
  if (calc.notaNecesaria !== null) return { etiqueta: "Necesitas", valor: fmt.necesaria(calc.notaNecesaria) };
  if (calc.estadoKey === "imposible") return { etiqueta: "Máximo", valor: fmt.calculo(calc.notaMaxima) };
  if (calc.estadoKey === "sin_datos") return { etiqueta: "Sin notas", valor: "—" };
  return { etiqueta: "Acumulada", valor: fmt.calculo(calc.notaAcumulada) };
}
