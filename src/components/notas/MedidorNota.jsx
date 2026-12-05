import { C, ZONAS } from "../../tema.js";
import { posicionEnEscala } from "../../lib/materiaVista.js";
import { limitar } from "../../lib/datos.js";

/* ============================================================
   NOTAS — medidor 0–5: zonas de dificultad + nota necesaria + simulador
   El mismo control sirve para ver cuánto necesitas y para probar «¿y si saco X?».
   ============================================================ */
const MARGEN = 15; // mitad del pulgar: alinea el recorrido del control con las zonas

export function MedidorNota({ necesaria, valor, onChange, etiqueta }) {
  const posNecesaria = necesaria === null ? null : posicionEnEscala(necesaria);
  return (
    <div style={{ fontFamily: "Inter, sans-serif" }}>
      <div className="relative" style={{ height: 78, margin: `0 ${MARGEN}px` }}>
        {posNecesaria !== null && (
          <span
            aria-hidden="true"
            style={{ position: "absolute", top: 0, left: `${limitar(posNecesaria, 8, 92)}%`, transform: "translateX(-50%)", transition: "left 0.4s ease", color: C.ink }}
            className="text-xs font-medium whitespace-nowrap"
          >
            Necesitas {necesaria.toFixed(2)}
          </span>
        )}

        {/* zonas: hasta 3.0, hasta 4.0 y hasta 5.0 (igual que los estados) */}
        <div aria-hidden="true" style={{ position: "absolute", left: -MARGEN, right: -MARGEN, top: 34, height: 12, borderRadius: 999, overflow: "hidden", display: "flex" }}>
          <div style={{ flex: 3, background: ZONAS.facil }} />
          <div style={{ flex: 1, background: ZONAS.media }} />
          <div style={{ flex: 1, background: ZONAS.exigente }} />
        </div>

        {posNecesaria !== null && (
          <span
            aria-hidden="true"
            style={{ position: "absolute", top: 24, left: `${posNecesaria}%`, width: 3, height: 32, marginLeft: -1.5, borderRadius: 2, background: C.ink, transition: "left 0.4s ease" }}
          />
        )}

        <input
          type="range" min={0} max={5} step={0.1}
          value={valor}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label={etiqueta}
          aria-valuetext={`${valor.toFixed(1)}`}
          className="medidor"
          style={{ position: "absolute", left: -MARGEN, width: `calc(100% + ${MARGEN * 2}px)`, top: 18, height: 44 }}
        />
      </div>

      <div aria-hidden="true" className="flex justify-between text-xs tabular-nums" style={{ margin: `0 ${MARGEN}px`, color: C.inkSoft, padding: "0 0" }}>
        {[0, 1, 2, 3, 4, 5].map((n) => <span key={n} style={{ width: 0, display: "flex", justifyContent: "center" }}>{n}</span>)}
      </div>
    </div>
  );
}
