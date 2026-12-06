import { C } from "../tema.js";

/* ============================================================
   Ilustraciones simples para los estados vacíos (decorativas)
   Mismo lenguaje que el logo: papel crema, verde pino y un toque de ámbar.
   ============================================================ */
const VARIANTES = {
  // un cuaderno abierto con un lápiz
  cuaderno: (
    <>
      <ellipse cx="80" cy="104" rx="52" ry="7" fill={C.ruleSoft} />
      <path d="M80 30c-12-8-34-9-50-4v66c16-5 38-4 50 4z" fill={C.white} stroke={C.pine} strokeWidth="3" strokeLinejoin="round" />
      <path d="M80 30c12-8 34-9 50-4v66c-16-5-38-4-50 4z" fill={C.pineMist} stroke={C.pine} strokeWidth="3" strokeLinejoin="round" />
      <path d="M40 46c8-2 18-2 28 1M40 58c8-2 18-2 28 1M40 70c8-2 18-2 28 1" stroke={C.rule} strokeWidth="3" strokeLinecap="round" />
      <path d="M92 47c10-3 20-3 28-1M92 59c10-3 20-3 28-1" stroke={C.pine} strokeWidth="3" strokeLinecap="round" opacity="0.55" />
      <g transform="rotate(38 118 74)">
        <rect x="113" y="44" width="10" height="40" rx="2" fill={C.highlight} />
        <rect x="113" y="44" width="10" height="8" rx="2" fill={C.pine} />
        <path d="M113 84h10l-5 12z" fill={C.paperDark} />
        <path d="M115.8 90.4h4.4L118 96z" fill={C.pineDeep} />
      </g>
    </>
  ),
  // una hoja de calendario con días marcados
  calendario: (
    <>
      <ellipse cx="80" cy="106" rx="46" ry="6" fill={C.ruleSoft} />
      <rect x="32" y="24" width="96" height="78" rx="12" fill={C.white} stroke={C.pine} strokeWidth="3" />
      <path d="M32 46h96v-10a12 12 0 0 0-12-12H44a12 12 0 0 0-12 12z" fill={C.pine} />
      <rect x="52" y="14" width="7" height="18" rx="3.5" fill={C.pineDeep} />
      <rect x="101" y="14" width="7" height="18" rx="3.5" fill={C.pineDeep} />
      {[0, 1, 2, 3].map((c) => [0, 1].map((r) => (
        <circle key={`${c}-${r}`} cx={52 + c * 19} cy={62 + r * 19} r="4" fill={c === 2 && r === 0 ? C.highlight : C.rule} />
      )))}
      <path d="M102 80l5 5 9-11" stroke={C.pine} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  ),
  // una plantita: semana tranquila
  descanso: (
    <>
      <ellipse cx="80" cy="106" rx="34" ry="6" fill={C.ruleSoft} />
      <path d="M58 76h44l-5 26a6 6 0 0 1-6 5H69a6 6 0 0 1-6-5z" fill={C.highlight} />
      <rect x="54" y="68" width="52" height="12" rx="5" fill={C.highlightText} />
      <path d="M80 68V40" stroke={C.pine} strokeWidth="4" strokeLinecap="round" />
      <path d="M80 54c-16 2-26-6-28-20 14-2 26 4 28 20z" fill={C.green} />
      <path d="M80 46c14 0 24-8 26-22-14-1-25 6-26 22z" fill={C.pine} />
      <circle cx="122" cy="32" r="8" fill={C.highlight} opacity="0.35" />
      <circle cx="40" cy="48" r="4" fill={C.highlight} opacity="0.35" />
    </>
  ),
};

export function Ilustracion({ nombre, tamano = 120 }) {
  return (
    <svg width={tamano} height={tamano * 0.75} viewBox="0 0 160 120" aria-hidden="true" focusable="false" className="shrink-0">
      {VARIANTES[nombre]}
    </svg>
  );
}

// Estado vacío: ilustración + título + texto + (opcional) botón. `compacto` para paneles pequeños.
export function EstadoVacio({ ilustracion, titulo, children, accion, compacto = false }) {
  return (
    <div className={compacto ? "p-5 flex items-center gap-4" : "p-8 sm:p-10 flex flex-col items-center text-center gap-3"}>
      <Ilustracion nombre={ilustracion} tamano={compacto ? 84 : 150} />
      <div className={compacto ? "flex flex-col items-start gap-2 min-w-0" : "flex flex-col items-center gap-2 max-w-sm"}>
        {titulo && <p style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-lg leading-snug">{titulo}</p>}
        <div style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-sm">{children}</div>
        {accion}
      </div>
    </div>
  );
}
