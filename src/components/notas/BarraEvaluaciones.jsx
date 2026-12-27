import { C, SUPERFICIE } from "../../tema.js";
import { formatearPorcentaje } from "../../lib/calculos.js";
import { notaMinimaDe, posicionEnEscala } from "../../lib/escala.js";
import { useConfiguracion } from "../../lib/useConfiguracion.js";
import { llevarACampo } from "../../lib/enfoque.js";
import { segmentosEvaluaciones } from "../../lib/materiaVista.js";

/* ============================================================
   NOTAS — tus evaluaciones de un vistazo
   Una columna por evaluación (ancho = su porcentaje, altura = su nota).
   Al tocar una, se salta a su campo de nota para editarla.
   ============================================================ */
const fuente = { fontFamily: "Inter, sans-serif" };
const ALTO = 76;
const ANCHO_MIN = 48;

export function irAEvaluacion(id) {
  llevarACampo(document.getElementById(`eval-${id}-nota`));
}

export function BarraEvaluaciones({ materia }) {
  const { escala, fmt } = useConfiguracion();
  const { segmentos, sinRepartir, sinRepartirPorcentaje } = segmentosEvaluaciones(materia, escala);
  if (segmentos.length === 0) return null;
  const columnas = segmentos.length + (sinRepartir > 0 ? 1 : 0);
  const minima = notaMinimaDe(materia, escala);
  const lineaMinima = posicionEnEscala(minima, escala);

  return (
    <section aria-label="Tus evaluaciones de un vistazo" style={SUPERFICIE} className="rounded-card p-4">
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-3 mb-3">
        <h3 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-lg">Tus evaluaciones</h3>
        <span style={{ ...fuente, color: C.inkSoft }} className="text-xs">Toca una para ponerle nota</span>
      </div>

      <div className="overflow-x-auto -mx-1 px-1 pb-1">
        <div style={{ minWidth: columnas * (ANCHO_MIN + 6) }}>
          <div className="relative flex gap-1.5" style={{ height: ALTO }}>
            {segmentos.map((s) => {
              const lleno = s.nota !== null;
              const bajoMinima = lleno && s.nota < minima;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => irAEvaluacion(s.id)}
                  aria-label={`${s.nombre || "Evaluación"}: ${formatearPorcentaje(s.porcentaje)}% del total, ${lleno ? `nota ${fmt.notaSola(s.nota)}${s.fuera ? ", fuera de la escala" : ""}` : "sin nota todavía"}`}
                  style={{
                    flex: `${s.ancho} 1 0%`, minWidth: ANCHO_MIN, position: "relative", overflow: "hidden",
                    borderRadius: 12, background: lleno ? C.pineMist : "transparent",
                    border: lleno ? `1px solid ${C.ruleSoft}` : `2px dashed ${C.rule}`,
                  }}
                  className="active:scale-[0.97] transition-transform"
                >
                  {lleno && (
                    <span
                      aria-hidden="true"
                      style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: `${Math.max(4, posicionEnEscala(s.nota, escala))}%`, background: s.fuera ? C.red : bajoMinima ? C.highlight : C.pine, transition: "height 0.6s ease", borderRadius: "0 0 10px 10px" }}
                    />
                  )}
                </button>
              );
            })}
            {sinRepartir > 0 && (
              <div
                aria-hidden="true"
                style={{ flex: `${sinRepartir} 1 0%`, minWidth: ANCHO_MIN, borderRadius: 12, background: `repeating-linear-gradient(135deg, ${C.paperDark}, ${C.paperDark} 6px, ${C.paper} 6px, ${C.paper} 12px)` }}
              />
            )}
            {/* línea de la nota mínima: una columna que la alcanza, ya cumple */}
            <span
              aria-hidden="true"
              style={{ position: "absolute", left: 0, right: 0, bottom: `${lineaMinima}%`, borderTop: `2px dashed ${C.ink}`, opacity: 0.55, pointerEvents: "none" }}
            />
          </div>

          <div className="flex gap-1.5 mt-2" style={fuente}>
            {segmentos.map((s) => (
              <div key={s.id} style={{ flex: `${s.ancho} 1 0%`, minWidth: ANCHO_MIN }} className="min-w-0 text-center">
                <p style={{ color: C.ink }} className="text-xs font-medium truncate" title={s.nombre}>{s.nombre || "Sin nombre"}</p>
                <p style={{ color: C.inkSoft }} className="text-xs tabular-nums">
                  {formatearPorcentaje(s.porcentaje)}% · {s.nota !== null ? fmt.notaSola(s.nota) : "—"}{s.fuera ? " ⚠" : ""}
                </p>
              </div>
            ))}
            {sinRepartir > 0 && (
              <div style={{ flex: `${sinRepartir} 1 0%`, minWidth: ANCHO_MIN, color: C.inkSoft }} className="min-w-0 text-center text-xs">
                <p>Sin repartir</p>
                <p className="tabular-nums">{formatearPorcentaje(sinRepartirPorcentaje)}%</p>
              </div>
            )}
          </div>
        </div>
      </div>
      <p style={{ ...fuente, color: C.inkSoft }} className="text-xs mt-2">
        La línea punteada marca tu nota mínima ({fmt.nota(minima)}): las columnas que la alcanzan van sobradas; en ámbar, las que quedaron por debajo{segmentos.some((s) => s.fuera) ? "; en rojo, las notas que no caben en la escala" : ""}.
      </p>
    </section>
  );
}
