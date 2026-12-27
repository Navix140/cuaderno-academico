/* ============================================================
   TOKENS — identidad visual: papel crema + verde pino
   El verde es la marca: acciones, progreso y "todo va bien".
   Ámbar = atención, rojo = riesgo, grises = neutro.
   ============================================================ */
export const C = {
  // Superficies y texto
  paper: "#F1EFE5",
  paperDark: "#E6E3D4",
  white: "#FCFBF7",
  ink: "#20281F",
  inkSoft: "#525C4D",
  rule: "#C9D0BF",
  ruleSoft: "#DCE1D0",
  // Escala de verdes (marca)
  pineDeep: "#1F4A35",
  pine: "#2F5D45",
  green: "#2D6B45",
  greenBg: "#E1EEDF",
  pineMist: "#EEF3EA",
  // Ámbar (atención)
  highlight: "#B0711A",
  highlightText: "#85570F",
  yellow: "#7A5A0C",
  yellowBg: "#F3EAD3",
  // Rojo (riesgo)
  red: "#9A3F2F",
  redBg: "#F2E0DA",
  // Neutros
  graphite: "#4A4A46",
  graphiteBg: "#E2E0DA",
  slate: "#566050",
  slateBg: "#E7E5DC",
};

export const ESTADOS = {
  sin_datos: { label: "Sin evaluaciones", fg: C.slate, bg: C.slateBg },
  bien: { label: "Vas bien", fg: C.green, bg: C.greenBg },
  mejorar: { label: "Necesitas mejorar", fg: C.yellow, bg: C.yellowBg },
  riesgo: { label: "En riesgo", fg: C.red, bg: C.redBg },
  aprobada: { label: "Aprobada", fg: C.white, bg: C.pineDeep, solid: true },
  imposible: { label: "Ya no es posible aprobar", fg: C.graphite, bg: C.graphiteBg },
  revisar: { label: "Revisa tus notas", fg: C.highlightText, bg: C.yellowBg },
  revisar_porcentajes: { label: "Revisa los porcentajes", fg: C.highlightText, bg: C.yellowBg },
};

export const PRIORIDAD_COLOR = { Alta: C.red, Media: C.highlight, Baja: C.pine };
// Etiquetas de los eventos en el calendario: texto y fondo por prioridad.
export const PRIORIDAD_CHIP = {
  Alta: { fg: C.red, bg: C.redBg },
  Media: { fg: C.yellow, bg: C.yellowBg },
  Baja: { fg: C.green, bg: C.greenBg },
};
export const DIAS_SEMANA = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

// Colores de las zonas del medidor «nota necesaria» (coinciden con los estados: «vas bien», «necesitas mejorar» y «en riesgo»).
export const ZONAS = { facil: "#BFD8BF", media: "#EBD59F", exigente: "#E3B3A6" };

// Elevación suave compartida por todas las tarjetas.
export const SOMBRA = "0 1px 2px rgba(32,40,31,0.05), 0 10px 24px -14px rgba(32,40,31,0.22)";
export const SUPERFICIE = { background: C.white, border: `1px solid ${C.ruleSoft}`, boxShadow: SOMBRA };
