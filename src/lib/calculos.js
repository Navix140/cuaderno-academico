// Cálculos puros de notas: sin efectos secundarios ni dependencias de React.
export function calcularMateria(materia) {
  const evals = Array.isArray(materia.evaluaciones) ? materia.evaluaciones : [];
  const porcentajeTotal = evals.reduce((s, e) => s + Number(e.porcentaje || 0), 0);
  const evaluadas = evals.filter((e) => e.nota !== "" && e.nota !== null && e.nota !== undefined);
  const porcentajeEvaluado = evaluadas.reduce((s, e) => s + Number(e.porcentaje || 0), 0);
  const notaAcumulada = evaluadas.reduce((s, e) => s + Number(e.nota) * (Number(e.porcentaje) / 100), 0);
  const porcentajePendiente = Math.max(0, 100 - porcentajeEvaluado);

  let distribucionMsg = null;
  let distribucionOk = true;
  if (evals.length > 0) {
    if (porcentajeTotal < 100) {
      distribucionMsg = `Falta distribuir el ${(100 - porcentajeTotal).toFixed(0)}%.`;
      distribucionOk = false;
    } else if (porcentajeTotal > 100) {
      distribucionMsg = `La distribución supera el 100% (lleva ${porcentajeTotal.toFixed(0)}%).`;
      distribucionOk = false;
    } else {
      distribucionMsg = "Distribución completa.";
    }
  }

  let estadoKey = "sin_datos";
  let notaNecesaria = null;
  if (evals.length > 0) {
    if (porcentajePendiente <= 0) {
      estadoKey = notaAcumulada >= materia.notaMinima - 0.001 ? "aprobada" : "imposible";
    } else if (evaluadas.length > 0 && notaAcumulada >= materia.notaMinima - 0.001) {
      // La nota mínima ya está asegurada: lo que falta solo puede sumar.
      estadoKey = "aprobada";
    } else {
      const maxPosible = notaAcumulada + (porcentajePendiente / 100) * 5;
      if (maxPosible < materia.notaMinima - 0.001) {
        estadoKey = "imposible";
      } else {
        const necesaria = (materia.notaMinima - notaAcumulada) / (porcentajePendiente / 100);
        notaNecesaria = Math.max(0, necesaria);
        if (notaNecesaria <= 3) estadoKey = "bien";
        else if (notaNecesaria <= 4) estadoKey = "mejorar";
        else estadoKey = "riesgo";
      }
    }
  }

  // Lo máximo que se puede llegar a tener si se saca 5.0 en todo lo pendiente.
  const notaMaxima = notaAcumulada + (porcentajePendiente / 100) * 5;

  return { porcentajeTotal, porcentajeEvaluado, porcentajePendiente, notaAcumulada, notaMaxima, notaNecesaria, estadoKey, distribucionMsg, distribucionOk };
}
