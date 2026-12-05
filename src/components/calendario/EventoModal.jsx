import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { TIPOS_EVENTO, PRIORIDADES } from "../../lib/datos.js";
import { C } from "../../tema.js";
import { BotonPrimario, BotonSecundario, Campo, inputStyle } from "../ui.jsx";

/* ============================================================
   CALENDARIO — modal de evento
   ============================================================ */
export function EventoModal({ inicial, onSave, onClose }) {
  const [form, setForm] = useState(inicial);
  const [error, setError] = useState("");
  const set = (k, v) => {
    setForm({ ...form, [k]: v });
    if (error) setError("");
  };

  // Escape cierra el formulario
  useEffect(() => {
    const alTeclear = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [onClose]);

  const modal = (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "rgba(32,40,31,0.45)" }} onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-evento-modal"
        style={{ background: C.paper, border: `1px solid ${C.rule}` }}
        className="rounded-control w-full max-w-md p-5 flex flex-col gap-3 modal-caja overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 id="titulo-evento-modal" style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-lg">
            {inicial.id ? "Editar evento" : "Nuevo evento"}
          </h3>
          <button onClick={onClose} aria-label="Cerrar" style={{ color: C.slate }} className="inline-flex items-center justify-center max-sm:w-11 max-sm:h-11 max-sm:-mr-2"><X size={18} /></button>
        </div>

        <Campo label="Título">
          <input style={inputStyle} className="w-full rounded-control px-3 py-2 text-sm max-sm:min-h-[44px]" value={form.titulo} onChange={(e) => set("titulo", e.target.value)} placeholder="Ej. Parcial de Cálculo" />
        </Campo>

        <div className="grid grid-cols-2 gap-3">
          <Campo label="Fecha">
            <input style={inputStyle} type="date" className="w-full rounded-control px-3 py-2 text-sm max-sm:min-h-[44px]" value={form.fecha} onChange={(e) => set("fecha", e.target.value)} />
          </Campo>
          <Campo label="Hora (opcional)">
            <input style={inputStyle} type="time" className="w-full rounded-control px-3 py-2 text-sm max-sm:min-h-[44px]" value={form.hora || ""} onChange={(e) => set("hora", e.target.value)} />
          </Campo>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Campo label="Tipo">
            <select style={inputStyle} className="w-full rounded-control px-3 py-2 text-sm max-sm:min-h-[44px]" value={form.tipo} onChange={(e) => set("tipo", e.target.value)}>
              {TIPOS_EVENTO.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </Campo>
          <Campo label="Prioridad">
            <select style={inputStyle} className="w-full rounded-control px-3 py-2 text-sm max-sm:min-h-[44px]" value={form.prioridad} onChange={(e) => set("prioridad", e.target.value)}>
              {PRIORIDADES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </Campo>
        </div>

        <Campo label="Descripción (opcional)">
          <textarea style={inputStyle} rows={2} className="w-full rounded-control px-3 py-2 text-sm resize-none" value={form.descripcion || ""} onChange={(e) => set("descripcion", e.target.value)} />
        </Campo>

        {error && (
          <p role="alert" style={{ color: C.red, fontFamily: "Inter, sans-serif" }} className="text-sm">{error}</p>
        )}

        <div className="flex justify-end gap-2 mt-2">
          <BotonSecundario onClick={onClose}>Cancelar</BotonSecundario>
          <BotonPrimario
            onClick={() => {
              if (!form.titulo.trim()) return setError("Escribe un título para el evento.");
              if (!form.fecha) return setError("Elige una fecha para el evento.");
              onSave({ ...form, titulo: form.titulo.trim() });
            }}
          >
            Guardar
          </BotonPrimario>
        </div>
      </div>
    </div>
  );

  // En el <body>: así ningún contenedor animado (la entrada de cada sección) deforma la capa fija.
  return typeof document === "undefined" ? modal : createPortal(modal, document.body);
}
