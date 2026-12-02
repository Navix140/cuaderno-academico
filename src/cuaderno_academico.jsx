import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  Plus, Trash2, X, ChevronLeft, ChevronRight, ChevronDown, ChevronUp, BookOpen,
  CalendarDays, LayoutGrid, Pencil, ArrowLeft, Sparkles
} from "lucide-react";
import { MESES, isoLocal, parseIsoLocal, fmtFechaLarga, diasEntre, etiquetaDia } from "./lib/fechas.js";
import { useHoy } from "./lib/useHoy.js";
import { uid, TIPOS_EVENTO, PRIORIDADES, SEED_MATERIAS, NOTA_MAX, limitar, comoNumero, sanitizarMaterias, sanitizarEventos } from "./lib/datos.js";
import { calcularMateria } from "./lib/calculos.js";

/* ============================================================
   TOKENS — paleta "libro de calificaciones"
   ============================================================ */
const C = {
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

const ESTADOS = {
  sin_datos: { label: "Sin evaluaciones", fg: C.slate, bg: C.slateBg },
  bien: { label: "Vas bien", fg: C.green, bg: C.greenBg },
  mejorar: { label: "Necesitas mejorar", fg: C.yellow, bg: C.yellowBg },
  riesgo: { label: "En riesgo", fg: C.red, bg: C.redBg },
  aprobada: { label: "Aprobada", fg: C.blue, bg: C.blueBg },
  imposible: { label: "Ya no es posible aprobar", fg: C.graphite, bg: C.graphiteBg },
};

const PRIORIDAD_COLOR = { Alta: C.red, Media: C.highlight, Baja: C.pine };
const DIAS_SEMANA = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];


/* ============================================================
   ELEMENTOS COMPARTIDOS
   ============================================================ */
