import { C, ZONAS } from "../../tema.js";
import { UMBRAL_BIEN, UMBRAL_MEJORAR, marcasDeEscala, posicionEnEscala } from "../../lib/escala.js";
import { limitar } from "../../lib/datos.js";
import { useConfiguracion } from "../../lib/useConfiguracion.js";

/* ============================================================
   NOTAS — medidor: zonas de dificultad + nota necesaria + simulador
   Se dibuja con la escala de la configuración (1–5, 0–10, 0–100…): las zonas son proporciones del
   rango y las marcas se eligen según su tamaño. El mismo control sirve para ver cuánto necesitas
   y para probar «¿y si saco X?».
   ============================================================ */
const MARGEN = 15; // mitad del pulgar: alinea el recorrido del control con las zonas

export function MedidorNota({ necesaria, valor, onChange, etiqueta }) {
  const { escala, fmt } = useConfiguracion();
  const posNecesaria = necesaria === null ? null : posicionEnEscala(necesaria, escala);
  const marcas = marcasDeEscala(escala);
  return (
    <div style={{ fontFamily: "Inter, sans-serif" }}>
      <div className="relative" style={{ height: 78, margin: `0 ${MARGEN}px` }}>
        {posNecesaria !== null && (
          <span
            aria-hidden="true"
            style={{ position: "absolute", top: 0, left: `${limitar(posNecesaria, 8, 92)}%`, transform: "translateX(-50%)", transition: "left 0.4s ease", color: C.ink }}
            className="text-xs font-medium whitespace-nowrap"
          >
            Necesitas {fmt.necesaria(necesaria)}
          </span>
        )}

        {/* zonas: el 60 %, el 20 % siguiente y el 20 % final del rango (igual que los estados) */}
        <div aria-hidden="true" style={{ position: "absolute", left: -MARGEN, right: -MARGEN, top: 34, height: 12, borderRadius: 999, overflow: "hidden", display: "flex" }}>
          <div style={{ flex: UMBRAL_BIEN * 100, background: ZONAS.facil }} />
          <div style={{ flex: (UMBRAL_MEJORAR - UMBRAL_BIEN) * 100, background: ZONAS.media }} />
          <div style={{ flex: (1 - UMBRAL_MEJORAR) * 100, background: ZONAS.exigente }} />
        </div>

        {posNecesaria !== null && (
          <span
            aria-hidden="true"
            style={{ position: "absolute", top: 24, left: `${posNecesaria}%`, width: 3, height: 32, marginLeft: -1.5, borderRadius: 2, background: C.ink, transition: "left 0.4s ease" }}
          />
        )}

        <input
          type="range" min={escala.min} max={escala.max} step={10 ** -escala.decimales}
          value={valor}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label={etiqueta}
          aria-valuetext={fmt.nota(valor)}
          className="medidor"
          style={{ position: "absolute", left: -MARGEN, width: `calc(100% + ${MARGEN * 2}px)`, top: 18, height: 44 }}
        />
      </div>

      <div aria-hidden="true" className="relative text-xs tabular-nums" style={{ margin: `0 ${MARGEN}px`, height: 16, color: C.inkSoft }}>
        {marcas.map((n) => (
          <span key={n} style={{ position: "absolute", left: `${posicionEnEscala(n, escala)}%`, transform: "translateX(-50%)" }}>{fmt.marca(n)}</span>
        ))}
      </div>
    </div>
  );
}
