import React, { useState, useEffect, useMemo } from "react";
import {
  Plus, Trash2, X, ChevronLeft, ChevronRight, ChevronDown, ChevronUp, BookOpen,
  CalendarDays, LayoutGrid, Pencil, ArrowLeft, Sparkles
} from "lucide-react";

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
  white: "#FBFAF5",
  green: "#3E8E5B",
  greenBg: "#E4EFE3",
  yellow: "#B98A22",
  yellowBg: "#F3EAD3",
  red: "#B4503F",
  redBg: "#F2E0DA",
  blue: "#3A6EA5",
  blueBg: "#DFE7EF",
  graphite: "#4A4A46",
  graphiteBg: "#E2E0DA",
  slate: "#8B9186",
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

const TIPOS_EVENTO = ["Examen", "Parcial", "Quiz", "Taller", "Trabajo", "Proyecto", "Entrega", "Presentación", "Tarea", "Otro"];
const PRIORIDADES = ["Alta", "Media", "Baja"];
const PRIORIDAD_COLOR = { Alta: C.red, Media: C.highlight, Baja: C.pine };
const DIAS_SEMANA = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const MESES = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];

const uid = () => Math.random().toString(36).slice(2, 10);
const pad = (n) => String(n).padStart(2, "0");
const isoLocal = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseIsoLocal = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const todayIso = isoLocal(new Date());
const fmtFechaLarga = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return `${dt.getDate()} de ${MESES[dt.getMonth()].toLowerCase()}`;
};

const SEED_MATERIAS = [
  {
    id: uid(),
    nombre: "Cálculo Integral",
    notaMinima: 3.0,
    evaluaciones: [
      { id: uid(), nombre: "Parcial 1", porcentaje: 30, nota: 3.5 },
      { id: uid(), nombre: "Parcial 2", porcentaje: 30, nota: "" },
      { id: uid(), nombre: "Final", porcentaje: 40, nota: "" },
    ],
  },
];

/* ============================================================
   DATOS GUARDADOS — validación defensiva
   ============================================================ */
const NOTA_MAX = 5;
const limitar = (n, min, max) => Math.min(max, Math.max(min, n));
const esTexto = (v) => typeof v === "string";
const comoNumero = (v) => (v === "" || v === null || v === undefined ? NaN : Number(v));
const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/;

// Devuelve una lista segura de materias, o null si lo guardado no tiene forma de lista.
function sanitizarMaterias(lista) {
  if (!Array.isArray(lista)) return null;
  return lista
    .filter((m) => m && typeof m === "object" && esTexto(m.nombre))
    .map((m) => {
      const minima = comoNumero(m.notaMinima);
      return {
        id: esTexto(m.id) && m.id ? m.id : uid(),
        nombre: m.nombre,
        notaMinima: Number.isFinite(minima) ? limitar(minima, 0, NOTA_MAX) : 3.0,
        evaluaciones: (Array.isArray(m.evaluaciones) ? m.evaluaciones : [])
          .filter((e) => e && typeof e === "object")
          .map((e) => {
            const p = comoNumero(e.porcentaje);
            const n = comoNumero(e.nota);
            return {
              id: esTexto(e.id) && e.id ? e.id : uid(),
              nombre: esTexto(e.nombre) ? e.nombre : "",
              porcentaje: Number.isFinite(p) ? limitar(p, 0, 100) : 0,
              nota: Number.isFinite(n) ? limitar(n, 0, NOTA_MAX) : "",
            };
          }),
      };
    });
}

// Devuelve una lista segura de eventos, o null si lo guardado no tiene forma de lista.
function sanitizarEventos(lista) {
  if (!Array.isArray(lista)) return null;
  return lista
    .filter((e) => e && typeof e === "object" && esTexto(e.titulo) && esTexto(e.fecha) && FECHA_ISO.test(e.fecha))
    .map((e) => ({
      id: esTexto(e.id) && e.id ? e.id : uid(),
      titulo: e.titulo,
      fecha: e.fecha,
      hora: esTexto(e.hora) ? e.hora : "",
      tipo: TIPOS_EVENTO.includes(e.tipo) ? e.tipo : "Otro",
      prioridad: PRIORIDADES.includes(e.prioridad) ? e.prioridad : "Media",
      descripcion: esTexto(e.descripcion) ? e.descripcion : "",
    }));
}

