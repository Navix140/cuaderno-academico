import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { MESES, fmtFechaLarga } from "../../lib/fechas.js";
import { chipsDelDia, textoChip, tooltipChip } from "../../lib/calendarioVista.js";
import { C, DIAS_SEMANA, PRIORIDAD_CHIP, PRIORIDAD_COLOR, SUPERFICIE } from "../../tema.js";

/* ============================================================
   CALENDARIO — cuadrícula del mes
   Móvil: puntos de color. Escritorio (≥ 768 px): etiquetas con el título, y un «+»
   al pasar el cursor para crear un evento justo en ese día.
   ============================================================ */
const fuente = { fontFamily: "Inter, sans-serif" };

export function CuadriculaMes({ year, month, celdas, eventosPorDia, diaSeleccionado, hoy, onSeleccionar, onNuevoEnDia, onCambiarMes }) {
  return (
    <div style={SUPERFICIE} className="rounded-card p-4 flex-1">
      <div className="flex items-center justify-between mb-3">
        <button onClick={() => onCambiarMes(-1)} aria-label="Mes anterior" style={{ color: C.inkSoft }} className="inline-flex items-center justify-center w-11 h-11 -ml-2 hover:opacity-70"><ChevronLeft size={20} /></button>
        <h3 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-lg">{MESES[month]} {year}</h3>
        <button onClick={() => onCambiarMes(1)} aria-label="Mes siguiente" style={{ color: C.inkSoft }} className="inline-flex items-center justify-center w-11 h-11 -mr-2 hover:opacity-70"><ChevronRight size={20} /></button>
      </div>

      <div style={{ color: C.inkSoft, ...fuente }} className="grid grid-cols-7 text-xs font-medium mb-1">
        {DIAS_SEMANA.map((d) => <div key={d} className="text-center py-1">{d}</div>)}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {celdas.map(({ date, iso, current }) => {
          const evs = eventosPorDia(iso);
          const { visibles, resto } = chipsDelDia(evs, 2);
          const seleccionado = iso === diaSeleccionado;
          const esHoy = iso === hoy;
          return (
            <div key={iso} className="group relative" style={{ opacity: current ? 1 : 0.5 }}>
              <button
                onClick={() => onSeleccionar(iso)}
                aria-pressed={seleccionado}
                aria-label={`${fmtFechaLarga(iso)}${evs.length ? `, ${evs.length} ${evs.length === 1 ? "evento" : "eventos"}` : ""}`}
                style={{ background: seleccionado ? C.pine : "transparent" }}
                className="w-full h-full min-h-[64px] md:min-h-[104px] rounded-control p-1.5 flex flex-col items-start text-left hover:bg-black/[0.04] transition-colors"
              >
                <span
                  style={{
                    ...fuente,
                    background: esHoy ? (seleccionado ? C.white : C.pine) : "transparent",
                    color: esHoy ? (seleccionado ? C.pine : C.white) : (seleccionado ? C.white : C.ink),
                  }}
                  className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs tabular-nums ${esHoy ? "font-bold" : "font-medium"}`}
                >
                  {date.getDate()}
                </span>

                {/* móvil y tablet angosta: puntos */}
                <div className="flex flex-wrap gap-0.5 mt-1 md:hidden">
                  {evs.slice(0, 3).map((e) => (
                    <span
                      key={e.id}
                      style={e.completado
                        ? { background: "transparent", boxShadow: `inset 0 0 0 1.5px ${seleccionado ? C.white : PRIORIDAD_COLOR[e.prioridad]}` }
                        : { background: seleccionado ? C.white : PRIORIDAD_COLOR[e.prioridad] }}
                      className="w-1.5 h-1.5 rounded-full"
                    />
                  ))}
                  {evs.length > 3 && <span style={{ color: seleccionado ? C.white : C.inkSoft, ...fuente }} className="text-[10px]">+{evs.length - 3}</span>}
                </div>

                {/* escritorio: etiquetas con el título */}
                <div className="hidden md:flex flex-col gap-1 mt-1 w-full min-w-0">
                  {visibles.map((e) => (
                    <span key={e.id} title={tooltipChip(e)} style={{ background: e.completado ? C.slateBg : PRIORIDAD_CHIP[e.prioridad].bg, color: e.completado ? C.slate : PRIORIDAD_CHIP[e.prioridad].fg, ...fuente }} className={`block truncate rounded-md px-1.5 py-0.5 text-[11px] leading-4 font-medium ${e.completado ? "line-through" : ""}`}>
                      {textoChip(e)}
                    </span>
                  ))}
                  {resto > 0 && <span style={{ color: seleccionado ? C.white : C.inkSoft, ...fuente }} className="text-[11px] font-medium px-1">+{resto} más</span>}
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNuevoEnDia(iso)}
                aria-label={`Agregar evento el ${fmtFechaLarga(iso)}`}
                style={{ background: C.pine, color: C.white }}
                className="hidden md:inline-flex absolute top-1 right-1 w-6 h-6 items-center justify-center rounded-full opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
              >
                <Plus size={14} aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>

      <div style={{ color: C.inkSoft, ...fuente }} className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-3 text-xs">
        <span>Prioridad:</span>
        {["Alta", "Media", "Baja"].map((pr) => (
          <span key={pr} className="inline-flex items-center gap-1.5">
            <span style={{ background: PRIORIDAD_COLOR[pr] }} className="w-2 h-2 rounded-full" aria-hidden="true" /> {pr}
          </span>
        ))}
      </div>
    </div>
  );
}
