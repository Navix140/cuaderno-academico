import { ChevronDown, ChevronUp, Sparkles } from "lucide-react";
import { useConfiguracion } from "../../lib/useConfiguracion.js";
import { C, SUPERFICIE } from "../../tema.js";

/* ============================================================
   INICIO — guía de uso (colapsable)
   ============================================================ */
export const PASOS_GUIA = [
  {
    numero: "01",
    color: C.pine,
    titulo: "Crea tus materias en Notas",
    texto: "Agrega cada materia y define cómo se reparte su calificación: parciales, talleres, proyecto, examen final... tal como te califique cada profesor.",
  },
  {
    numero: "02",
    color: C.pine,
    titulo: "Registra tus notas a medida que las recibas",
    texto: "El cuaderno calcula solo la nota acumulada, cuánto porcentaje falta por evaluar y qué nota necesitas en lo pendiente para aprobar.",
  },
  {
    numero: "03",
    color: C.pine,
    titulo: "Prueba escenarios con el simulador",
    texto: "Dentro de cada materia, pregúntate «¿qué pasa si saco una nota mejor?» antes de un examen — es solo un ensayo, no cambia tus notas reales.",
  },
  {
    numero: "04",
    color: C.highlight,
    titulo: "Organiza tus fechas en Calendario",
    texto: "Crea tus exámenes, talleres y entregas con fecha y prioridad para verlos todos organizados, día por día.",
  },
];

export function GuiaUso({ abierta, onToggle }) {
  const { escala, fmt } = useConfiguracion();
  const ejemplo = fmt.nota(escala.aprobacion + (escala.max - escala.aprobacion) / 2);
  return (
    <div style={SUPERFICIE} className="rounded-card overflow-hidden">
      <button
        onClick={onToggle}
        aria-expanded={abierta}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-black/[0.02] transition-colors"
      >
        <span style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-lg flex items-center gap-2">
          <Sparkles size={16} style={{ color: C.highlight }} /> Cómo usar tu cuaderno
        </span>
        {abierta ? <ChevronUp size={18} style={{ color: C.inkSoft }} /> : <ChevronDown size={18} style={{ color: C.inkSoft }} />}
      </button>
      {abierta && (
        <div className="px-4 pb-4 flex flex-col">
          {PASOS_GUIA.map((p, i) => {
            const texto = p.numero === "03"
              ? `Dentro de cada materia, pregúntate «¿qué pasa si saco ${ejemplo}?» antes de un examen — es solo un ensayo, no cambia tus notas reales.`
              : p.texto;
            return (
              <div key={p.numero} style={{ borderTop: i === 0 ? "none" : `1px solid ${C.ruleSoft}` }} className="flex items-start gap-3 py-3">
                <span style={{ color: p.color, fontFamily: "'Source Serif 4', serif" }} className="text-sm font-semibold tabular-nums w-6 shrink-0">{p.numero}</span>
                <div>
                  <p style={{ color: C.ink, fontFamily: "Inter, sans-serif" }} className="text-sm font-medium">{p.titulo}</p>
                  <p style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-sm mt-0.5">{texto}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
