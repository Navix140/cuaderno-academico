import { Trash2 } from "lucide-react";
import { calcularMateria, formatearPorcentaje } from "../../lib/calculos.js";
import { useConfirmar } from "../../lib/useConfirmar.js";
import { useConfiguracion } from "../../lib/useConfiguracion.js";
import { C, SUPERFICIE } from "../../tema.js";
import { BarraProgreso, EstadoPill } from "../ui.jsx";

/* ============================================================
   NOTAS — tarjeta de materia
   ============================================================ */
export function MateriaCard({ materia, onOpen, onDelete }) {
  const { escala, fmt } = useConfiguracion();
  const calc = calcularMateria(materia, escala);
  const [confirmar, setConfirmar] = useConfirmar();
  return (
    <div
      style={SUPERFICIE}
      className="rounded-card p-4 flex flex-col gap-3 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.99] transition cursor-pointer"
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
          className="shrink-0 inline-flex items-center justify-center p-1 hover:opacity-70 tactil:w-11 tactil:h-11 tactil:-mt-2 tactil:-mr-2"
          title="Eliminar materia"
          aria-label="Eliminar materia"
        >
          <Trash2 size={15} />
        </button>
      </div>
      <div><EstadoPill estadoKey={calc.estadoKey} small /></div>
      <div>
        <div style={{ fontFamily: "Inter, sans-serif", color: C.inkSoft }} className="flex justify-between text-xs mb-1">
          <span>Evaluado {formatearPorcentaje(calc.porcentajeEvaluado)}%</span>
          <span className="tabular-nums">
            {calc.distribucionExcedida ? `Porcentajes: ${formatearPorcentaje(calc.porcentajeTotal)}%` : `Acumulada: ${fmt.calculo(calc.notaAcumulada)}`}
          </span>
        </div>
        <BarraProgreso evaluado={calc.porcentajeEvaluado} />
      </div>
      {calc.notaNecesaria !== null && (
        <p style={{ fontFamily: "Inter, sans-serif", color: C.inkSoft }} className="text-xs">
          Necesitas aprox. <span className="tabular-nums font-medium" style={{ color: C.ink }}>{fmt.necesaria(calc.notaNecesaria)}</span> en el {formatearPorcentaje(calc.porcentajePendiente)}% restante.
        </p>
      )}
      {confirmar && (
        <p style={{ color: C.red, fontFamily: "Inter, sans-serif" }} className="text-xs">Clic de nuevo para eliminar.</p>
      )}
    </div>
  );
}
