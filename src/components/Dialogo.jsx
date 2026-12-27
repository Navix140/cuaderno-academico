import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { C } from "../tema.js";

const ENFOCABLES = [
  "a[href]",
  "button:not([disabled])",
  'input:not([disabled]):not([type="hidden"])',
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

function obtenerEnfocables(contenedor) {
  if (!contenedor) return [];
  return Array.from(contenedor.querySelectorAll(ENFOCABLES)).filter(
    (el) => !el.hasAttribute("disabled") && !el.closest("[hidden]") && !el.closest('[aria-hidden="true"]'),
  );
}

/* ============================================================
   Ventana emergente común (formulario de evento, importar respaldo…)
   - Se dibuja en <body>: ningún contenedor animado deforma su capa fija.
   - Es un diálogo accesible: role, aria-modal, título asociado, cierre con Escape,
     contención de foco (focus trap) y restauración del foco al cerrar.
   ============================================================ */
export function Dialogo({ titulo, onClose, children, ancho = "max-w-md" }) {
  const idTitulo = useId();
  const dialogRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const nodo = dialogRef.current;
    const previo = typeof document !== "undefined" && document.activeElement instanceof HTMLElement ? document.activeElement : null;

    if (nodo && !nodo.contains(document.activeElement)) {
      const enfocables = obtenerEnfocables(nodo);
      (enfocables[0] ?? nodo).focus();
    }

    const alTeclear = (e) => {
      if (e.key === "Escape") {
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab" || !nodo) return;

      const enfocables = obtenerEnfocables(nodo);
      if (enfocables.length === 0) {
        e.preventDefault();
        nodo.focus();
        return;
      }

      const primero = enfocables[0];
      const ultimo = enfocables[enfocables.length - 1];
      const actual = document.activeElement;

      if (!nodo.contains(actual)) {
        e.preventDefault();
        (e.shiftKey ? ultimo : primero).focus();
        return;
      }

      if (e.shiftKey && (actual === primero || actual === nodo)) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && actual === ultimo) {
        e.preventDefault();
        primero.focus();
      }
    };

    document.addEventListener("keydown", alTeclear);
    return () => {
      document.removeEventListener("keydown", alTeclear);
      if (previo && previo.isConnected && !previo.disabled && typeof previo.focus === "function") {
        previo.focus();
      }
    };
  }, []);

  const dialogo = (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "rgba(32,40,31,0.45)" }} onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        tabIndex={-1}
        style={{ background: C.paper, border: `1px solid ${C.rule}` }}
        className={`rounded-card w-full ${ancho} p-5 flex flex-col gap-3 modal-caja overflow-y-auto`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 id={idTitulo} style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-lg">{titulo}</h3>
          <button onClick={onClose} aria-label="Cerrar" style={{ color: C.slate }} className="inline-flex items-center justify-center tactil:w-11 tactil:h-11 tactil:-mr-2"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );

  return typeof document === "undefined" ? dialogo : createPortal(dialogo, document.body);
}
