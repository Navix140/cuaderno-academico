import { useEffect, useId } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { C } from "../tema.js";

/* ============================================================
   Ventana emergente común (formulario de evento, importar respaldo…)
   - Se dibuja en <body>: ningún contenedor animado deforma su capa fija.
   - Es un diálogo accesible: role, aria-modal, título asociado y cierre con Escape.
   ============================================================ */
export function Dialogo({ titulo, onClose, children, ancho = "max-w-md" }) {
  const idTitulo = useId();

  useEffect(() => {
    const alTeclear = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [onClose]);

  const dialogo = (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "rgba(32,40,31,0.45)" }} onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        style={{ background: C.paper, border: `1px solid ${C.rule}` }}
        className={`rounded-card w-full ${ancho} p-5 flex flex-col gap-3 modal-caja overflow-y-auto`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 id={idTitulo} style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-lg">{titulo}</h3>
          <button onClick={onClose} aria-label="Cerrar" style={{ color: C.slate }} className="inline-flex items-center justify-center max-sm:w-11 max-sm:h-11 max-sm:-mr-2"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );

  return typeof document === "undefined" ? dialogo : createPortal(dialogo, document.body);
}
