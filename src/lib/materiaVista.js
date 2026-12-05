// Lógica pura de la pantalla de materia: textos, simulador y datos de las gráficas.
import { NOTA_MAX, limitar } from "./datos.js";

const f2 = (n) => n.toFixed(2);
const f1 = (n) => n.toFixed(1);
const pct = (n) => `${Math.round(n)}%`;

// Mensaje principal de la materia. tono: "ok" | "atencion" | "riesgo" | "neutro"
export function mensajeMateria(materia, calc) {
  const min = f1(materia.notaMinima);
  const faltante = pct(calc.porcentajePendiente);
  const evals = Array.isArray(materia.evaluaciones) ? materia.evaluaciones : [];

  if (evals.length === 0) {
    return { tono: "neutro", titulo: "Aquí empieza tu materia", detalle: "Agrega tus evaluaciones y te diré cuánto necesitas para aprobar." };
  }
  if (calc.estadoKey === "aprobada") {
    return calc.porcentajePendiente <= 0
      ? { tono: "ok", titulo: "¡Materia aprobada!", detalle: `Terminaste con ${f2(calc.notaAcumulada)}, por encima de la mínima (${min}).` }
      : { tono: "ok", titulo: "¡Ya aseguraste la nota mínima!", detalle: `Llevas ${f2(calc.notaAcumulada)} y la mínima es ${min}. Lo que falta solo suma.` };
  }
  if (calc.estadoKey === "imposible") {
    return calc.porcentajePendiente <= 0
      ? { tono: "riesgo", titulo: "La materia terminó", detalle: `Cerraste en ${f2(calc.notaAcumulada)} y la mínima era ${min}.` }
      : { tono: "riesgo", titulo: "Aprobar ya no es posible", detalle: `Ni con 5.0 en el ${faltante} que falta llegarías a ${f2(calc.notaMaxima)} (la mínima es ${min}).` };
  }
  const necesita = `Necesitas ${f2(calc.notaNecesaria)} en el ${faltante} que falta para llegar a ${min}.`;
  if (calc.estadoKey === "bien") return { tono: "ok", titulo: "Vas bien", detalle: necesita };
  if (calc.estadoKey === "mejorar") return { tono: "atencion", titulo: "Toca apretar un poco", detalle: necesita };
  return { tono: "riesgo", titulo: "Exigente, pero se puede", detalle: necesita };
}

// Resultado de «¿qué pasa si en lo que falta saco X?»
export function proyeccion(calc, notaMinima, sim) {
  const final = calc.notaAcumulada + sim * (calc.porcentajePendiente / 100);
  const aprueba = final >= notaMinima - 0.001;
  return { final, aprueba, falta: aprueba ? 0 : notaMinima - final };
}

// El simulador arranca justo en la nota que necesitas (redondeada hacia arriba a un decimal).
// Si ya no es posible aprobar, arranca en 5.0: lo mejor que todavía se puede lograr.
export function notaInicialSimulador(calc, notaMinima) {
  if (calc.estadoKey === "imposible") return NOTA_MAX;
  const base = calc.notaNecesaria ?? notaMinima;
  return limitar(Math.ceil(base * 10 - 1e-9) / 10, 0, NOTA_MAX);
}

// Posición (0–100) de una nota sobre la escala 0–5.
export const posicionEnEscala = (nota) => (limitar(nota, 0, NOTA_MAX) / NOTA_MAX) * 100;

// Datos de la barra de evaluaciones: ancho proporcional al porcentaje.
export function segmentosEvaluaciones(materia) {
  const evals = Array.isArray(materia.evaluaciones) ? materia.evaluaciones : [];
  const porcentajes = evals.map((e) => Number(e.porcentaje) || 0);
  const total = porcentajes.reduce((s, n) => s + n, 0);
  const base = Math.max(100, total); // si se pasa de 100, se escala para que quepa
  const segmentos = evals
    .map((e, i) => ({
      id: e.id,
      nombre: e.nombre,
      porcentaje: porcentajes[i],
      nota: e.nota === "" || e.nota === null || e.nota === undefined ? null : Number(e.nota),
      ancho: (porcentajes[i] / base) * 100,
    }))
    .filter((s) => s.porcentaje > 0);
  const sinRepartirPorcentaje = Math.max(0, 100 - total);
  return { segmentos, sinRepartirPorcentaje, sinRepartir: (sinRepartirPorcentaje / base) * 100 };
}
