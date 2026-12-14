import { useEffect, useState } from "react";
import { Plus, ArrowLeft } from "lucide-react";
import { uid } from "../../lib/datos.js";
import { calcularMateria } from "../../lib/calculos.js";
import { llevarACampo } from "../../lib/enfoque.js";
import { notaInicialSimulador } from "../../lib/materiaVista.js";
import { useConfiguracion } from "../../lib/useConfiguracion.js";
import { C, SUPERFICIE } from "../../tema.js";
import { BotonSecundario, EstadoPill, Fab } from "../ui.jsx";
import { EvaluacionRow } from "./EvaluacionRow.jsx";
import { CampoNotaMinima } from "./CampoNotaMinima.jsx";
import { PanelEstado } from "./PanelEstado.jsx";
import { BarraEvaluaciones } from "./BarraEvaluaciones.jsx";

/* ============================================================
   NOTAS — detalle de materia
   ============================================================ */
export function MateriaDetalle({ materia, onUpdate, onBack }) {
  const { escala, fmt } = useConfiguracion();
  const calc = calcularMateria(materia, escala);
  const [simNota, setSimNota] = useState(() => notaInicialSimulador(calc, calc.notaMinima, escala));

  const setEvaluaciones = (nuevas) => onUpdate({ ...materia, evaluaciones: nuevas });

  // La evaluación recién agregada: al aparecer, la vista se lleva a su fila (y en PC se enfoca su nombre).
  const [nuevaId, setNuevaId] = useState(null);
  const agregarEvaluacion = () => {
    const id = uid();
    setNuevaId(id);
    setEvaluaciones([...materia.evaluaciones, { id, nombre: "Nueva evaluación", porcentaje: 0, nota: "" }]);
  };
  useEffect(() => {
    if (!nuevaId) return;
    llevarACampo(document.getElementById(`eval-${nuevaId}-nombre`));
    setNuevaId(null);
  }, [nuevaId, materia.evaluaciones]);
  const cambiarEvaluacion = (id, ev) => setEvaluaciones(materia.evaluaciones.map((e) => (e.id === id ? ev : e)));
  const eliminarEvaluacion = (id) => setEvaluaciones(materia.evaluaciones.filter((e) => e.id !== id));

  return (
    <div className="flex flex-col gap-6">
      <button onClick={onBack} style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="inline-flex items-center gap-1.5 text-sm w-fit tactil:min-h-[44px]">
        <ArrowLeft size={15} /> Volver a materias
      </button>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-2xl">{materia.nombre}</h2>
          <div className="mt-2"><EstadoPill estadoKey={calc.estadoKey} /></div>
        </div>
        <div className="flex items-end gap-3">
          <div>
            <label htmlFor="nota-minima" style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="block text-xs font-medium mb-1">Nota mínima para aprobar</label>
            <CampoNotaMinima id="nota-minima" valor={materia.notaMinima} onCommit={(v) => onUpdate({ ...materia, notaMinima: v })} />
          </div>
        </div>
      </div>

      <PanelEstado materia={materia} calc={calc} sim={simNota} onSim={setSimNota} onAgregar={agregarEvaluacion} />

      {materia.evaluaciones.length > 0 && (
        <>
        <BarraEvaluaciones materia={materia} />

        {/* Resumen */}
        <div style={SUPERFICIE} className="rounded-card p-4 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Resumen label="Nota acumulada" valor={fmt.calculo(calc.notaAcumulada)} />
          <Resumen label="Evaluado" valor={`${calc.porcentajeEvaluado.toFixed(0)}%`} />
          <Resumen label="Pendiente" valor={`${calc.porcentajePendiente.toFixed(0)}%`} />
          <Resumen label="Máximo posible" valor={fmt.calculo(calc.notaMaxima)} />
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
          <div style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="hidden sm:grid grid-cols-12 gap-2 text-xs font-medium pb-1">
            <span className="col-span-5">Evaluación</span>
            <span className="col-span-3">Porcentaje</span>
            <span className="col-span-3">Nota</span>
          </div>
          {materia.evaluaciones.map((ev) => (
            <EvaluacionRow key={ev.id} ev={ev} onChange={(v) => cambiarEvaluacion(ev.id, v)} onDelete={() => eliminarEvaluacion(ev.id)} />
          ))}
        </div>
        </>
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
