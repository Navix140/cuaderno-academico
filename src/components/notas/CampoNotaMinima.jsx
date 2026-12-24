import { useState } from "react";
import { comoNumero } from "../../lib/datos.js";
import { aprobacionValida } from "../../lib/escala.js";
import { useConfiguracion } from "../../lib/useConfiguracion.js";
import { C } from "../../tema.js";
import { inputStyle } from "../ui.jsx";

// Nota mínima de la materia. Sin valor propio (null) usa la general del cuaderno; si la escribes, queda
// como valor propio de esta materia hasta que pulses «Usar la general».
// Permite vaciar el campo mientras se escribe sin guardar un 0 por accidente, y nunca recorta lo escrito.
export function CampoNotaMinima({ id, valor, onCommit }) {
  const { escala, fmt } = useConfiguracion();
  const propia = typeof valor === "number";
  const efectiva = propia ? valor : escala.aprobacion;
  const fuera = !aprobacionValida(efectiva, escala);
  const [texto, setTexto] = useState(String(efectiva));
  const alCambiar = (e) => {
    const bruto = e.target.value;
    setTexto(bruto);
    const n = comoNumero(bruto);
    if (!Number.isFinite(n)) return; // vacío o incompleto: no se guarda nada todavía
    onCommit(n);
  };
  const alSalir = () => setTexto(String(efectiva)); // restaura el último valor válido
  const usarGeneral = () => { onCommit(null); setTexto(String(escala.aprobacion)); };
  const ayuda = { fontFamily: "Inter, sans-serif" };
  return (
    <div className="flex flex-col gap-1">
      <input
        style={fuera ? { ...inputStyle, border: `1px solid ${C.red}` } : inputStyle}
        id={id}
        type="number" min={escala.min} max={escala.max} step={10 ** -escala.decimales}
        className="w-24 rounded-control px-2 py-1.5 text-sm tabular-nums tactil:min-h-[44px]"
        value={texto}
        aria-invalid={fuera || undefined}
        onChange={alCambiar}
        onBlur={alSalir}
      />
      {fuera && (
        <span role="status" style={{ ...ayuda, color: C.red }} className="text-xs max-w-[11rem]">
          {efectiva <= escala.min ? `Debe ser mayor que ${fmt.minimo}.` : `Fuera de la escala ${fmt.rango}.`} No la cambié.
        </span>
      )}
      {propia ? (
        <button type="button" onClick={usarGeneral} style={{ ...ayuda, color: C.pine }} className="text-xs underline text-left w-fit tactil:min-h-[44px]">
          Usar la general ({fmt.notaSola(escala.aprobacion)})
        </button>
      ) : (
        <span style={{ ...ayuda, color: C.inkSoft }} className="text-xs">Es la general del cuaderno</span>
      )}
    </div>
  );
}
