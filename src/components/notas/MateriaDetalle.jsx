import { useState } from "react";
import { Plus, ArrowLeft, Sparkles } from "lucide-react";
import { uid } from "../../lib/datos.js";
import { calcularMateria } from "../../lib/calculos.js";
import { C } from "../../tema.js";
import { BotonSecundario, Campo, EstadoPill, Fab } from "../ui.jsx";
import { EvaluacionRow } from "./EvaluacionRow.jsx";
import { CampoNotaMinima } from "./CampoNotaMinima.jsx";

/* ============================================================
   NOTAS — detalle de materia + simulador
   ============================================================ */
export function MateriaDetalle({ materia, onUpdate, onBack }) {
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

export function Resumen({ label, valor }) {
  return (
    <div>
      <p style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-xs mb-0.5">{label}</p>
      <p style={{ color: C.ink, fontFamily: "Inter, sans-serif" }} className="text-xl font-semibold tabular-nums">{valor}</p>
    </div>
  );
}
