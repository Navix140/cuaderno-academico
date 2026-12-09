import { useState, useMemo, useRef } from "react";
import { Plus } from "lucide-react";
import { isoLocal, parseIsoLocal, fmtFechaLarga, etiquetaDia } from "../../lib/fechas.js";
import { useHoy } from "../../lib/useHoy.js";
import { uid } from "../../lib/datos.js";
import { C, SUPERFICIE } from "../../tema.js";
import { BotonPrimario, Fab } from "../ui.jsx";
import { EventoModal } from "./EventoModal.jsx";
import { EstadoVacio } from "../Ilustracion.jsx";
import { EventoItem } from "./EventoItem.jsx";
import { CuadriculaMes } from "./CuadriculaMes.jsx";

const plantillaEvento = (fecha) => ({ titulo: "", fecha, hora: "", tipo: "Examen", prioridad: "Media", descripcion: "", completado: false });

export function CalendarioModule({ eventos, setEventos, diaInicial, accionInicial }) {
  const hoy = useHoy();
  const [cursor, setCursor] = useState(diaInicial ? parseIsoLocal(diaInicial) : new Date());
  const [diaSeleccionado, setDiaSeleccionado] = useState(diaInicial || hoy);
  const [vista, setVista] = useState("mes"); // "mes" | "agenda"
  const [verAnteriores, setVerAnteriores] = useState(false);
  const [modal, setModal] = useState(() => (accionInicial === "nuevo-evento" ? plantillaEvento(diaInicial || hoy) : null)); // {id?, ...} | null
  const [confirmarId, setConfirmarId] = useState(null);
  const panelRef = useRef(null);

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

  const porHoraYTitulo = (a, b) => (a.hora || "").localeCompare(b.hora || "") || a.titulo.localeCompare(b.titulo);
  const eventosPorDia = (iso) => eventos.filter((e) => e.fecha === iso).sort(porHoraYTitulo);

  // Agenda: lista cronológica agrupada por día.
  const grupos = useMemo(() => {
    const visibles = eventos
      .filter((e) => verAnteriores || e.fecha >= hoy)
      .sort((a, b) => a.fecha.localeCompare(b.fecha) || porHoraYTitulo(a, b));
    const mapa = new Map();
    for (const e of visibles) {
      if (!mapa.has(e.fecha)) mapa.set(e.fecha, []);
      mapa.get(e.fecha).push(e);
    }
    return [...mapa.entries()];
  }, [eventos, hoy, verAnteriores]);

  const nuevoEvento = (fecha) => setModal(plantillaEvento(fecha));
  const guardarEvento = (form) => {
    if (form.id) setEventos(eventos.map((e) => (e.id === form.id ? form : e)));
    else setEventos([...eventos, { ...form, id: uid() }]);
    setModal(null);
    // Si el evento cae en otro día o mes, el calendario se mueve allí para que se vea.
    setDiaSeleccionado(form.fecha);
    setCursor(parseIsoLocal(form.fecha));
  };
  const alternarCompletado = (id) => setEventos(eventos.map((e) => (e.id === id ? { ...e, completado: !e.completado } : e)));
  const eliminarEvento = (id) => { setEventos(eventos.filter((e) => e.id !== id)); setConfirmarId(null); };

  // En pantallas angostas el detalle queda debajo del mes: si no se ve, lo acercamos.
  const seleccionarDia = (iso) => {
    setDiaSeleccionado(iso);
    if (!window.matchMedia?.("(max-width: 1023px)")?.matches) return;
    const el = panelRef.current;
    if (!el) return;
    const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)")?.matches;
    if (el.getBoundingClientRect().top > window.innerHeight - 200) {
      el.scrollIntoView?.({ block: "nearest", behavior: sinMovimiento ? "auto" : "smooth" });
    }
  };

  const eventosDelDia = eventosPorDia(diaSeleccionado);
  const tituloDia = etiquetaDia(diaSeleccionado, hoy);
  const etiquetaCorta = tituloDia === "Hoy" || tituloDia === "Mañana";
  const itemProps = (e) => ({
    e,
    confirmando: confirmarId === e.id,
    onToggleConfirmar: () => setConfirmarId(confirmarId === e.id ? null : e.id),
    onToggleCompletado: () => alternarCompletado(e.id),
    onEdit: () => setModal(e),
    onDelete: () => eliminarEvento(e.id),
  });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-2xl">Calendario</h2>
        <div className="flex items-center gap-3">
          <div role="group" aria-label="Vista del calendario" style={{ border: `1px solid ${C.rule}`, background: C.white }} className="inline-flex rounded-control p-0.5">
            {[["mes", "Mes"], ["agenda", "Agenda"]].map(([id, label]) => (
              <button
                key={id}
                aria-pressed={vista === id}
                onClick={() => setVista(id)}
                style={{ background: vista === id ? C.pine : "transparent", color: vista === id ? C.white : C.inkSoft, fontFamily: "Inter, sans-serif" }}
                className="rounded-control px-3.5 py-1.5 text-sm font-medium transition-colors tactil:min-h-[44px]"
              >
                {label}
              </button>
            ))}
          </div>
          <BotonPrimario className="max-sm:hidden" onClick={() => nuevoEvento(diaSeleccionado)}>
            <Plus size={16} /> Nuevo evento
          </BotonPrimario>
        </div>
      </div>

      {vista === "mes" ? (
        <div className="flex flex-col lg:flex-row gap-5">
          <CuadriculaMes
            year={year}
            month={month}
            celdas={celdas}
            eventosPorDia={eventosPorDia}
            diaSeleccionado={diaSeleccionado}
            hoy={hoy}
            onSeleccionar={seleccionarDia}
            onNuevoEnDia={(iso) => { setDiaSeleccionado(iso); nuevoEvento(iso); }}
            onCambiarMes={(delta) => setCursor(new Date(year, month + delta, 1))}
          />

          {/* Panel del día */}
          <div ref={panelRef} style={SUPERFICIE} className="rounded-card p-4 w-full lg:w-72 shrink-0">
            <h3 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-lg first-letter:uppercase">{tituloDia}</h3>
            <p style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className={`text-xs mb-3 ${etiquetaCorta ? "" : "hidden"}`}>{fmtFechaLarga(diaSeleccionado)}</p>
            {!etiquetaCorta && <div className="mb-3" />}
            {eventosDelDia.length === 0 ? (
              <p style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-sm">No tienes actividades programadas.</p>
            ) : (
              <div className="flex flex-col gap-2">
                {eventosDelDia.map((e) => <EventoItem key={e.id} {...itemProps(e)} />)}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div style={SUPERFICIE} className="rounded-card p-4 flex flex-col gap-4">
          <label style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="inline-flex items-center gap-2 text-sm w-fit tactil:min-h-[44px]">
            <input type="checkbox" checked={verAnteriores} onChange={(e) => setVerAnteriores(e.target.checked)} style={{ accentColor: C.pine }} className="w-4 h-4" />
            Mostrar también los anteriores
          </label>
          {grupos.length === 0 ? (
            <EstadoVacio ilustracion={eventos.length === 0 ? "calendario" : "descanso"} titulo={eventos.length === 0 ? "Tu agenda está libre" : "Nada por delante"}>
              {eventos.length === 0 ? "Todavía no tienes eventos programados." : "No tienes actividades próximas."}
            </EstadoVacio>
          ) : (
            grupos.map(([fecha, lista]) => (
              <section key={fecha} aria-label={etiquetaDia(fecha, hoy)}>
                <h3 style={{ fontFamily: "'Source Serif 4', serif", color: fecha === hoy ? C.pine : C.ink }} className="text-base mb-2 first-letter:uppercase">
                  {etiquetaDia(fecha, hoy)}
                </h3>
                <div className="flex flex-col gap-2">
                  {lista.map((e) => <EventoItem key={e.id} {...itemProps(e)} />)}
                </div>
              </section>
            ))
          )}
        </div>
      )}

      {modal && (
        <EventoModal inicial={modal} onSave={guardarEvento} onClose={() => setModal(null)} />
      )}

      <Fab label="Nuevo evento" onClick={() => nuevoEvento(diaSeleccionado)} />
    </div>
  );
}
