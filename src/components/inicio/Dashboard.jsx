import { useState } from "react";
import { Plus, BookOpen, CalendarDays } from "lucide-react";
import { fmtFechaLarga, diasEntre } from "../../lib/fechas.js";
import { useHoy } from "../../lib/useHoy.js";
import { calcularMateria } from "../../lib/calculos.js";
import { C, PRIORIDAD_COLOR } from "../../tema.js";
import { BotonPrimario, EstadoPill } from "../ui.jsx";
import { GuiaUso } from "./GuiaUso.jsx";

/* ============================================================
   INICIO / DASHBOARD
   ============================================================ */
export const ORDEN_ESTADO = { imposible: 0, riesgo: 1, mejorar: 2, sin_datos: 3, bien: 4, aprobada: 5 };

export function Dashboard({ materias, eventos, setTab, irAMateria, irAFecha }) {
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
