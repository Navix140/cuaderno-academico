// Utilidades de fechas (todas en hora local, formato ISO "AAAA-MM-DD").
export const MESES = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
const pad = (n) => String(n).padStart(2, "0");
export const isoLocal = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseIsoLocal = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const fmtFechaLarga = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return `${dt.getDate()} de ${MESES[dt.getMonth()].toLowerCase()}`;
};

export const DIAS_LARGOS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

// Milisegundos que faltan para que empiece el día siguiente (hora local).
export const msHastaMedianoche = (ahora = new Date()) => {
  const manana = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + 1, 0, 0, 1);
  return Math.max(1000, manana - ahora);
};

// Días de calendario entre dos fechas ISO (b − a); evita errores por cambios de horario.
export const diasEntre = (a, b) => {
  const [ya, ma, da] = a.split("-").map(Number);
  const [yb, mb, db] = b.split("-").map(Number);
  return Math.round((Date.UTC(yb, mb - 1, db) - Date.UTC(ya, ma - 1, da)) / 86400000);
};

// "miércoles, 9 de diciembre".
export const fechaConDia = (iso) => `${DIAS_LARGOS[parseIsoLocal(iso).getDay()]}, ${fmtFechaLarga(iso)}`;

// "Hoy", "Mañana" o "miércoles, 9 de diciembre".
export const etiquetaDia = (iso, hoyIso) => {
  const d = diasEntre(hoyIso, iso);
  if (d === 0) return "Hoy";
  if (d === 1) return "Mañana";
  return fechaConDia(iso);
};
