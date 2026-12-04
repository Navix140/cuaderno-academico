/* ============================================================
   TOKENS — paleta "libro de calificaciones"
   ============================================================ */
export const C = {
  paper: "#EDEAE0",
  paperDark: "#E2DECF",
  ink: "#20281F",
  inkSoft: "#5B6355",
  rule: "#C3CBB8",
  ruleSoft: "#D6DBC9",
  pine: "#2F5D45",
  highlight: "#C98A2C",
  highlightText: "#85570F",
  white: "#FBFAF5",
  green: "#2D6B45",
  greenBg: "#E4EFE3",
  yellow: "#7A5A0C",
  yellowBg: "#F3EAD3",
  red: "#9A3F2F",
  redBg: "#F2E0DA",
  blue: "#2B5C92",
  blueBg: "#DFE7EF",
  graphite: "#4A4A46",
  graphiteBg: "#E2E0DA",
  slate: "#5C6357",
  slateBg: "#E7E5DC",
};

export const ESTADOS = {
  sin_datos: { label: "Sin evaluaciones", fg: C.slate, bg: C.slateBg },
  bien: { label: "Vas bien", fg: C.green, bg: C.greenBg },
  mejorar: { label: "Necesitas mejorar", fg: C.yellow, bg: C.yellowBg },
  riesgo: { label: "En riesgo", fg: C.red, bg: C.redBg },
  aprobada: { label: "Aprobada", fg: C.blue, bg: C.blueBg },
  imposible: { label: "Ya no es posible aprobar", fg: C.graphite, bg: C.graphiteBg },
};

export const PRIORIDAD_COLOR = { Alta: C.red, Media: C.highlight, Baja: C.pine };
export const DIAS_SEMANA = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