function EstadoPill({ estadoKey, small }) {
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

function BarraProgreso({ evaluado }) {
  return (
    <div style={{ background: C.ruleSoft, height: 6, borderRadius: 3, overflow: "hidden", display: "flex" }}>
      <div style={{ width: `${Math.min(100, evaluado)}%`, background: C.pine, height: "100%" }} />
    </div>
  );
}

function BotonPrimario({ children, onClick, style, type = "button", className = "" }) {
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

function BotonSecundario({ children, onClick, style, className = "" }) {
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
function Fab({ label, onClick }) {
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

function Campo({ label, children }) {
  return (
    <label className="block">
      <span style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="block text-xs font-medium mb-1">{label}</span>
      {children}
    </label>
  );
}

const inputStyle = {
  background: C.white,
  border: `1px solid ${C.rule}`,
  color: C.ink,
  fontFamily: "Inter, sans-serif",
};

/* ============================================================
   NOTAS — tarjeta de materia
   ============================================================ */
function MateriaCard({ materia, onOpen, onDelete }) {
  const calc = calcularMateria(materia);
  const [confirmar, setConfirmar] = useState(false);
  return (
    <div
      style={{ background: C.white, border: `1px solid ${C.rule}` }}
      className="rounded-sm p-4 flex flex-col gap-3 hover:shadow-sm transition-shadow cursor-pointer"
      role="button"
      tabIndex={0}
      onClick={() => onOpen(materia.id)}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onOpen(materia.id);
        }
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-lg leading-snug">
          {materia.nombre}
        </h3>
        <button
          onClick={(e) => { e.stopPropagation(); confirmar ? onDelete(materia.id) : setConfirmar(true); }}
          onMouseLeave={() => setConfirmar(false)}
          style={{ color: confirmar ? C.red : C.slate }}
          className="shrink-0 inline-flex items-center justify-center p-1 hover:opacity-70 max-sm:w-11 max-sm:h-11 max-sm:-mt-2 max-sm:-mr-2"
          title="Eliminar materia"
          aria-label="Eliminar materia"
        >
          <Trash2 size={15} />
        </button>
      </div>
      <EstadoPill estadoKey={calc.estadoKey} small />
      <div>
        <div style={{ fontFamily: "Inter, sans-serif", color: C.inkSoft }} className="flex justify-between text-xs mb-1">
          <span>Evaluado {calc.porcentajeEvaluado.toFixed(0)}%</span>
          <span className="tabular-nums">Acumulada: {calc.notaAcumulada.toFixed(2)}</span>
        </div>
        <BarraProgreso evaluado={calc.porcentajeEvaluado} />
      </div>
      {calc.notaNecesaria !== null && (
        <p style={{ fontFamily: "Inter, sans-serif", color: C.inkSoft }} className="text-xs">
          Necesitas aprox. <span className="tabular-nums font-medium" style={{ color: C.ink }}>{calc.notaNecesaria.toFixed(2)}</span> en el {calc.porcentajePendiente.toFixed(0)}% restante.
        </p>
      )}
      {confirmar && (
        <p style={{ color: C.red, fontFamily: "Inter, sans-serif" }} className="text-xs">Clic de nuevo para eliminar.</p>
      )}
    </div>
  );
}

/* ============================================================
   NOTAS — fila de evaluación (editable)
   ============================================================ */
function EvaluacionRow({ ev, onChange, onDelete }) {
  const etiqueta = { color: C.inkSoft, fontFamily: "Inter, sans-serif" };
  return (
    <div style={{ borderBottom: `1px solid ${C.ruleSoft}` }} className="grid grid-cols-12 gap-x-2 gap-y-2 py-3 items-end sm:items-center">
      <input
        style={inputStyle}
        className="col-span-12 sm:col-span-5 rounded-sm px-2 py-1.5 text-sm max-sm:min-h-[44px]"
        aria-label="Nombre de la evaluación"
        value={ev.nombre}
        onChange={(e) => onChange({ ...ev, nombre: e.target.value })}
        placeholder="Nombre"
      />
      <div className="col-span-5 sm:col-span-3">
        <span style={etiqueta} className="sm:hidden block text-xs font-medium mb-1" aria-hidden="true">Porcentaje</span>
        <div className="flex items-center gap-1">
          <input
            style={inputStyle}
            type="number" min={0} max={100} step={1}
            className="w-full rounded-sm px-2 py-1.5 text-sm tabular-nums max-sm:min-h-[44px]"
            aria-label="Porcentaje de la evaluación"
            value={ev.porcentaje}
            onChange={(e) => onChange({ ...ev, porcentaje: e.target.value === "" ? 0 : limitar(Number(e.target.value), 0, 100) })}
          />
          <span style={etiqueta} className="text-sm">%</span>
        </div>
      </div>
      <div className="col-span-5 sm:col-span-3">
        <span style={etiqueta} className="sm:hidden block text-xs font-medium mb-1" aria-hidden="true">Nota</span>
        <input
          style={inputStyle}
          type="number" min={0} max={5} step={0.1}
          className="w-full rounded-sm px-2 py-1.5 text-sm tabular-nums max-sm:min-h-[44px]"
          aria-label="Nota de la evaluación"
          value={ev.nota}
          onChange={(e) => onChange({ ...ev, nota: e.target.value === "" ? "" : limitar(Number(e.target.value), 0, NOTA_MAX) })}
          placeholder="—"
        />
      </div>
      <button
        onClick={onDelete}
        aria-label="Eliminar evaluación"
        title="Eliminar evaluación"
        style={{ color: C.slate }}
        className="col-span-2 sm:col-span-1 justify-self-end inline-flex items-center justify-center p-1 hover:opacity-70 max-sm:w-11 max-sm:h-11"
      >
        <Trash2 size={16} />
      </button>
    </div>
  );
}

// Nota mínima: permite vaciar el campo mientras se escribe sin guardar un 0 por accidente.
function CampoNotaMinima({ valor, onCommit }) {
  const [texto, setTexto] = useState(String(valor));
  const alCambiar = (e) => {
    const bruto = e.target.value;
    setTexto(bruto);
    const n = comoNumero(bruto);
    if (!Number.isFinite(n)) return; // vacío o incompleto: no se guarda nada todavía
    const v = limitar(n, 0, NOTA_MAX);
    if (v !== n) setTexto(String(v));
    onCommit(v);
  };
  const alSalir = () => setTexto(String(valor)); // restaura el último valor válido
  return (
    <input
      style={inputStyle}
      type="number" min={0} max={5} step={0.1}
      className="w-24 rounded-sm px-2 py-1.5 text-sm tabular-nums max-sm:min-h-[44px]"
      value={texto}
      onChange={alCambiar}
      onBlur={alSalir}
    />
  );
}

/* ============================================================
   NOTAS — detalle de materia + simulador
   ============================================================ */
function MateriaDetalle({ materia, onUpdate, onBack }) {
  const calc = calcularMateria(materia);
  const [simNota, setSimNota] = useState(materia.notaMinima);

  const setEvaluaciones = (nuevas) => onUpdate({ ...materia, evaluaciones: nuevas });

  const agregarEvaluacion = () => {
    setEvaluaciones([...materia.evaluaciones, { id: uid(), nombre: "Nueva evaluación", porcentaje: 0, nota: "" }]);
  };
  const cambiarEvaluacion = (id, ev) => setEvaluaciones(materia.evaluaciones.map((e) => (e.id === id ? ev : e)));
  const eliminarEvaluacion = (id) => setEvaluaciones(materia.evaluaciones.filter((e) => e.id !== id));

  const proyectada = calc.porcentajePendiente > 0
    ? calc.notaAcumulada + simNota * (calc.porcentajePendiente / 100)
    : null;

  return (
    <div className="flex flex-col gap-6">
      <button onClick={onBack} style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="inline-flex items-center gap-1.5 text-sm w-fit max-sm:min-h-[44px]">
        <ArrowLeft size={15} /> Volver a materias
      </button>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-2xl">{materia.nombre}</h2>
          <div className="mt-2"><EstadoPill estadoKey={calc.estadoKey} /></div>
        </div>
        <div className="flex items-end gap-3">
          <Campo label="Nota mínima para aprobar">
            <CampoNotaMinima valor={materia.notaMinima} onCommit={(v) => onUpdate({ ...materia, notaMinima: v })} />
          </Campo>
        </div>
      </div>

      {/* Resumen */}
      <div style={{ background: C.white, border: `1px solid ${C.rule}` }} className="rounded-sm p-4 grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Resumen label="Nota acumulada" valor={calc.notaAcumulada.toFixed(2)} />
        <Resumen label="Evaluado" valor={`${calc.porcentajeEvaluado.toFixed(0)}%`} />
        <Resumen label="Pendiente" valor={`${calc.porcentajePendiente.toFixed(0)}%`} />
        <Resumen label="Necesitas" valor={calc.notaNecesaria !== null ? calc.notaNecesaria.toFixed(2) : "—"} />
      </div>
      {calc.distribucionMsg && (
        <p style={{ color: calc.distribucionOk ? C.green : C.highlightText, fontFamily: "Inter, sans-serif" }} className="text-sm -mt-3">
          {calc.distribucionMsg}
        </p>
      )}

      {/* Evaluaciones */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h3 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-lg">Evaluaciones</h3>
          <BotonSecundario className="max-sm:hidden" onClick={agregarEvaluacion}><Plus size={15} /> Agregar evaluación</BotonSecundario>
        </div>
        {materia.evaluaciones.length === 0 ? (
          <p style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-sm py-6 text-center border rounded-sm" >
            Esta materia todavía no tiene evaluaciones. Agrega la primera para empezar a calcular tu nota.
          </p>
        ) : (
          <div>
            <div style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="hidden sm:grid grid-cols-12 gap-2 text-xs font-medium pb-1">
              <span className="col-span-5">Evaluación</span>
              <span className="col-span-3">Porcentaje</span>
              <span className="col-span-3">Nota</span>
            </div>
            {materia.evaluaciones.map((ev) => (
              <EvaluacionRow key={ev.id} ev={ev} onChange={(v) => cambiarEvaluacion(ev.id, v)} onDelete={() => eliminarEvaluacion(ev.id)} />
            ))}
          </div>
        )}
      </div>

      {/* Simulador */}
      {materia.evaluaciones.length > 0 && (
        <div style={{ background: C.paperDark, border: `1px solid ${C.rule}` }} className="rounded-sm p-4">
          <h3 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-lg flex items-center gap-2 mb-3">
            <Sparkles size={16} style={{ color: C.highlight }} /> Simulador
          </h3>
          {calc.porcentajePendiente <= 0 ? (
            <p style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-sm">
              Ya no tienes porcentaje pendiente por simular: todas las evaluaciones están calificadas.
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-4">
              <Campo label={`¿Qué pasa si en el ${calc.porcentajePendiente.toFixed(0)}% restante sacas...`}>
                <input
                  type="range" min={0} max={5} step={0.1}
                  value={simNota}
                  onChange={(e) => setSimNota(Number(e.target.value))}
                  style={{ accentColor: C.pine }}
                  className="w-48 align-middle"
                />
              </Campo>
              <span style={{ fontFamily: "Inter, sans-serif", color: C.ink }} className="tabular-nums text-lg font-medium">{simNota.toFixed(1)}</span>
              <div style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-sm">
                Nota proyectada: <span className="tabular-nums font-semibold" style={{ color: proyectada >= materia.notaMinima ? C.green : C.red }}>{proyectada.toFixed(2)}</span>
              </div>
            </div>
          )}
          <p style={{ color: C.slate, fontFamily: "Inter, sans-serif" }} className="text-xs mt-3">Esto es solo un ensayo — no modifica tus notas reales.</p>
        </div>
      )}

      <Fab label="Agregar evaluación" onClick={agregarEvaluacion} />
    </div>
  );
}

function Resumen({ label, valor }) {
  return (
    <div>
      <p style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-xs mb-0.5">{label}</p>
      <p style={{ color: C.ink, fontFamily: "Inter, sans-serif" }} className="text-xl font-semibold tabular-nums">{valor}</p>
    </div>
  );
}

/* ============================================================
   MÓDULO NOTAS
   ============================================================ */
function NotasModule({ materias, setMaterias, focoInicial }) {
  const [abiertaId, setAbiertaId] = useState(focoInicial || null);
  const [nuevoNombre, setNuevoNombre] = useState("");
  const [creando, setCreando] = useState(false);

  const materiaAbierta = materias.find((m) => m.id === abiertaId);

  const crearMateria = () => {
    if (!nuevoNombre.trim()) return;
    const nueva = { id: uid(), nombre: nuevoNombre.trim(), notaMinima: 3.0, evaluaciones: [] };
    setMaterias([...materias, nueva]);
    setNuevoNombre("");
    setCreando(false);
    setAbiertaId(nueva.id);
  };

  const actualizarMateria = (materia) => setMaterias(materias.map((m) => (m.id === materia.id ? materia : m)));
  const eliminarMateria = (id) => setMaterias(materias.filter((m) => m.id !== id));

  if (materiaAbierta) {
    return <MateriaDetalle materia={materiaAbierta} onUpdate={actualizarMateria} onBack={() => setAbiertaId(null)} />;
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h2 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-2xl">Notas</h2>
        {!creando && <BotonPrimario className="max-sm:hidden" onClick={() => setCreando(true)}><Plus size={16} /> Nueva materia</BotonPrimario>}
      </div>

      {creando && (
        <div style={{ background: C.white, border: `1px solid ${C.rule}` }} className="rounded-sm p-3 flex flex-wrap items-center gap-2">
          <input
            autoFocus
            style={inputStyle}
            className="flex-1 min-w-full sm:min-w-0 rounded-sm px-3 py-2 text-sm max-sm:min-h-[44px]"
            placeholder="Nombre de la materia (ej. Cálculo Integral)"
            value={nuevoNombre}
            onChange={(e) => setNuevoNombre(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && crearMateria()}
          />
          <BotonPrimario onClick={crearMateria}>Crear</BotonPrimario>
          <BotonSecundario onClick={() => { setCreando(false); setNuevoNombre(""); }}>Cancelar</BotonSecundario>
        </div>
      )}

      {materias.length === 0 ? (
        <div style={{ border: `1px dashed ${C.rule}`, color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="rounded-sm p-10 text-center text-sm">
          Todavía no tienes materias. Crea la primera para empezar a calcular tus notas.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {materias.map((m) => (
            <MateriaCard key={m.id} materia={m} onOpen={setAbiertaId} onDelete={eliminarMateria} />
          ))}
        </div>
      )}

      {!creando && <Fab label="Nueva materia" onClick={() => setCreando(true)} />}
    </div>
  );
}

/* ============================================================
   CALENDARIO — modal de evento
   ============================================================ */
function EventoModal({ inicial, onSave, onClose }) {
  const [form, setForm] = useState(inicial);
  const [error, setError] = useState("");
  const set = (k, v) => {
    setForm({ ...form, [k]: v });
    if (error) setError("");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "rgba(32,40,31,0.45)" }} onClick={onClose}>
      <div
        style={{ background: C.paper, border: `1px solid ${C.rule}` }}
        className="rounded-sm w-full max-w-md p-5 flex flex-col gap-3 modal-caja overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-lg">
            {inicial.id ? "Editar evento" : "Nuevo evento"}
          </h3>
          <button onClick={onClose} aria-label="Cerrar" style={{ color: C.slate }} className="inline-flex items-center justify-center max-sm:w-11 max-sm:h-11 max-sm:-mr-2"><X size={18} /></button>
        </div>

        <Campo label="Título">
          <input style={inputStyle} className="w-full rounded-sm px-3 py-2 text-sm max-sm:min-h-[44px]" value={form.titulo} onChange={(e) => set("titulo", e.target.value)} placeholder="Ej. Parcial de Cálculo" />
        </Campo>

        <div className="grid grid-cols-2 gap-3">
          <Campo label="Fecha">
            <input style={inputStyle} type="date" className="w-full rounded-sm px-3 py-2 text-sm max-sm:min-h-[44px]" value={form.fecha} onChange={(e) => set("fecha", e.target.value)} />
          </Campo>
          <Campo label="Hora (opcional)">
            <input style={inputStyle} type="time" className="w-full rounded-sm px-3 py-2 text-sm max-sm:min-h-[44px]" value={form.hora || ""} onChange={(e) => set("hora", e.target.value)} />
          </Campo>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Campo label="Tipo">
            <select style={inputStyle} className="w-full rounded-sm px-3 py-2 text-sm max-sm:min-h-[44px]" value={form.tipo} onChange={(e) => set("tipo", e.target.value)}>
              {TIPOS_EVENTO.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </Campo>
          <Campo label="Prioridad">
            <select style={inputStyle} className="w-full rounded-sm px-3 py-2 text-sm max-sm:min-h-[44px]" value={form.prioridad} onChange={(e) => set("prioridad", e.target.value)}>
              {PRIORIDADES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </Campo>
        </div>

        <Campo label="Descripción (opcional)">
          <textarea style={inputStyle} rows={2} className="w-full rounded-sm px-3 py-2 text-sm resize-none" value={form.descripcion || ""} onChange={(e) => set("descripcion", e.target.value)} />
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
}

/* ============================================================
   MÓDULO CALENDARIO
   ============================================================ */
function EventoItem({ e, confirmando, onToggleConfirmar, onEdit, onDelete }) {
  const fuente = { fontFamily: "Inter, sans-serif" };
  return (
    <div style={{ borderLeft: `3px solid ${PRIORIDAD_COLOR[e.prioridad]}`, background: C.paperDark }} className="rounded-sm p-2.5">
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

function CalendarioModule({ eventos, setEventos, diaInicial }) {
  const hoy = useHoy();
  const [cursor, setCursor] = useState(diaInicial ? parseIsoLocal(diaInicial) : new Date());
  const [diaSeleccionado, setDiaSeleccionado] = useState(diaInicial || hoy);
  const [vista, setVista] = useState("mes"); // "mes" | "agenda"
  const [verAnteriores, setVerAnteriores] = useState(false);
  const [modal, setModal] = useState(null); // {id?, ...} | null
  const [confirmarId, setConfirmarId] = useState(null);
  const panelRef = useRef(null);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  const celdas = useMemo(() => {
    const startWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const total = Math.ceil((startWeekday + daysInMonth) / 7) * 7;
    const arr = [];
    for (let i = 0; i < total; i++) {
      const date = new Date(year, month, i - startWeekday + 1);
      arr.push({ date, iso: isoLocal(date), current: date.getMonth() === month });
    }
    return arr;
  }, [year, month]);

  const porHoraYTitulo = (a, b) => (a.hora || "").localeCompare(b.hora || "") || a.titulo.localeCompare(b.titulo);
  const eventosPorDia = (iso) => eventos.filter((e) => e.fecha === iso).sort(porHoraYTitulo);

  // Agenda: lista cronológica agrupada por día.
  const grupos = useMemo(() => {
    const visibles = eventos
      .filter((e) => verAnteriores || e.fecha >= hoy)
      .sort((a, b) => a.fecha.localeCompare(b.fecha) || porHoraYTitulo(a, b));
    const mapa = new Map();
    for (const e of visibles) {
      if (!mapa.has(e.fecha)) mapa.set(e.fecha, []);
      mapa.get(e.fecha).push(e);
    }
    return [...mapa.entries()];
  }, [eventos, hoy, verAnteriores]);

  const nuevoEvento = (fecha) => setModal({ titulo: "", fecha, hora: "", tipo: "Examen", prioridad: "Media", descripcion: "" });
  const guardarEvento = (form) => {
    if (form.id) setEventos(eventos.map((e) => (e.id === form.id ? form : e)));
    else setEventos([...eventos, { ...form, id: uid() }]);
    setModal(null);
  };
  const eliminarEvento = (id) => { setEventos(eventos.filter((e) => e.id !== id)); setConfirmarId(null); };

  // En pantallas angostas el detalle queda debajo del mes: si no se ve, lo acercamos.
  const seleccionarDia = (iso) => {
    setDiaSeleccionado(iso);
    if (!window.matchMedia?.("(max-width: 1023px)")?.matches) return;
    const el = panelRef.current;
    if (!el) return;
    const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)")?.matches;
    if (el.getBoundingClientRect().top > window.innerHeight - 200) {
      el.scrollIntoView?.({ block: "nearest", behavior: sinMovimiento ? "auto" : "smooth" });
    }
  };

  const eventosDelDia = eventosPorDia(diaSeleccionado);
  const tituloDia = etiquetaDia(diaSeleccionado, hoy);
  const etiquetaCorta = tituloDia === "Hoy" || tituloDia === "Mañana";
  const itemProps = (e) => ({
    e,
    confirmando: confirmarId === e.id,
    onToggleConfirmar: () => setConfirmarId(confirmarId === e.id ? null : e.id),
    onEdit: () => setModal(e),
    onDelete: () => eliminarEvento(e.id),
  });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-2xl">Calendario</h2>
        <div className="flex items-center gap-3">
          <div role="group" aria-label="Vista del calendario" style={{ border: `1px solid ${C.rule}`, background: C.white }} className="inline-flex rounded-sm p-0.5">
            {[["mes", "Mes"], ["agenda", "Agenda"]].map(([id, label]) => (
              <button
                key={id}
                aria-pressed={vista === id}
                onClick={() => setVista(id)}
                style={{ background: vista === id ? C.pine : "transparent", color: vista === id ? C.white : C.inkSoft, fontFamily: "Inter, sans-serif" }}
                className="rounded-sm px-3.5 py-1.5 text-sm font-medium transition-colors max-sm:min-h-[44px]"
              >
                {label}
              </button>
            ))}
          </div>
          <BotonPrimario className="max-sm:hidden" onClick={() => nuevoEvento(diaSeleccionado)}>
            <Plus size={16} /> Nuevo evento
          </BotonPrimario>
        </div>
      </div>

      {vista === "mes" ? (
        <div className="flex flex-col lg:flex-row gap-5">
          {/* Grid del mes */}
          <div style={{ background: C.white, border: `1px solid ${C.rule}` }} className="rounded-sm p-4 flex-1">
            <div className="flex items-center justify-between mb-3">
              <button onClick={() => setCursor(new Date(year, month - 1, 1))} aria-label="Mes anterior" style={{ color: C.inkSoft }} className="inline-flex items-center justify-center w-11 h-11 -ml-2 hover:opacity-70"><ChevronLeft size={20} /></button>
              <h3 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-lg">{MESES[month]} {year}</h3>
              <button onClick={() => setCursor(new Date(year, month + 1, 1))} aria-label="Mes siguiente" style={{ color: C.inkSoft }} className="inline-flex items-center justify-center w-11 h-11 -mr-2 hover:opacity-70"><ChevronRight size={20} /></button>
            </div>

            <div style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="grid grid-cols-7 text-xs font-medium mb-1">
              {DIAS_SEMANA.map((d) => <div key={d} className="text-center py-1">{d}</div>)}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {celdas.map(({ date, iso, current }) => {
                const evs = eventosPorDia(iso);
                const seleccionado = iso === diaSeleccionado;
                const esHoy = iso === hoy;
                return (
                  <button
                    key={iso}
                    onClick={() => seleccionarDia(iso)}
                    aria-pressed={seleccionado}
                    aria-label={`${fmtFechaLarga(iso)}${evs.length ? `, ${evs.length} ${evs.length === 1 ? "evento" : "eventos"}` : ""}`}
                    style={{
                      background: seleccionado ? C.pine : "transparent",
                      border: esHoy && !seleccionado ? `1px solid ${C.pine}` : "1px solid transparent",
                      opacity: current ? 1 : 0.5,
                      minHeight: 64,
                    }}
                    className="rounded-sm p-1.5 flex flex-col items-start text-left hover:bg-black/[0.04] transition-colors"
                  >
                    <span style={{ color: seleccionado ? C.white : C.ink, fontFamily: "Inter, sans-serif" }} className={`text-xs tabular-nums ${esHoy ? "font-bold" : "font-medium"}`}>{date.getDate()}</span>
                    <div className="flex flex-wrap gap-0.5 mt-1">
                      {evs.slice(0, 3).map((e) => (
                        <span key={e.id} style={{ background: seleccionado ? C.white : PRIORIDAD_COLOR[e.prioridad] }} className="w-1.5 h-1.5 rounded-full" />
                      ))}
                      {evs.length > 3 && <span style={{ color: seleccionado ? C.white : C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-[10px]">+{evs.length - 3}</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Panel del día */}
          <div ref={panelRef} style={{ background: C.white, border: `1px solid ${C.rule}` }} className="rounded-sm p-4 w-full lg:w-80 shrink-0">
            <h3 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-lg first-letter:uppercase">{tituloDia}</h3>
            <p style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className={`text-xs mb-3 ${etiquetaCorta ? "" : "hidden"}`}>{fmtFechaLarga(diaSeleccionado)}</p>
            {!etiquetaCorta && <div className="mb-3" />}
            {eventosDelDia.length === 0 ? (
              <p style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-sm">No tienes actividades programadas.</p>
            ) : (
              <div className="flex flex-col gap-2">
                {eventosDelDia.map((e) => <EventoItem key={e.id} {...itemProps(e)} />)}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div style={{ background: C.white, border: `1px solid ${C.rule}` }} className="rounded-sm p-4 flex flex-col gap-4">
          <label style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="inline-flex items-center gap-2 text-sm w-fit max-sm:min-h-[44px]">
            <input type="checkbox" checked={verAnteriores} onChange={(e) => setVerAnteriores(e.target.checked)} style={{ accentColor: C.pine }} className="w-4 h-4" />
            Mostrar también los anteriores
          </label>
          {grupos.length === 0 ? (
            <p style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-sm py-4 text-center">
              {eventos.length === 0 ? "Todavía no tienes eventos programados." : "No tienes actividades próximas."}
            </p>
          ) : (
            grupos.map(([fecha, lista]) => (
              <section key={fecha} aria-label={etiquetaDia(fecha, hoy)}>
                <h3 style={{ fontFamily: "'Source Serif 4', serif", color: fecha === hoy ? C.pine : C.ink }} className="text-base mb-2 first-letter:uppercase">
                  {etiquetaDia(fecha, hoy)}
                </h3>
                <div className="flex flex-col gap-2">
                  {lista.map((e) => <EventoItem key={e.id} {...itemProps(e)} />)}
                </div>
              </section>
            ))
          )}
        </div>
      )}

      {modal && (
        <EventoModal inicial={modal} onSave={guardarEvento} onClose={() => setModal(null)} />
      )}

      <Fab label="Nuevo evento" onClick={() => nuevoEvento(diaSeleccionado)} />
    </div>
  );
}

/* ============================================================
   INICIO — guía de uso (colapsable)
   ============================================================ */
const PASOS_GUIA = [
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
    texto: "Dentro de cada materia, pregúntate «¿qué pasa si saco 4.0?» antes de un examen — es solo un ensayo, no cambia tus notas reales.",
  },
  {
    numero: "04",
    color: C.highlight,
    titulo: "Organiza tus fechas en Calendario",
    texto: "Crea tus exámenes, talleres y entregas con fecha y prioridad para verlos todos organizados, día por día.",
  },
];

function GuiaUso({ abierta, onToggle }) {
  return (
    <div style={{ background: C.white, border: `1px solid ${C.rule}` }} className="rounded-sm overflow-hidden">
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
          {PASOS_GUIA.map((p, i) => (
            <div key={p.numero} style={{ borderTop: i === 0 ? "none" : `1px solid ${C.ruleSoft}` }} className="flex items-start gap-3 py-3">
              <span style={{ color: p.color, fontFamily: "'Source Serif 4', serif" }} className="text-sm font-semibold tabular-nums w-6 shrink-0">{p.numero}</span>
              <div>
                <p style={{ color: C.ink, fontFamily: "Inter, sans-serif" }} className="text-sm font-medium">{p.titulo}</p>
                <p style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-sm mt-0.5">{p.texto}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============================================================
   INICIO / DASHBOARD
   ============================================================ */
const ORDEN_ESTADO = { imposible: 0, riesgo: 1, mejorar: 2, sin_datos: 3, bien: 4, aprobada: 5 };

function Dashboard({ materias, eventos, setTab, irAMateria, irAFecha }) {
  const hoy = useHoy();
  const cuando = (iso) => { const d = diasEntre(hoy, iso); return d === 0 ? "Hoy" : d === 1 ? "Mañana" : fmtFechaLarga(iso); };
  const conCalculo = materias
    .map((m) => ({ ...m, calc: calcularMateria(m) }))
    .sort((a, b) => ORDEN_ESTADO[a.calc.estadoKey] - ORDEN_ESTADO[b.calc.estadoKey]);
  const materiasDestacadas = conCalculo.slice(0, 4);

  const proximos = eventos
    .filter((e) => e.fecha >= hoy)
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.hora || "").localeCompare(b.hora || ""))
    .slice(0, 5);

  const [guiaAbierta, setGuiaAbierta] = useState(materias.length === 0 && eventos.length === 0);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-2xl">Bienvenido de vuelta</h2>
        <p style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-sm mt-1">Esto es lo que está pasando en tu semestre ahora mismo.</p>
      </div>

      <GuiaUso abierta={guiaAbierta} onToggle={() => setGuiaAbierta((v) => !v)} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Panel Notas */}
        <div style={{ background: C.white, border: `1px solid ${C.rule}` }} className="rounded-sm flex flex-col">
          <div style={{ borderBottom: `1px solid ${C.ruleSoft}` }} className="flex items-center justify-between px-4 py-3">
            <h3 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-lg flex items-center gap-2">
              <BookOpen size={16} style={{ color: C.pine }} /> Notas
            </h3>
            <span style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-xs">{materias.length} {materias.length === 1 ? "materia" : "materias"}</span>
          </div>

          {materias.length === 0 ? (
            <div className="p-4 flex flex-col gap-3">
              <p style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-sm">Aún no has creado ninguna materia.</p>
              <BotonPrimario style={{ alignSelf: "flex-start" }} onClick={() => setTab("notas")}><Plus size={15} /> Crear tu primera materia</BotonPrimario>
            </div>
          ) : (
            <>
              <div className="flex flex-col">
                {materiasDestacadas.map((m, i) => (
                  <button
                    key={m.id}
                    onClick={() => irAMateria(m.id)}
                    style={{ borderTop: i === 0 ? "none" : `1px solid ${C.ruleSoft}` }}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-black/[0.02] transition-colors"
                  >
                    <div className="min-w-0">
                      <p style={{ color: C.ink, fontFamily: "Inter, sans-serif" }} className="text-sm font-medium truncate">{m.nombre}</p>
                      <div className="mt-1"><EstadoPill estadoKey={m.calc.estadoKey} small /></div>
                    </div>
                    <div className="text-right shrink-0">
                      <p style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-xs">Acumulada</p>
                      <p style={{ color: C.ink, fontFamily: "Inter, sans-serif" }} className="text-sm font-semibold tabular-nums">{m.calc.notaAcumulada.toFixed(2)}</p>
                    </div>
                  </button>
                ))}
              </div>
              <button
                onClick={() => setTab("notas")}
                style={{ color: C.pine, fontFamily: "Inter, sans-serif", borderTop: `1px solid ${C.ruleSoft}` }}
                className="text-sm font-medium text-left px-4 py-2.5 max-sm:py-3.5 hover:opacity-80"
              >
                Ver todas tus materias →
              </button>
            </>
          )}
        </div>

        {/* Panel Calendario */}
        <div style={{ background: C.white, border: `1px solid ${C.rule}` }} className="rounded-sm flex flex-col">
          <div style={{ borderBottom: `1px solid ${C.ruleSoft}` }} className="flex items-center justify-between px-4 py-3">
            <h3 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-lg flex items-center gap-2">
              <CalendarDays size={16} style={{ color: C.highlight }} /> Próximo en tu calendario
            </h3>
            {proximos.length > 0 && <span style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-xs">{proximos.length}</span>}
          </div>

          {eventos.length === 0 ? (
            <div className="p-4 flex flex-col gap-3">
              <p style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-sm">Todavía no tienes eventos programados.</p>
              <BotonPrimario style={{ alignSelf: "flex-start" }} onClick={() => setTab("calendario")}><Plus size={15} /> Agregar tu primer evento</BotonPrimario>
            </div>
          ) : proximos.length === 0 ? (
            <div className="p-4">
              <p style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-sm">No tienes actividades próximas. Todo lo que registraste ya pasó.</p>
            </div>
          ) : (
            <>
              <div className="flex flex-col">
                {proximos.map((e, i) => (
                  <button
                    key={e.id}
                    onClick={() => irAFecha(e.fecha)}
                    style={{ borderTop: i === 0 ? "none" : `1px solid ${C.ruleSoft}` }}
                    className="flex items-center gap-3 px-4 py-3 text-left hover:bg-black/[0.02] transition-colors"
                  >
                    <span style={{ background: PRIORIDAD_COLOR[e.prioridad] }} className="w-1.5 h-1.5 rounded-full shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p style={{ color: C.ink, fontFamily: "Inter, sans-serif" }} className="text-sm font-medium truncate">{e.titulo}</p>
                      <p style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-xs mt-0.5">{e.tipo}{e.hora ? ` · ${e.hora}` : ""}</p>
                    </div>
                    <span style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-xs shrink-0">{cuando(e.fecha)}</span>
                  </button>
                ))}
              </div>
              <button
                onClick={() => setTab("calendario")}
                style={{ color: C.pine, fontFamily: "Inter, sans-serif", borderTop: `1px solid ${C.ruleSoft}` }}
                className="text-sm font-medium text-left px-4 py-2.5 max-sm:py-3.5 hover:opacity-80"
              >
                Ver calendario completo →
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   APP
   ============================================================ */
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hayError: false };
  }
  static getDerivedStateFromError() {
    return { hayError: true };
  }
  componentDidCatch(error) {
    console.error("Error en el cuaderno:", error);
  }
  render() {
    if (this.state.hayError) {
      return (
        <div role="alert" style={{ background: C.white, border: `1px solid ${C.rule}` }} className="rounded-sm p-6 flex flex-col gap-3 items-start">
          <h2 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-xl">Algo salió mal al mostrar esta sección</h2>
          <p style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-sm">No se ha borrado ningún dato. Puedes volver al inicio e intentarlo de nuevo.</p>
          <BotonPrimario onClick={() => { this.setState({ hayError: false }); this.props.onVolver(); }}>Volver al inicio</BotonPrimario>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [tab, setTab] = useState("inicio");
  const [materias, setMaterias] = useState([]);
  const [eventos, setEventos] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [focoMateriaId, setFocoMateriaId] = useState(null);
  const [focoFecha, setFocoFecha] = useState(null);

  const irAMateria = (id) => { setFocoMateriaId(id); setTab("notas"); };
  const irAFecha = (iso) => { setFocoFecha(iso); setTab("calendario"); };
  const irATab = (id) => { setFocoMateriaId(null); setFocoFecha(null); setTab(id); };

  // Al cambiar de sección empezamos arriba (en móvil se conservaba el scroll anterior).
  useEffect(() => {
    try { window.scrollTo({ top: 0 }); } catch { /* entornos sin scroll */ }
  }, [tab]);

  useEffect(() => {
    try {
      const guardado = JSON.parse(localStorage.getItem("cuaderno-academico"));
      setMaterias(sanitizarMaterias(guardado?.materias) ?? SEED_MATERIAS);
      setEventos(sanitizarEventos(guardado?.eventos) ?? []);
    } catch {
      setMaterias(SEED_MATERIAS);
      setEventos([]);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem("cuaderno-academico", JSON.stringify({ materias, eventos }));
    } catch (error) {
      console.warn("No se pudo guardar en este navegador:", error);
    }
  }, [materias, eventos, loaded]);

  const NAV = [
    { id: "inicio", label: "Inicio", icon: LayoutGrid },
    { id: "notas", label: "Notas", icon: BookOpen },
    { id: "calendario", label: "Calendario", icon: CalendarDays },
  ];

  return (
    <div style={{ background: C.paper, minHeight: "100vh", color: C.ink }} className="w-full min-h-screen">
      <style>{`
        html, body, #root { min-height: 100%; margin: 0; }
        html, body { background: ${C.paper}; }
        *, *::before, *::after { box-sizing: border-box; }
        body { min-width: 320px; overflow-x: hidden; -webkit-text-size-adjust: 100%; }
        button, input, select, textarea { font: inherit; }
        .tabular-nums { font-variant-numeric: tabular-nums; }
        .app-header-inner, .app-main { width: min(100% - 2rem, 1152px); }
        .modal-caja { max-height: 90vh; max-height: 90dvh; }
        :focus-visible { outline: 2px solid ${C.pine}; outline-offset: 2px; }
        @media (max-width: 639px) {
          .app-header-inner, .app-main { width: min(100% - 1.5rem, 1152px); }
          /* 16 px evita el zoom automático de Safari en iPhone al enfocar un campo */
          input:not([type="range"]):not([type="checkbox"]), select, textarea { font-size: 16px !important; }
        }
        @media (prefers-reduced-motion: reduce) {
          *, *::before, *::after { transition-duration: 0.01ms !important; animation-duration: 0.01ms !important; scroll-behavior: auto !important; }
        }
      `}</style>

      <header style={{ borderBottom: `1px solid ${C.rule}`, background: C.paper, paddingTop: "env(safe-area-inset-top)" }} className="sticky top-0 z-10">
        <div className="app-header-inner mx-auto px-5 py-4 max-sm:py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span style={{ background: C.pine }} className="w-2 h-2 rounded-full inline-block" />
            <h1 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-xl">Cuaderno</h1>
          </div>
          <nav aria-label="Principal" className="hidden sm:flex items-center gap-1">
            {NAV.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => irATab(id)}
                aria-current={tab === id ? "page" : undefined}
                style={{
                  color: tab === id ? C.white : C.inkSoft,
                  background: tab === id ? C.pine : "transparent",
                  fontFamily: "Inter, sans-serif",
                }}
                className="inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-sm font-medium transition-colors hover:opacity-90"
              >
                <Icon size={15} /> {label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="app-main mx-auto px-5 py-8 max-sm:pt-6 max-sm:pb-40">
        <ErrorBoundary key={tab} onVolver={() => setTab("inicio")}>
          {!loaded ? (
            <p style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-sm">Cargando…</p>
          ) : tab === "inicio" ? (
            <Dashboard materias={materias} eventos={eventos} setTab={setTab} irAMateria={irAMateria} irAFecha={irAFecha} />
          ) : tab === "notas" ? (
            <NotasModule materias={materias} setMaterias={setMaterias} focoInicial={focoMateriaId} />
          ) : (
            <CalendarioModule eventos={eventos} setEventos={setEventos} diaInicial={focoFecha} />
          )}
        </ErrorBoundary>
      </main>

      <nav
        aria-label="Navegación inferior"
        style={{ background: C.paper, borderTop: `1px solid ${C.rule}`, paddingBottom: "env(safe-area-inset-bottom)" }}
        className="sm:hidden fixed bottom-0 inset-x-0 z-20 grid grid-cols-3"
      >
        {NAV.map(({ id, label, icon: Icon }) => {
          const activo = tab === id;
          return (
            <button
              key={id}
              onClick={() => irATab(id)}
              aria-current={activo ? "page" : undefined}
              style={{ fontFamily: "Inter, sans-serif", color: activo ? C.pine : C.inkSoft }}
              className="flex flex-col items-center justify-center gap-0.5 min-h-[60px] text-xs font-medium"
            >
              <span style={{ background: activo ? C.pine : "transparent", color: activo ? C.white : C.inkSoft }} className="rounded-full px-5 py-1 transition-colors">
                <Icon size={20} />
              </span>
              {label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
