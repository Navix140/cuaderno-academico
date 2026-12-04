import { Plus } from "lucide-react";
import { C, ESTADOS } from "../tema.js";

/* ============================================================
   ELEMENTOS COMPARTIDOS
   ============================================================ */
export function EstadoPill({ estadoKey, small }) {
  const e = ESTADOS[estadoKey];
  return (
    <span
      style={{ color: e.fg, background: e.bg, fontFamily: "Inter, sans-serif" }}
      className={`inline-flex items-center gap-1.5 rounded-sm font-medium ${small ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-sm"}`}
    >
      <span style={{ width: 7, height: 7, borderRadius: 999, background: e.fg, display: "inline-block" }} />
      {e.label}
    </span>
  );
}

export function BarraProgreso({ evaluado }) {
  return (
    <div style={{ background: C.ruleSoft, height: 6, borderRadius: 3, overflow: "hidden", display: "flex" }}>
      <div style={{ width: `${Math.min(100, evaluado)}%`, background: C.pine, height: "100%" }} />
    </div>
  );
}

export function BotonPrimario({ children, onClick, style, type = "button", className = "" }) {
  return (
    <button
      type={type}
      onClick={onClick}
      style={{ background: C.pine, color: C.white, fontFamily: "Inter, sans-serif", ...style }}
      className={`inline-flex items-center justify-center gap-1.5 rounded-sm px-3.5 py-2 text-sm font-medium hover:opacity-90 transition-opacity max-sm:min-h-[44px] ${className}`}
    >
      {children}
    </button>
  );
}

export function BotonSecundario({ children, onClick, style, className = "" }) {
  return (
    <button
      onClick={onClick}
      style={{ color: C.ink, border: `1px solid ${C.rule}`, fontFamily: "Inter, sans-serif", ...style }}
      className={`inline-flex items-center justify-center gap-1.5 rounded-sm px-3.5 py-2 text-sm font-medium hover:bg-black/[0.03] transition-colors max-sm:min-h-[44px] ${className}`}
    >
      {children}
    </button>
  );
}

// Botón de acción principal flotante: solo en móvil (en escritorio la acción está en la cabecera).
export function Fab({ label, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      style={{ background: C.pine, color: C.white, bottom: "calc(4.5rem + env(safe-area-inset-bottom))" }}
      className="sm:hidden fixed right-4 z-30 inline-flex items-center justify-center rounded-full w-14 h-14 shadow-lg active:opacity-90"
    >
      <Plus size={24} />
    </button>
  );
}

export function Campo({ label, children }) {
  return (
    <label className="block">
      <span style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="block text-xs font-medium mb-1">{label}</span>
      {children}
    </label>
  );
}

export const inputStyle = {
  background: C.white,
  border: `1px solid ${C.rule}`,
  color: C.ink,
  fontFamily: "Inter, sans-serif",
};
