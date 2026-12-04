import { Trash2, Pencil } from "lucide-react";
import { C, PRIORIDAD_COLOR } from "../../tema.js";

/* ============================================================
   MÓDULO CALENDARIO
   ============================================================ */
export function EventoItem({ e, confirmando, onToggleConfirmar, onEdit, onDelete }) {
  const fuente = { fontFamily: "Inter, sans-serif" };
  return (
    <div style={{ borderLeft: `3px solid ${PRIORIDAD_COLOR[e.prioridad]}`, background: C.paperDark }} className="rounded-control p-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p style={{ color: C.ink, ...fuente }} className="text-sm font-medium break-words">{e.titulo}</p>
          <p style={{ color: C.inkSoft, ...fuente }} className="text-xs mt-0.5">
            {e.tipo}{e.hora ? ` · ${e.hora}` : ""}
          </p>
          {e.descripcion && <p style={{ color: C.inkSoft, ...fuente }} className="text-xs mt-1 break-words">{e.descripcion}</p>}
        </div>
        <div className="flex shrink-0">
          <button onClick={onEdit} aria-label="Editar evento" style={{ color: C.slate }} className="inline-flex items-center justify-center p-1.5 hover:opacity-70 max-sm:w-11 max-sm:h-11"><Pencil size={15} /></button>
          <button onClick={onToggleConfirmar} aria-label="Eliminar evento" style={{ color: confirmando ? C.red : C.slate }} className="inline-flex items-center justify-center p-1.5 hover:opacity-70 max-sm:w-11 max-sm:h-11"><Trash2 size={15} /></button>
        </div>
      </div>
      {confirmando && (
        <div className="flex items-center gap-3 mt-1">
          <span style={{ color: C.red, ...fuente }} className="text-xs">¿Eliminar?</span>
          <button onClick={onDelete} style={{ color: C.red, ...fuente }} className="text-xs font-medium underline px-2 py-2 max-sm:min-h-[44px]">Sí</button>
          <button onClick={onToggleConfirmar} style={{ color: C.inkSoft, ...fuente }} className="text-xs underline px-2 py-2 max-sm:min-h-[44px]">No</button>
        </div>
      )}
    </div>
  );
}
