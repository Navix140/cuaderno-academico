import { createPortal } from "react-dom";
import { Check, Plus } from "lucide-react";
import { C, ESTADOS } from "../tema.js";

/* ============================================================
   ELEMENTOS COMPARTIDOS
   ============================================================ */
export function EstadoPill({ estadoKey, small }) {
  const e = ESTADOS[estadoKey];
  return (
    <span
      style={{ color: e.fg, background: e.bg, fontFamily: "Inter, sans-serif" }}
      className={`inline-flex items-center gap-1.5 rounded-full font-medium ${small ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-sm"}`}
    >
      {e.solid
        ? <Check size={small ? 12 : 14} strokeWidth={3} aria-hidden="true" />
        : <span style={{ width: 7, height: 7, borderRadius: 999, background: e.fg, display: "inline-block" }} />}
      {e.label}
    </span>
  );
}

export function BarraProgreso({ evaluado }) {
  return (
    <div style={{ background: C.ruleSoft, height: 8, borderRadius: 999, overflow: "hidden", display: "flex" }}>
      <div style={{ width: `${Math.min(100, evaluado)}%`, background: C.pine, height: "100%", borderRadius: 999, transition: "width 0.6s ease" }} />
    </div>
  );
}

export function BotonPrimario({ children, onClick, style, type = "button", className = "", disabled = false }) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      style={{ background: C.pine, color: C.white, fontFamily: "Inter, sans-serif", ...style }}
      className={`inline-flex items-center justify-center gap-1.5 [&>svg]:shrink-0 rounded-control px-3.5 py-2 text-sm font-medium shadow-sm hover:brightness-110 hover:shadow-md active:scale-[0.97] transition disabled:opacity-50 disabled:pointer-events-none tactil:min-h-[44px] ${className}`}
    >
      {children}
    </button>
  );
}

export function BotonSecundario({ children, onClick, style, className = "", disabled = false }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{ color: C.ink, border: `1px solid ${C.rule}`, fontFamily: "Inter, sans-serif", ...style }}
      className={`inline-flex items-center justify-center gap-1.5 [&>svg]:shrink-0 rounded-control px-3.5 py-2 text-sm font-medium hover:bg-black/[0.04] active:scale-[0.97] transition disabled:opacity-50 disabled:pointer-events-none tactil:min-h-[44px] ${className}`}
    >
      {children}
    </button>
  );
}

// Botón de acción principal flotante: solo en móvil (en escritorio la acción está en la cabecera).
export function Fab({ label, onClick }) {
  const boton = (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      style={{ background: C.pine, color: C.white, bottom: "calc(4.5rem + env(safe-area-inset-bottom))", boxShadow: "0 10px 24px -8px rgba(31,74,53,0.55)" }}
      className="sm:hidden fixed right-4 z-30 inline-flex items-center justify-center rounded-full w-14 h-14 active:scale-95 transition-transform"
    >
      <Plus size={24} />
    </button>
  );
  // En el <body>: así ningún contenedor animado o con transform cambia su posición fija.
  return typeof document === "undefined" ? boton : createPortal(boton, document.body);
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

// Marca: el mismo cuaderno verde del ícono de la pestaña.
export function Marca({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="14" fill={C.pine} />
      <rect x="16" y="12" width="32" height="40" rx="3" fill={C.white} />
      <rect x="16" y="12" width="7" height="40" rx="3" fill={C.rule} />
      <path d="M29 24h13M29 31h13M29 38h8" stroke={C.pine} strokeWidth="3" strokeLinecap="round" />
      <path d="M40 12h6v14l-3-2.5-3 2.5z" fill={C.highlight} />
    </svg>
  );
}
