// Cambiar de escala sin reinterpretar ni perder notas por accidente. Funciones puras: no tocan
// nada, solo calculan qué pasaría; quien las llama decide si aplicarlo (y antes guarda una copia).
//
// Dos maneras de cambiar de escala cuando ya hay notas:
//  - "convertir": cada nota se lleva proporcionalmente (3.5 de 0–5 pasa a 70 de 0–100).
//  - "conservar": las notas quedan con el mismo valor. Si alguna no cabe en la escala nueva, la
//    persona decide, una por una, qué hacer con ella; mientras haya alguna sin decidir, no se aplica.
import { aprobacionValida, comoNota, decimalesDe, estaEnEscala, rangoDe, redondear } from "./escala.js";

// Quita el ruido de la aritmética de decimales sin redondear de verdad (precisión completa).
const limpiar = (n) => Number(n.toPrecision(12));

export const convertirNota = (valor, de, a) => limpiar(a.min + ((valor - de.min) / rangoDe(de)) * rangoDe(a));

export const escalasIguales = (a, b) => a.min === b.min && a.max === b.max && a.aprobacion === b.aprobacion && a.decimales === b.decimales;

// Cambiar el mínimo o el máximo cambia lo que significa cada nota. Cambiar solo la nota para aprobar
// o los decimales no reinterpreta ninguna nota.
export const cambiaElSentidoDeLasNotas = (a, b) => a.min !== b.min || a.max !== b.max;

// Nota para aprobar sugerida para una escala nueva: la actual, llevada proporcionalmente
// y redondeada a los decimales de la escala destino cuando se especifican.
export const sugerirAprobacion = (actual, nueva) => {
  const valor = convertirNota(actual.aprobacion, actual, nueva);
  return Number.isInteger(nueva.decimales) && nueva.decimales >= 0 ? redondear(valor, nueva.decimales) : valor;
};

// Clave estable de una nota y de una materia (los ids de evaluación podrían repetirse entre materias).
export const claveNota = (materiaId, evaluacionId) => `${materiaId}::${evaluacionId}`;

const paso = (escala) => 10 ** -escala.decimales;
const limitar = (v, min, max) => Math.min(max, Math.max(min, v));

// Qué ocurriría con lo registrado al pasar de `escalaActual` a `escalaNueva`.
export function analizarCambio({ materias, escalaActual, escalaNueva }) {
  const notas = [];
  const minimas = [];
  for (const m of Array.isArray(materias) ? materias : []) {
    if (!m || typeof m !== "object") continue;
    const propia = comoNota(m.notaMinima);
    if (Number.isFinite(propia)) minimas.push({ materiaId: m.id, materiaNombre: m.nombre, valor: propia, valida: aprobacionValida(propia, escalaActual) });
    for (const e of Array.isArray(m.evaluaciones) ? m.evaluaciones : []) {
      const nota = comoNota(e?.nota);
      if (Number.isFinite(nota)) {
        notas.push({ materiaId: m.id, materiaNombre: m.nombre, evaluacionId: e.id, evaluacionNombre: e.nombre, nota, cabe: estaEnEscala(nota, escalaActual) });
      }
    }
  }
  return {
    totalNotas: notas.length,
    totalMinimas: minimas.length,
    // Ejemplos reales (de las notas que hoy caben) para mostrar cómo quedarían.
    ejemplos: notas.filter((n) => n.cabe).slice(0, 4).map((n) => ({ ...n, convertida: convertirNota(n.nota, escalaActual, escalaNueva) })),
    // Lo que NO cabría en la escala nueva si se conservaran los valores tal cual.
    conservar: {
      notasFuera: notas.filter((n) => n.cabe && !estaEnEscala(n.nota, escalaNueva)),
      minimasFuera: minimas.filter((m) => m.valida && !aprobacionValida(m.valor, escalaNueva)),
    },
    // Lo que ya hoy está fuera de la escala actual: no se toca (sigue señalado).
    yaFueraDeEscala: notas.filter((n) => !n.cabe).length + minimas.filter((m) => !m.valida).length,
    // Notas con más decimales de los que mostrará la escala nueva (se conservan con su valor exacto).
    decimalesExtra: notas.filter((n) => decimalesDe(n.nota) > escalaNueva.decimales).length,
  };
}

// Aplica el cambio y devuelve { ok: true, materias } o { ok: false, faltan } si "conservar" deja
// notas sin decidir. Nunca modifica lo que recibe. Lo que hoy ya está fuera de la escala actual no se toca.
//   decisiones.notas[claveNota(materiaId, evaluacionId)]  = "ajustar" | "pendiente"
//   decisiones.minimas[materiaId]                         = "general" | "ajustar"
export function aplicarCambio({ materias, escalaActual, escalaNueva, estrategia, decisiones = {} }) {
  if (estrategia === "convertir") {
    return {
      ok: true,
      materias: materias.map((m) => ({
        ...m,
        notaMinima: Number.isFinite(comoNota(m.notaMinima)) && aprobacionValida(comoNota(m.notaMinima), escalaActual)
          ? convertirNota(comoNota(m.notaMinima), escalaActual, escalaNueva)
          : m.notaMinima,
        evaluaciones: (m.evaluaciones ?? []).map((e) => {
          const nota = comoNota(e.nota);
          return Number.isFinite(nota) && estaEnEscala(nota, escalaActual) ? { ...e, nota: convertirNota(nota, escalaActual, escalaNueva) } : e;
        }),
      })),
    };
  }

  const { conservar } = analizarCambio({ materias, escalaActual, escalaNueva });
  const faltan = [];
  const notas = decisiones.notas ?? {};
  const minimas = decisiones.minimas ?? {};
  for (const n of conservar.notasFuera) if (!["ajustar", "pendiente"].includes(notas[claveNota(n.materiaId, n.evaluacionId)])) faltan.push({ tipo: "nota", ...n });
  for (const m of conservar.minimasFuera) if (!["general", "ajustar"].includes(minimas[m.materiaId])) faltan.push({ tipo: "minima", ...m });
  if (faltan.length > 0) return { ok: false, faltan };

  return {
    ok: true,
    materias: materias.map((m) => {
      const propia = comoNota(m.notaMinima);
      const decisionMinima = minimas[m.id];
      let notaMinima = m.notaMinima;
      if (Number.isFinite(propia) && aprobacionValida(propia, escalaActual) && !aprobacionValida(propia, escalaNueva)) {
        notaMinima = decisionMinima === "general" ? null : limitar(propia, escalaNueva.min + paso(escalaNueva), escalaNueva.max);
      }
      return {
        ...m,
        notaMinima,
        evaluaciones: (m.evaluaciones ?? []).map((e) => {
          const nota = comoNota(e.nota);
          if (!Number.isFinite(nota) || !estaEnEscala(nota, escalaActual) || estaEnEscala(nota, escalaNueva)) return e;
          const d = notas[claveNota(m.id, e.id)];
          return d === "pendiente" ? { ...e, nota: "" } : { ...e, nota: limitar(nota, escalaNueva.min, escalaNueva.max) };
        }),
      };
    }),
  };
}
