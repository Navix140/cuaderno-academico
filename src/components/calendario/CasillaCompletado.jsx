import { Check } from "lucide-react";
import { C } from "../../tema.js";

/* ============================================================
   CALENDARIO — casilla para marcar un evento como completado
   ============================================================ */
export function CasillaCompletado({ completado, titulo, onClick }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={completado}
      aria-label={`Marcar como completado: ${titulo}`}
      onClick={onClick}
      className="shrink-0 inline-flex items-center justify-center w-8 h-8 tactil:w-11 tactil:h-11 -ml-1"
    >
      <span
        style={{ background: completado ? C.pine : "transparent", border: `2px solid ${completado ? C.pine : C.slate}`, color: C.white }}
        className="inline-flex items-center justify-center w-[22px] h-[22px] rounded-full transition-colors"
      >
        {completado && <Check size={14} strokeWidth={3} aria-hidden="true" />}
      </span>
    </button>
  );
}
