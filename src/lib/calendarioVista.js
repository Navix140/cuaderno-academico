// Lógica pura de la cuadrícula del calendario.

// Cuántas etiquetas caben en un día y cuántos eventos quedan por mostrar.
export function chipsDelDia(eventos, max = 2) {
  if (eventos.length <= max) return { visibles: eventos, resto: 0 };
  // Los completados van al final (si hay que resumir, se resume primero lo que ya está hecho).
  eventos = [...eventos].sort((a, b) => Number(Boolean(a.completado)) - Number(Boolean(b.completado)));
  // Si solo sobra uno, se muestra completo: «+1 más» ocuparía el mismo lugar que él.
  const visibles = eventos.length === max + 1 ? eventos : eventos.slice(0, max);
  return { visibles, resto: eventos.length - visibles.length };
}

// En la etiqueta va solo el título (hay poco ancho); la hora queda en el tooltip y ordena las etiquetas.
export const textoChip = (e) => e.titulo;
export const tooltipChip = (e) => (e.hora ? `${e.hora} · ${e.titulo}` : e.titulo);
