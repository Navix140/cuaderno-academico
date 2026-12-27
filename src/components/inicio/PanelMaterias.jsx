import { BookOpen, Plus } from "lucide-react";
import { formatearPorcentaje } from "../../lib/calculos.js";
import { datoDestacado, ordenarPorAtencion } from "../../lib/inicioVista.js";
import { useConfiguracion } from "../../lib/useConfiguracion.js";
import { C, ESTADOS, SUPERFICIE } from "../../tema.js";
import { EstadoVacio } from "../Ilustracion.jsx";
import { BarraProgreso, BotonPrimario, EstadoPill } from "../ui.jsx";

/* ============================================================
   INICIO — mis materias (las que más atención necesitan, primero)
   ============================================================ */
const fuente = { fontFamily: "Inter, sans-serif" };
const MAXIMO = 4;
const COLOR_DATO = { bien: C.green, mejorar: C.yellow, riesgo: C.red, aprobada: C.green, imposible: C.graphite, sin_datos: C.inkSoft, revisar: C.yellow, revisar_porcentajes: C.yellow };

export function PanelMaterias({ materias, irAMateria, onNuevaMateria, onVerTodas }) {
  const { escala, fmt } = useConfiguracion();
  const ordenadas = ordenarPorAtencion(materias, escala);
  const visibles = ordenadas.slice(0, MAXIMO);
  return (
    <section aria-label="Mis materias" style={SUPERFICIE} className="rounded-card flex flex-col overflow-hidden">
      <div style={{ borderBottom: `1px solid ${C.ruleSoft}` }} className="flex items-center justify-between px-4 py-3">
        <h3 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-lg flex items-center gap-2">
          <BookOpen size={17} style={{ color: C.pine }} aria-hidden="true" /> Mis materias
        </h3>
        <span style={{ color: C.inkSoft, ...fuente }} className="text-xs">{materias.length} {materias.length === 1 ? "materia" : "materias"}</span>
      </div>

      {materias.length === 0 ? (
        <EstadoVacio compacto ilustracion="cuaderno" accion={<BotonPrimario onClick={onNuevaMateria}><Plus size={15} /> Crear mi primera materia</BotonPrimario>}>
          Aún no has creado ninguna materia.
        </EstadoVacio>
      ) : (
        <>
          <div className="flex flex-col">
            {visibles.map((m, i) => {
              const dato = datoDestacado(m.calc, fmt);
              return (
                <button
                  key={m.id}
                  onClick={() => irAMateria(m.id)}
                  style={{ borderTop: i === 0 ? "none" : `1px solid ${C.ruleSoft}` }}
                  className="px-4 py-3 text-left hover:bg-black/[0.03] active:bg-black/[0.05] transition-colors flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p style={{ color: C.ink, ...fuente }} className="text-sm font-medium truncate">{m.nombre}</p>
                    <EstadoPill estadoKey={m.calc.estadoKey} small />
                  </div>
                  <BarraProgreso evaluado={m.calc.porcentajeEvaluado} />
                  <div style={fuente} className="flex items-baseline justify-between text-xs">
                    <span style={{ color: C.inkSoft }}>Evaluado {formatearPorcentaje(m.calc.porcentajeEvaluado)}%</span>
                    <span style={{ color: C.inkSoft }}>{dato.etiqueta} <strong className="text-sm tabular-nums" style={{ color: COLOR_DATO[m.calc.estadoKey] }}>{dato.valor}</strong></span>
                  </div>
                </button>
              );
            })}
          </div>
          <button onClick={onVerTodas} style={{ color: C.pine, borderTop: `1px solid ${C.ruleSoft}`, ...fuente }} className="text-sm font-medium text-left px-4 py-2.5 tactil:py-3.5 hover:bg-black/[0.03] mt-auto">
            {materias.length > MAXIMO ? `Ver las ${materias.length} materias →` : "Ver todas tus materias →"}
          </button>
        </>
      )}
    </section>
  );
}
