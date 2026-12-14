import { useConfirmar } from "../../lib/useConfirmar.js";
import { Trash2 } from "lucide-react";
import { limitar } from "../../lib/datos.js";
import { comoNota, estaEnEscala } from "../../lib/escala.js";
import { useConfiguracion } from "../../lib/useConfiguracion.js";
import { C } from "../../tema.js";
import { inputStyle } from "../ui.jsx";

/* ============================================================
   NOTAS — fila de evaluación (editable)
   ============================================================ */
export function EvaluacionRow({ ev, onChange, onDelete }) {
  const [armado, setArmado] = useConfirmar(); // doble clic para eliminar
  const { escala, fmt } = useConfiguracion();
  // Una nota que no cabe en la escala se conserva tal cual y se señala: nunca se recorta al escribir.
  const nota = comoNota(ev.nota);
  const fuera = Number.isFinite(nota) && !estaEnEscala(nota, escala);
  const avisoId = `eval-${ev.id}-aviso`;
  const etiqueta = { color: C.inkSoft, fontFamily: "Inter, sans-serif" };
  return (
    <div data-fila id={`eval-${ev.id}`} style={{ borderBottom: `1px solid ${C.ruleSoft}` }} className="grid grid-cols-12 gap-x-2 gap-y-2 py-3 items-end sm:items-center">
      <input
        style={inputStyle}
        className="col-span-12 sm:col-span-5 rounded-control px-2 py-1.5 text-sm tactil:min-h-[44px]"
        id={`eval-${ev.id}-nombre`}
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
            className="w-full rounded-control px-2 py-1.5 text-sm tabular-nums tactil:min-h-[44px]"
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
          style={fuera ? { ...inputStyle, border: `1px solid ${C.red}` } : inputStyle}
          type="number" min={escala.min} max={escala.max} step={10 ** -escala.decimales}
          className="w-full rounded-control px-2 py-1.5 text-sm tabular-nums tactil:min-h-[44px]"
          id={`eval-${ev.id}-nota`}
          aria-label="Nota de la evaluación"
          aria-invalid={fuera || undefined}
          aria-describedby={fuera ? avisoId : undefined}
          value={ev.nota}
          onChange={(e) => onChange({ ...ev, nota: e.target.value === "" ? "" : Number(e.target.value) })}
          placeholder="—"
        />
      </div>
      <button
        onClick={() => (armado ? onDelete() : setArmado(true))}
        aria-label={armado ? "Toca de nuevo para eliminar la evaluación" : "Eliminar evaluación"}
        title={armado ? "Toca de nuevo para eliminar" : "Eliminar evaluación"}
        style={{ color: armado ? C.red : C.slate, background: armado ? C.redBg : "transparent" }}
        className="col-span-2 sm:col-span-1 justify-self-end inline-flex items-center justify-center rounded-control p-1 hover:opacity-70 transition-colors tactil:w-11 tactil:h-11"
      >
        <Trash2 size={16} />
      </button>
      {fuera && (
        <p id={avisoId} style={{ color: C.red, fontFamily: "Inter, sans-serif" }} className="col-span-12 text-xs -mt-1">
          Esta nota no cabe en la escala {fmt.rango}, así que no cuenta en el cálculo. No la cambié: corrígela cuando quieras.
        </p>
      )}
    </div>
  );
}