/* ============================================================
   CÁLCULOS — puros, sin efectos secundarios
   ============================================================ */
function calcularMateria(materia) {
  const evals = Array.isArray(materia.evaluaciones) ? materia.evaluaciones : [];
  const porcentajeTotal = evals.reduce((s, e) => s + Number(e.porcentaje || 0), 0);
  const evaluadas = evals.filter((e) => e.nota !== "" && e.nota !== null && e.nota !== undefined);
  const porcentajeEvaluado = evaluadas.reduce((s, e) => s + Number(e.porcentaje || 0), 0);
  const notaAcumulada = evaluadas.reduce((s, e) => s + Number(e.nota) * (Number(e.porcentaje) / 100), 0);
  const porcentajePendiente = Math.max(0, 100 - porcentajeEvaluado);

  let distribucionMsg = null;
  let distribucionOk = true;
  if (evals.length > 0) {
    if (porcentajeTotal < 100) {
      distribucionMsg = `Falta distribuir el ${(100 - porcentajeTotal).toFixed(0)}%.`;
      distribucionOk = false;
    } else if (porcentajeTotal > 100) {
      distribucionMsg = `La distribución supera el 100% (lleva ${porcentajeTotal.toFixed(0)}%).`;
      distribucionOk = false;
    } else {
      distribucionMsg = "Distribución completa.";
    }
  }

  let estadoKey = "sin_datos";
  let notaNecesaria = null;
  if (evals.length > 0) {
    if (porcentajePendiente <= 0) {
      estadoKey = notaAcumulada >= materia.notaMinima - 0.001 ? "aprobada" : "imposible";
    } else if (evaluadas.length > 0 && notaAcumulada >= materia.notaMinima - 0.001) {
      // La nota mínima ya está asegurada: lo que falta solo puede sumar.
      estadoKey = "aprobada";
    } else {
      const maxPosible = notaAcumulada + (porcentajePendiente / 100) * 5;
      if (maxPosible < materia.notaMinima - 0.001) {
        estadoKey = "imposible";
      } else {
        const necesaria = (materia.notaMinima - notaAcumulada) / (porcentajePendiente / 100);
        notaNecesaria = Math.max(0, necesaria);
        if (notaNecesaria <= 3) estadoKey = "bien";
        else if (notaNecesaria <= 4) estadoKey = "mejorar";
        else estadoKey = "riesgo";
      }
    }
  }

  return { porcentajeTotal, porcentajeEvaluado, porcentajePendiente, notaAcumulada, notaNecesaria, estadoKey, distribucionMsg, distribucionOk };
}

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

function BotonPrimario({ children, onClick, style, type = "button" }) {
  return (
    <button
      type={type}
      onClick={onClick}
      style={{ background: C.pine, color: C.white, fontFamily: "Inter, sans-serif", ...style }}
      className="inline-flex items-center gap-1.5 rounded-sm px-3.5 py-2 text-sm font-medium hover:opacity-90 transition-opacity"
    >
      {children}
    </button>
  );
}

