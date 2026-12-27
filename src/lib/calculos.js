// Cálculos puros de notas: sin efectos secundarios ni dependencias de React.
// Todo se calcula con la escala que se recibe (mínimo, máximo y nota para aprobar): nada de 0, 5 o 3 fijos.
import { aprobacionValida, clasificarNecesaria, comoNota, estaEnEscala, exigirEscala, notaMinimaDe, tolerancia } from "./escala.js";

const TOL_PORCENTAJE = 1e-6;

// Formatea un porcentaje para mostrarlo sin ruido binario ni ocultar valores decimales pequeños como 0%.
export function formatearPorcentaje(valor) {
  if (!Number.isFinite(valor)) return "0";
  const abs = Math.abs(valor);
  if (abs === 0) return "0";
  if (abs < 0.01) return "<0.01";
  return String(Number(abs.toFixed(2)));
}

export function calcularMateria(materia, escala) {
  exigirEscala(escala); // sin escala no hay cálculo: nunca se asume una
  const evals = Array.isArray(materia.evaluaciones) ? materia.evaluaciones : [];
  const tol = tolerancia(escala);
  const notaMinima = notaMinimaDe(materia, escala);
  const porcentajeTotal = evals.reduce((s, e) => s + Number(e.porcentaje || 0), 0);

  // Solo cuentan las notas que caben en la escala. Una que no cabe NUNCA se recorta ni se
  // «arregla»: se deja fuera del cálculo y se señala, para que la persona decida qué hacer.
  const evaluadas = [];
  const fueraDeEscala = [];
  for (const e of evals) {
    const nota = comoNota(e.nota);
    if (!Number.isFinite(nota)) continue; // sin nota todavía
    const registro = { id: e.id, nombre: e.nombre, nota, porcentaje: Number(e.porcentaje || 0) };
    (estaEnEscala(nota, escala) ? evaluadas : fueraDeEscala).push(registro);
  }
  const porcentajeEvaluado = evaluadas.reduce((s, e) => s + e.porcentaje, 0);
  const notaAcumulada = evaluadas.reduce((s, e) => s + e.nota * (e.porcentaje / 100), 0);
  const porcentajePendiente = Math.max(0, 100 - porcentajeEvaluado);
  const fraccionPendiente = porcentajePendiente / 100;

  // Lo que se puede llegar a tener si en todo lo pendiente se saca la nota máxima…
  const notaMaxima = notaAcumulada + fraccionPendiente * escala.max;
  // …y lo menos que se puede terminar teniendo si se saca la mínima de la escala (el «piso»).
  // En una escala que empieza en 0 el piso es la propia acumulada; en una que empieza en 1,
  // lo pendiente nunca aporta menos de 1.0.
  const notaMinimaPosible = notaAcumulada + fraccionPendiente * escala.min;

  let distribucionMsg = null;
  let distribucionOk = true;
  const distribucionExcedida = evals.length > 0 && porcentajeTotal > 100 + TOL_PORCENTAJE;
  if (evals.length > 0) {
    if (porcentajeTotal < 100 - TOL_PORCENTAJE) {
      distribucionMsg = `Falta distribuir el ${formatearPorcentaje(100 - porcentajeTotal)}%.`;
      distribucionOk = false;
    } else if (distribucionExcedida) {
      distribucionMsg = `La distribución supera el 100% (lleva ${formatearPorcentaje(porcentajeTotal)}%). Corrige los porcentajes para consultar una proyección confiable.`;
      distribucionOk = false;
    } else {
      distribucionMsg = "Distribución completa.";
    }
  }

  let estadoKey = "sin_datos";
  let notaNecesaria = null;
  if (evals.length > 0) {
    if (porcentajePendiente <= 0) {
      estadoKey = notaAcumulada >= notaMinima - tol ? "aprobada" : "imposible";
    } else if (evaluadas.length > 0 && notaMinimaPosible >= notaMinima - tol) {
      // La nota mínima ya está asegurada: aunque en lo que falta saques lo menos posible, apruebas.
      estadoKey = "aprobada";
    } else if (notaMaxima < notaMinima - tol) {
      estadoKey = "imposible";
    } else {
      notaNecesaria = (notaMinima - notaAcumulada) / fraccionPendiente;
      estadoKey = clasificarNecesaria(notaNecesaria, escala);
    }
  }

  // Si algo de lo registrado no cabe en la escala, el estado no es confiable: se pide revisar.
  // Una distribución > 100% también invalida proyecciones, pero mantiene su propio estado para no confundirla.
  const minimaFueraDeEscala = !aprobacionValida(notaMinima, escala);
  if (fueraDeEscala.length > 0 || minimaFueraDeEscala) {
    estadoKey = "revisar";
    notaNecesaria = null;
  } else if (distribucionExcedida) {
    estadoKey = "revisar_porcentajes";
    notaNecesaria = null;
  }

  return {
    porcentajeTotal, porcentajeEvaluado, porcentajePendiente,
    notaAcumulada, notaMaxima, notaMinimaPosible, notaMinima, notaNecesaria,
    estadoKey, distribucionMsg, distribucionOk, distribucionExcedida,
    fueraDeEscala, minimaFueraDeEscala,
  };
}
