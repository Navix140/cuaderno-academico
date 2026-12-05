// Lógica pura de la pantalla de Inicio: saludo, resumen de la agenda y orden de las materias.
import { diasEntre } from "./fechas.js";
import { calcularMateria } from "./calculos.js";

export const DIAS_VENTANA = 7; // «esta semana» = hoy y los 6 días siguientes

export function saludoPorHora(hora) {
  if (hora >= 5 && hora < 12) return "Buenos días";
  if (hora >= 12 && hora < 19) return "Buenas tardes";
  return "Buenas noches";
}

export const actividades = (n) => `${n} ${n === 1 ? "actividad" : "actividades"}`;

const porFechaYHora = (a, b) => a.fecha.localeCompare(b.fecha) || (a.hora || "").localeCompare(b.hora || "") || a.titulo.localeCompare(b.titulo);

// Eventos de hoy y de la semana, y el primero que queda después de la ventana.
export function resumenAgenda(eventos, hoy) {
  const futuros = eventos.filter((e) => e.fecha >= hoy).sort(porFechaYHora);
  const semana = futuros.filter((e) => diasEntre(hoy, e.fecha) < DIAS_VENTANA);
  return {
    hoy: semana.filter((e) => e.fecha === hoy),
    semana,
    siguiente: futuros.find((e) => diasEntre(hoy, e.fecha) >= DIAS_VENTANA) ?? null,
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
  const nHoy = res.hoy.length;
  const nSemana = res.semana.length;
  if (nHoy > 0) {
    const resto = nSemana - nHoy;
    return resto > 0
      ? `Hoy tienes ${actividades(nHoy)} y ${resto} más en los próximos días.`
      : `Hoy tienes ${actividades(nHoy)}.`;
  }
  if (nSemana > 0) return `Hoy estás libre; en los próximos 7 días tienes ${actividades(nSemana)}.`;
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
export const ORDEN_ESTADO = { imposible: 0, riesgo: 1, mejorar: 2, bien: 3, aprobada: 4, sin_datos: 5 };

export function ordenarPorAtencion(materias) {
  return materias
    .map((m) => ({ ...m, calc: calcularMateria(m) }))
    .sort((a, b) => ORDEN_ESTADO[a.calc.estadoKey] - ORDEN_ESTADO[b.calc.estadoKey]);
}

// Dato destacado de cada materia en la lista: etiqueta + valor.
export function datoDestacado(calc) {
  if (calc.notaNecesaria !== null) return { etiqueta: "Necesitas", valor: calc.notaNecesaria.toFixed(2) };
  if (calc.estadoKey === "imposible") return { etiqueta: "Máximo", valor: calc.notaMaxima.toFixed(2) };
  if (calc.estadoKey === "sin_datos") return { etiqueta: "Sin notas", valor: "—" };
  return { etiqueta: "Acumulada", valor: calc.notaAcumulada.toFixed(2) };
}
