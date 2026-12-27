import { Check, Plus } from "lucide-react";
import { C, ESTADOS, SUPERFICIE } from "../../tema.js";
import { formatearPorcentaje } from "../../lib/calculos.js";
import { mensajeMateria, proyeccion } from "../../lib/materiaVista.js";
import { useConfiguracion } from "../../lib/useConfiguracion.js";
import { Ilustracion } from "../Ilustracion.jsx";
import { BotonPrimario } from "../ui.jsx";
import { MedidorNota } from "./MedidorNota.jsx";

/* ============================================================
   NOTAS — panel principal de la materia: mensaje + nota necesaria + simulador
   ============================================================ */
const COLOR_TONO = { ok: C.green, atencion: C.yellow, riesgo: C.red, neutro: C.inkSoft };
const ACENTO_TONO = { ok: C.pine, atencion: C.highlight, riesgo: C.red, neutro: C.rule };
const fuente = { fontFamily: "Inter, sans-serif" };
const serif = { fontFamily: "'Source Serif 4', serif" };

export function PanelEstado({ materia, calc, sim, onSim, onAgregar }) {
  const { escala, fmt } = useConfiguracion();
  const m = mensajeMateria(materia, calc, fmt);
  const vacia = materia.evaluaciones.length === 0;
  // Con notas fuera de escala o distribución > 100% no se ofrece simulador: partiría de un cálculo no confiable.
  const hayPendiente = !vacia && calc.porcentajePendiente > 0 && calc.estadoKey !== "revisar" && !calc.distribucionExcedida;
  const aprobada = calc.estadoKey === "aprobada";
  const proy = hayPendiente ? proyeccion(calc, calc.notaMinima, sim, escala) : null;
  const pendiente = formatearPorcentaje(calc.porcentajePendiente);

  return (
    <section
      aria-label="Estado de la materia"
      style={{ ...SUPERFICIE, background: aprobada ? C.pineMist : C.white, borderTop: `4px solid ${ACENTO_TONO[m.tono]}` }}
      className={`rounded-card p-5 grid gap-6 items-center ${hayPendiente ? "md:grid-cols-2" : ""}`}
    >
      {vacia ? (
        <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
          <Ilustracion nombre="cuaderno" tamano={120} />
          <div className="flex flex-col items-center sm:items-start">
            <h3 style={{ ...serif, color: C.ink }} className="text-xl leading-snug">{m.titulo}</h3>
            <p style={{ ...fuente, color: C.inkSoft }} className="text-sm mt-1">{m.detalle}</p>
            <BotonPrimario className="mt-4 max-sm:w-full" onClick={onAgregar}><Plus size={16} /> Agregar mi primera evaluación</BotonPrimario>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-3">
          {aprobada && (
            <span style={{ background: ESTADOS.aprobada.bg, color: C.white }} className="shrink-0 inline-flex items-center justify-center w-10 h-10 rounded-full">
              <Check size={22} strokeWidth={3} aria-hidden="true" />
            </span>
          )}
          <div>
            <h3 style={{ ...serif, color: C.ink }} className="text-xl leading-snug">{m.titulo}</h3>

            {calc.notaNecesaria !== null ? (
              <p className="mt-2 flex items-baseline gap-2 flex-wrap" style={fuente}>
                <span style={{ color: COLOR_TONO[m.tono] }} className="text-5xl font-semibold tabular-nums leading-none">{fmt.necesaria(calc.notaNecesaria)}</span>
                <span style={{ color: C.inkSoft }} className="text-sm">necesitas en el {pendiente}% que falta para llegar a {fmt.nota(calc.notaMinima)}</span>
              </p>
            ) : (
              <p style={{ ...fuente, color: C.inkSoft }} className="text-sm mt-1">{m.detalle}</p>
            )}
          </div>
        </div>
      )}

      {hayPendiente && (
        <div>
          <p style={{ ...fuente, color: C.inkSoft }} className="text-sm mb-1">
            Si en el <strong style={{ color: C.ink }}>{pendiente}%</strong> que falta sacas{" "}
            <span style={{ color: C.ink }} className="text-xl font-semibold tabular-nums">{fmt.nota(sim)}</span>
          </p>
          <MedidorNota necesaria={calc.notaNecesaria} valor={sim} onChange={onSim} etiqueta={`Nota que sacarías en el ${pendiente}% restante`} />
          <p style={fuente} className="mt-1 text-sm">
            <span style={{ color: C.inkSoft }}>Nota proyectada:</span>{" "}
            <strong className="tabular-nums" style={{ color: proy.aprueba ? C.green : C.highlightText }}>{fmt.calculo(proy.final)}</strong>{" "}
            <span style={{ color: proy.aprueba ? C.green : C.highlightText }}>
              {proy.aprueba ? "· aprobarías" : `· te faltarían ${fmt.diferencia(proy.falta)}`}
            </span>
          </p>
          <p style={{ ...fuente, color: C.slate }} className="text-xs mt-2">Esto es solo un ensayo — no modifica tus notas reales.</p>
        </div>
      )}
    </section>
  );
}
