// Constantes del modelo de datos y validación defensiva de lo guardado.
export const uid = () => Math.random().toString(36).slice(2, 10);
export const TIPOS_EVENTO = ["Examen", "Parcial", "Quiz", "Taller", "Trabajo", "Proyecto", "Entrega", "Presentación", "Tarea", "Otro"];
export const PRIORIDADES = ["Alta", "Media", "Baja"];

export const SEED_MATERIAS = [
  {
    id: uid(),
    nombre: "Cálculo Integral",
    notaMinima: 3.0,
    evaluaciones: [
      { id: uid(), nombre: "Parcial 1", porcentaje: 30, nota: 3.5 },
      { id: uid(), nombre: "Parcial 2", porcentaje: 30, nota: "" },
      { id: uid(), nombre: "Final", porcentaje: 40, nota: "" },
    ],
  },
];

export const NOTA_MAX = 5;
export const limitar = (n, min, max) => Math.min(max, Math.max(min, n));
export const esTexto = (v) => typeof v === "string";
export const comoNumero = (v) => (v === "" || v === null || v === undefined ? NaN : Number(v));
export const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/;

// Devuelve una lista segura de materias, o null si lo guardado no tiene forma de lista.
export function sanitizarMaterias(lista) {
  if (!Array.isArray(lista)) return null;
  return lista
    .filter((m) => m && typeof m === "object" && esTexto(m.nombre))
    .map((m) => {
      const minima = comoNumero(m.notaMinima);
      return {
        id: esTexto(m.id) && m.id ? m.id : uid(),
        nombre: m.nombre,
        notaMinima: Number.isFinite(minima) ? limitar(minima, 0, NOTA_MAX) : 3.0,
        evaluaciones: (Array.isArray(m.evaluaciones) ? m.evaluaciones : [])
          .filter((e) => e && typeof e === "object")
          .map((e) => {
            const p = comoNumero(e.porcentaje);
            const n = comoNumero(e.nota);
            return {
              id: esTexto(e.id) && e.id ? e.id : uid(),
              nombre: esTexto(e.nombre) ? e.nombre : "",
              porcentaje: Number.isFinite(p) ? limitar(p, 0, 100) : 0,
              nota: Number.isFinite(n) ? limitar(n, 0, NOTA_MAX) : "",
            };
          }),
      };
    });
}

// Devuelve una lista segura de eventos, o null si lo guardado no tiene forma de lista.
export function sanitizarEventos(lista) {
  if (!Array.isArray(lista)) return null;
  return lista
    .filter((e) => e && typeof e === "object" && esTexto(e.titulo) && esTexto(e.fecha) && FECHA_ISO.test(e.fecha))
    .map((e) => ({
      id: esTexto(e.id) && e.id ? e.id : uid(),
      titulo: e.titulo,
      fecha: e.fecha,
      hora: esTexto(e.hora) ? e.hora : "",
      tipo: TIPOS_EVENTO.includes(e.tipo) ? e.tipo : "Otro",
      prioridad: PRIORIDADES.includes(e.prioridad) ? e.prioridad : "Media",
      descripcion: esTexto(e.descripcion) ? e.descripcion : "",
      completado: e.completado === true,
    }));
}
