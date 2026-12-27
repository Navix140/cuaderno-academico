// Lógica pura de la pantalla de materia: textos, simulador y datos de las gráficas.
// Recibe la escala y el formateador (crearFormateador): ningún texto ni cálculo asume 0, 5 o 3.
import { formatearPorcentaje } from "./calculos.js";
import { estaEnEscala, exigirEscala, redondearArriba, tolerancia } from "./escala.js";

const pct = (n) => `${formatearPorcentaje(n)}%`;

// Mensaje principal de la materia. tono: "ok" | "atencion" | "riesgo" | "neutro"
export function mensajeMateria(materia, calc, fmt) {
  const min = fmt.nota(calc.notaMinima);
  const faltante = pct(calc.porcentajePendiente);
  const evals = Array.isArray(materia.evaluaciones) ? materia.evaluaciones : [];

  if (calc.estadoKey === "revisar") {
    const n = calc.fueraDeEscala.length;
    const partes = [];
    if (n === 1) partes.push(`Hay una nota fuera de la escala ${fmt.rango}: no la conté en el cálculo ni la cambié.`);
    if (n > 1) partes.push(`Hay ${n} notas fuera de la escala ${fmt.rango}: no las conté en el cálculo ni las cambié.`);
    if (calc.minimaFueraDeEscala) {
      partes.push(calc.notaMinima <= fmt.escala.min
        ? `La nota para aprobar de esta materia (${fmt.notaSola(calc.notaMinima)}) debe ser mayor que la mínima de la escala (${fmt.minimo}).`
        : `La nota mínima de esta materia (${fmt.notaSola(calc.notaMinima)}) está fuera de la escala ${fmt.rango}.`);
    }
    const totalProblemas = n + (calc.minimaFueraDeEscala ? 1 : 0);
    partes.push(totalProblemas > 1 ? "Corrígelas para ver tu estado real." : "Corrígela para ver tu estado real.");
    if (calc.distribucionExcedida && calc.distribucionMsg) partes.push(calc.distribucionMsg);
    return { tono: "atencion", titulo: "Revisa tus notas", detalle: partes.join(" ") };
  }
  if (calc.estadoKey === "revisar_porcentajes") {
    return { tono: "atencion", titulo: "Revisa los porcentajes", detalle: calc.distribucionMsg };
  }
  if (evals.length === 0) {
    return { tono: "neutro", titulo: "Aquí empieza tu materia", detalle: "Agrega tus evaluaciones y te diré cuánto necesitas para aprobar." };
  }
  if (calc.estadoKey === "aprobada") {
    return calc.porcentajePendiente <= 0
      ? { tono: "ok", titulo: "¡Materia aprobada!", detalle: `Terminaste con ${fmt.calculo(calc.notaAcumulada)}, por encima de la mínima (${min}).` }
      : { tono: "ok", titulo: "¡Ya aseguraste la nota mínima!", detalle: `Con lo que llevas, aun sacando lo mínimo en lo que falta terminas en ${fmt.calculo(calc.notaMinimaPosible)} o más, y la mínima es ${min}. Lo que falta solo suma.` };
  }
  if (calc.estadoKey === "imposible") {
    return calc.porcentajePendiente <= 0
      ? { tono: "riesgo", titulo: "La materia terminó", detalle: `Cerraste en ${fmt.calculo(calc.notaAcumulada)} y la mínima era ${min}.` }
      : { tono: "riesgo", titulo: "Aprobar ya no es posible", detalle: `Aun sacando ${fmt.maximo} en el ${faltante} que falta, alcanzarías como máximo ${fmt.calculo(calc.notaMaxima)} (la mínima es ${min}).` };
  }
  const necesita = `Necesitas ${fmt.necesaria(calc.notaNecesaria)} en el ${faltante} que falta para llegar a ${min}.`;
  if (calc.estadoKey === "bien") return { tono: "ok", titulo: "Vas bien", detalle: necesita };
  if (calc.estadoKey === "mejorar") return { tono: "atencion", titulo: "Toca apretar un poco", detalle: necesita };
  return { tono: "riesgo", titulo: "Exigente, pero se puede", detalle: necesita };
}

// Resultado de «¿qué pasa si en lo que falta saco X?»
export function proyeccion(calc, notaMinima, sim, escala) {
  exigirEscala(escala);
  const final = calc.notaAcumulada + sim * (calc.porcentajePendiente / 100);
  const aprueba = final >= notaMinima - tolerancia(escala);
  return { final, aprueba, falta: aprueba ? 0 : notaMinima - final };
}

// El simulador arranca justo en la nota que necesitas (redondeada hacia arriba a los decimales de la escala).
// Si ya no es posible aprobar, arranca en la nota máxima: lo mejor que todavía se puede lograr.
export function notaInicialSimulador(calc, notaMinima, escala) {
  exigirEscala(escala);
  if (calc.estadoKey === "imposible") return escala.max;
  const base = calc.notaNecesaria ?? notaMinima;
  return Math.min(escala.max, Math.max(escala.min, redondearArriba(base, escala.decimales)));
}

// Datos de la barra de evaluaciones: ancho proporcional al porcentaje.
// `fuera` marca las notas que no caben en la escala (se muestran, nunca se esconden ni se recortan).
export function segmentosEvaluaciones(materia, escala) {
  exigirEscala(escala);
  const evals = Array.isArray(materia.evaluaciones) ? materia.evaluaciones : [];
  const porcentajes = evals.map((e) => Number(e.porcentaje) || 0);
  const total = porcentajes.reduce((s, n) => s + n, 0);
  const base = Math.max(100, total); // si se pasa de 100, se escala para que quepa
  const segmentos = evals
    .map((e, i) => {
      const nota = e.nota === "" || e.nota === null || e.nota === undefined ? null : Number(e.nota);
      return {
        id: e.id,
        nombre: e.nombre,
        porcentaje: porcentajes[i],
        nota,
        fuera: nota !== null && !estaEnEscala(nota, escala),
        ancho: (porcentajes[i] / base) * 100,
      };
    })
    .filter((s) => s.porcentaje > 0);
  const sinRepartirPorcentaje = Math.max(0, 100 - total);
  return { segmentos, sinRepartirPorcentaje, sinRepartir: (sinRepartirPorcentaje / base) * 100 };
}
