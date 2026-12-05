import { CalendarDays, ChevronRight, Plus } from "lucide-react";
import { diasEntre, etiquetaDia } from "../../lib/fechas.js";
import { agruparPorDia, cuandoRelativo } from "../../lib/inicioVista.js";
import { C, ESTADOS, PRIORIDAD_COLOR, SUPERFICIE } from "../../tema.js";
import { BotonPrimario } from "../ui.jsx";

/* ============================================================
   INICIO — hoy y esta semana
   ============================================================ */
const fuente = { fontFamily: "Inter, sans-serif" };

function Fila({ e, onClick }) {
  return (
    <button onClick={onClick} className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-black/[0.03] active:bg-black/[0.05] transition-colors max-sm:min-h-[56px]">
      <span style={{ background: PRIORIDAD_COLOR[e.prioridad] }} className="w-1 self-stretch rounded-full shrink-0" aria-label={`Prioridad ${e.prioridad.toLowerCase()}`} role="img" />
      <div className="min-w-0 flex-1">
        <p style={{ color: C.ink, ...fuente }} className="text-sm font-medium truncate">{e.titulo}</p>
        <p style={{ color: C.inkSoft, ...fuente }} className="text-xs mt-0.5">{e.tipo}{e.hora ? ` · ${e.hora}` : ""}</p>
      </div>
      <ChevronRight size={16} style={{ color: C.slate }} aria-hidden="true" />
    </button>
  );
}

export function PanelSemana({ hoy, res, irAFecha, onNuevoEvento, onVerCalendario }) {
  const grupos = agruparPorDia(res.semana);
  return (
    <section aria-label="Hoy y esta semana" style={SUPERFICIE} className="rounded-card flex flex-col overflow-hidden">
      <div style={{ borderBottom: `1px solid ${C.ruleSoft}` }} className="flex items-center justify-between px-4 py-3">
        <h3 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-lg flex items-center gap-2">
          <CalendarDays size={17} style={{ color: C.pine }} aria-hidden="true" /> Hoy y esta semana
        </h3>
        {res.semana.length > 0 && <span style={{ background: C.greenBg, color: C.green, ...fuente }} className="text-xs font-semibold rounded-full px-2 py-0.5 tabular-nums">{res.semana.length}</span>}
      </div>

      {!res.hayEventos ? (
        <div className="p-5 flex flex-col gap-3 items-start">
          <p style={{ color: C.inkSoft, ...fuente }} className="text-sm">Todavía no tienes eventos programados.</p>
          <BotonPrimario onClick={onNuevoEvento}><Plus size={15} /> Agregar mi primer evento</BotonPrimario>
        </div>
      ) : res.semana.length === 0 ? (
        <div className="p-5 flex flex-col gap-3 items-start">
          <p style={{ color: C.ink, fontFamily: "'Source Serif 4', serif" }} className="text-base">Semana tranquila</p>
          <p style={{ color: C.inkSoft, ...fuente }} className="text-sm">
            {res.siguiente ? "No tienes nada en los próximos 7 días. Lo siguiente en tu calendario:" : "No tienes actividades por delante. Todo lo que registraste ya pasó."}
          </p>
          {res.siguiente && <div className="w-full rounded-control overflow-hidden" style={{ border: `1px solid ${C.ruleSoft}` }}>
            <Fila e={res.siguiente} onClick={() => irAFecha(res.siguiente.fecha)} />
            <p style={{ color: C.inkSoft, borderTop: `1px solid ${C.ruleSoft}`, ...fuente }} className="text-xs px-4 py-2">{cuandoRelativo(res.siguiente.fecha, hoy)} · {etiquetaDia(res.siguiente.fecha, hoy)}</p>
          </div>}
        </div>
      ) : (
        <div className="flex flex-col">
          {grupos.map(([fecha, lista], i) => {
            const dias = diasEntre(hoy, fecha);
            return (
              <div key={fecha} style={{ borderTop: i === 0 ? "none" : `1px solid ${C.ruleSoft}` }}>
                <div className="flex items-center justify-between px-4 pt-3 pb-1">
                  <h4 style={{ color: dias === 0 ? C.pine : C.inkSoft, ...fuente }} className="text-xs font-semibold uppercase tracking-wider first-letter:uppercase">{etiquetaDia(fecha, hoy)}</h4>
                  {dias >= 2 && <span style={{ background: ESTADOS.sin_datos.bg, color: ESTADOS.sin_datos.fg, ...fuente }} className="text-xs rounded-full px-2 py-0.5">{cuandoRelativo(fecha, hoy)}</span>}
                </div>
                {lista.map((e) => <Fila key={e.id} e={e} onClick={() => irAFecha(e.fecha)} />)}
              </div>
            );
          })}
        </div>
      )}

      {res.hayEventos && (
        <button onClick={onVerCalendario} style={{ color: C.pine, borderTop: `1px solid ${C.ruleSoft}`, ...fuente }} className="text-sm font-medium text-left px-4 py-2.5 max-sm:py-3.5 hover:bg-black/[0.03] mt-auto">
          Ver calendario completo →
        </button>
      )}
    </section>
  );
}