function BotonSecundario({ children, onClick, style }) {
  return (
    <button
      onClick={onClick}
      style={{ color: C.ink, border: `1px solid ${C.rule}`, fontFamily: "Inter, sans-serif", ...style }}
      className="inline-flex items-center gap-1.5 rounded-sm px-3.5 py-2 text-sm font-medium hover:bg-black/[0.03] transition-colors"
    >
      {children}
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
          className="shrink-0 p-1 hover:opacity-70"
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
  return (
    <div style={{ borderBottom: `1px solid ${C.ruleSoft}` }} className="evaluation-row grid grid-cols-12 gap-2 py-2.5 items-center">
      <input
        style={inputStyle}
        className="col-span-5 rounded-sm px-2 py-1.5 text-sm"
        aria-label="Nombre de la evaluación"
        value={ev.nombre}
        onChange={(e) => onChange({ ...ev, nombre: e.target.value })}
        placeholder="Nombre"
      />
      <div className="col-span-3 flex items-center gap-1">
        <input
          style={inputStyle}
          type="number" min={0} max={100} step={1}
          className="w-full rounded-sm px-2 py-1.5 text-sm tabular-nums"
          aria-label="Porcentaje de la evaluación"
          value={ev.porcentaje}
          onChange={(e) => onChange({ ...ev, porcentaje: e.target.value === "" ? 0 : limitar(Number(e.target.value), 0, 100) })}
        />
        <span style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-sm">%</span>
      </div>
      <input
        style={inputStyle}
        type="number" min={0} max={5} step={0.1}
        className="col-span-3 rounded-sm px-2 py-1.5 text-sm tabular-nums"
        aria-label="Nota de la evaluación"
        value={ev.nota}
        onChange={(e) => onChange({ ...ev, nota: e.target.value === "" ? "" : limitar(Number(e.target.value), 0, NOTA_MAX) })}
        placeholder="—"
      />
      <button onClick={onDelete} aria-label="Eliminar evaluación" style={{ color: C.slate }} className="col-span-1 flex justify-end" title="Eliminar evaluación">
        <Trash2 size={15} style={{ color: C.slate }} />
      </button>
    </div>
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
      <button onClick={onBack} style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="inline-flex items-center gap-1.5 text-sm w-fit">
        <ArrowLeft size={15} /> Volver a materias
      </button>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-2xl">{materia.nombre}</h2>
          <div className="mt-2"><EstadoPill estadoKey={calc.estadoKey} /></div>
        </div>
        <div className="flex items-end gap-3">
          <Campo label="Nota mínima para aprobar">
            <input
              style={inputStyle}
              type="number" min={0} max={5} step={0.1}
              className="w-24 rounded-sm px-2 py-1.5 text-sm tabular-nums"
              value={materia.notaMinima}
              onChange={(e) => onUpdate({ ...materia, notaMinima: Math.min(5, Math.max(0, Number(e.target.value))) })}
            />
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
        <p style={{ color: calc.distribucionOk ? C.green : C.highlight, fontFamily: "Inter, sans-serif" }} className="text-sm -mt-3">
          {calc.distribucionMsg}
        </p>
      )}

      {/* Evaluaciones */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h3 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-lg">Evaluaciones</h3>
          <BotonSecundario onClick={agregarEvaluacion}><Plus size={15} /> Agregar evaluación</BotonSecundario>
        </div>
        {materia.evaluaciones.length === 0 ? (
          <p style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-sm py-6 text-center border rounded-sm" >
            Esta materia todavía no tiene evaluaciones. Agrega la primera para empezar a calcular tu nota.
          </p>
        ) : (
          <div>
            <div style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="grid grid-cols-12 gap-2 text-xs font-medium pb-1">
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
        {!creando && <BotonPrimario onClick={() => setCreando(true)}><Plus size={16} /> Nueva materia</BotonPrimario>}
      </div>

      {creando && (
        <div style={{ background: C.white, border: `1px solid ${C.rule}` }} className="rounded-sm p-3 flex items-center gap-2">
          <input
            autoFocus
            style={inputStyle}
            className="flex-1 rounded-sm px-3 py-2 text-sm"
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
        className="rounded-sm w-full max-w-md p-5 flex flex-col gap-3 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-lg">
            {inicial.id ? "Editar evento" : "Nuevo evento"}
          </h3>
          <button onClick={onClose} aria-label="Cerrar" style={{ color: C.slate }}><X size={18} /></button>
        </div>

        <Campo label="Título">
          <input style={inputStyle} className="w-full rounded-sm px-3 py-2 text-sm" value={form.titulo} onChange={(e) => set("titulo", e.target.value)} placeholder="Ej. Parcial de Cálculo" />
        </Campo>

        <div className="grid grid-cols-2 gap-3">
          <Campo label="Fecha">
            <input style={inputStyle} type="date" className="w-full rounded-sm px-3 py-2 text-sm" value={form.fecha} onChange={(e) => set("fecha", e.target.value)} />
          </Campo>
          <Campo label="Hora (opcional)">
            <input style={inputStyle} type="time" className="w-full rounded-sm px-3 py-2 text-sm" value={form.hora || ""} onChange={(e) => set("hora", e.target.value)} />
          </Campo>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Campo label="Tipo">
            <select style={inputStyle} className="w-full rounded-sm px-3 py-2 text-sm" value={form.tipo} onChange={(e) => set("tipo", e.target.value)}>
              {TIPOS_EVENTO.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </Campo>
          <Campo label="Prioridad">
            <select style={inputStyle} className="w-full rounded-sm px-3 py-2 text-sm" value={form.prioridad} onChange={(e) => set("prioridad", e.target.value)}>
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
function CalendarioModule({ eventos, setEventos, diaInicial }) {
  const [cursor, setCursor] = useState(diaInicial ? parseIsoLocal(diaInicial) : new Date());
  const [diaSeleccionado, setDiaSeleccionado] = useState(diaInicial || todayIso);
  const [modal, setModal] = useState(null); // {id?, ...} | null
  const [confirmarId, setConfirmarId] = useState(null);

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

  const eventosPorDia = (iso) => eventos.filter((e) => e.fecha === iso).sort((a, b) => (a.hora || "").localeCompare(b.hora || ""));

  const guardarEvento = (form) => {
    if (form.id) setEventos(eventos.map((e) => (e.id === form.id ? form : e)));
    else setEventos([...eventos, { ...form, id: uid() }]);
    setModal(null);
  };
  const eliminarEvento = (id) => { setEventos(eventos.filter((e) => e.id !== id)); setConfirmarId(null); };

  const eventosDelDia = eventosPorDia(diaSeleccionado);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-2xl">Calendario</h2>
        <BotonPrimario onClick={() => setModal({ titulo: "", fecha: diaSeleccionado, hora: "", tipo: "Examen", prioridad: "Media", descripcion: "" })}>
          <Plus size={16} /> Nuevo evento
        </BotonPrimario>
      </div>

      <div className="flex flex-col lg:flex-row gap-5">
        {/* Grid del mes */}
        <div style={{ background: C.white, border: `1px solid ${C.rule}` }} className="rounded-sm p-4 flex-1">
          <div className="flex items-center justify-between mb-3">
            <button onClick={() => setCursor(new Date(year, month - 1, 1))} aria-label="Mes anterior" style={{ color: C.inkSoft }} className="p-1 hover:opacity-70"><ChevronLeft size={18} /></button>
            <h3 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-lg">{MESES[month]} {year}</h3>
            <button onClick={() => setCursor(new Date(year, month + 1, 1))} aria-label="Mes siguiente" style={{ color: C.inkSoft }} className="p-1 hover:opacity-70"><ChevronRight size={18} /></button>
          </div>

          <div style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="grid grid-cols-7 text-xs font-medium mb-1">
            {DIAS_SEMANA.map((d) => <div key={d} className="text-center py-1">{d}</div>)}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {celdas.map(({ date, iso, current }) => {
              const evs = eventosPorDia(iso);
              const seleccionado = iso === diaSeleccionado;
              const esHoy = iso === todayIso;
              return (
                <button
                  key={iso}
                  onClick={() => setDiaSeleccionado(iso)}
                  style={{
                    background: seleccionado ? C.pine : "transparent",
                    border: esHoy && !seleccionado ? `1px solid ${C.pine}` : "1px solid transparent",
                    opacity: current ? 1 : 0.35,
                    minHeight: 64,
                  }}
                  className="rounded-sm p-1.5 flex flex-col items-start text-left hover:bg-black/[0.04] transition-colors"
                >
                  <span style={{ color: seleccionado ? C.white : C.ink, fontFamily: "Inter, sans-serif" }} className="text-xs font-medium tabular-nums">{date.getDate()}</span>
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
        <div style={{ background: C.white, border: `1px solid ${C.rule}` }} className="rounded-sm p-4 w-full lg:w-80 shrink-0">
          <h3 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-lg mb-3 capitalize">{fmtFechaLarga(diaSeleccionado)}</h3>
          {eventosDelDia.length === 0 ? (
            <p style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-sm">No tienes actividades programadas.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {eventosDelDia.map((e) => (
                <div key={e.id} style={{ borderLeft: `3px solid ${PRIORIDAD_COLOR[e.prioridad]}`, background: C.paperDark }} className="rounded-sm p-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p style={{ color: C.ink, fontFamily: "Inter, sans-serif" }} className="text-sm font-medium">{e.titulo}</p>
                      <p style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-xs mt-0.5">
                        {e.tipo}{e.hora ? ` · ${e.hora}` : ""}
                      </p>
                      {e.descripcion && <p style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-xs mt-1">{e.descripcion}</p>}
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <button onClick={() => setModal(e)} aria-label="Editar evento" style={{ color: C.slate }} className="p-1 hover:opacity-70"><Pencil size={13} /></button>
                      <button onClick={() => setConfirmarId(confirmarId === e.id ? null : e.id)} aria-label="Eliminar evento" style={{ color: confirmarId === e.id ? C.red : C.slate }} className="p-1 hover:opacity-70"><Trash2 size={13} /></button>
                    </div>
                  </div>
                  {confirmarId === e.id && (
                    <div className="flex items-center gap-2 mt-2">
                      <span style={{ color: C.red, fontFamily: "Inter, sans-serif" }} className="text-xs">¿Eliminar?</span>
                      <button onClick={() => eliminarEvento(e.id)} style={{ color: C.red, fontFamily: "Inter, sans-serif" }} className="text-xs font-medium underline">Sí</button>
                      <button onClick={() => setConfirmarId(null)} style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-xs underline">No</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {modal && (
        <EventoModal inicial={modal} onSave={guardarEvento} onClose={() => setModal(null)} />
      )}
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
  const conCalculo = materias
    .map((m) => ({ ...m, calc: calcularMateria(m) }))
    .sort((a, b) => ORDEN_ESTADO[a.calc.estadoKey] - ORDEN_ESTADO[b.calc.estadoKey]);
  const materiasDestacadas = conCalculo.slice(0, 4);

  const proximos = eventos
    .filter((e) => e.fecha >= todayIso)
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
                className="text-sm font-medium text-left px-4 py-2.5 hover:opacity-80"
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
                    <span style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-xs shrink-0 capitalize">{fmtFechaLarga(e.fecha)}</span>
                  </button>
                ))}
              </div>
              <button
                onClick={() => setTab("calendario")}
                style={{ color: C.pine, fontFamily: "Inter, sans-serif", borderTop: `1px solid ${C.ruleSoft}` }}
                className="text-sm font-medium text-left px-4 py-2.5 hover:opacity-80"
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
        body { min-width: 320px; overflow-x: hidden; }
        button, input, select, textarea { font: inherit; }
        .tabular-nums { font-variant-numeric: tabular-nums; }
        .app-header-inner, .app-main { width: min(100% - 2rem, 1152px); }
        .app-nav { display: flex; }
        @media (max-width: 640px) {
          .app-header-inner { padding-top: 0.75rem; padding-bottom: 0.75rem; }
          .app-nav { width: 100%; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); }
          .app-nav button { justify-content: center; padding-left: 0.5rem; padding-right: 0.5rem; }
          .app-main { width: min(100% - 1.5rem, 1152px); padding-top: 1.5rem; padding-bottom: 2rem; }
          .evaluation-row { grid-template-columns: minmax(0, 1fr) auto !important; }
          .evaluation-row > input:first-child { grid-column: 1 / -1 !important; }
          .evaluation-row > div { grid-column: 1 !important; }
          .evaluation-row > input:nth-of-type(2) { grid-column: 2 !important; }
          .evaluation-row > button { grid-column: 1 / -1 !important; justify-content: flex-start; }
        }
      `}</style>

      <header style={{ borderBottom: `1px solid ${C.rule}`, background: C.paper }} className="sticky top-0 z-10">
        <div className="app-header-inner mx-auto px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span style={{ background: C.pine }} className="w-2 h-2 rounded-full inline-block" />
            <h1 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-xl">Cuaderno</h1>
          </div>
          <nav className="app-nav items-center gap-1">
            {NAV.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => { setFocoMateriaId(null); setFocoFecha(null); setTab(id); }}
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

      <main className="app-main mx-auto px-5 py-8">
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
    </div>
  );
}
