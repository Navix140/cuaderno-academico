import { useState } from "react";
import { NOTA_MAX, limitar, comoNumero } from "../../lib/datos.js";
import { inputStyle } from "../ui.jsx";

// Nota mínima: permite vaciar el campo mientras se escribe sin guardar un 0 por accidente.
export function CampoNotaMinima({ valor, onCommit }) {
  const [texto, setTexto] = useState(String(valor));
  const alCambiar = (e) => {
    const bruto = e.target.value;
    setTexto(bruto);
    const n = comoNumero(bruto);
    if (!Number.isFinite(n)) return; // vacío o incompleto: no se guarda nada todavía
    const v = limitar(n, 0, NOTA_MAX);
    if (v !== n) setTexto(String(v));
    onCommit(v);
  };
  const alSalir = () => setTexto(String(valor)); // restaura el último valor válido
  return (
    <input
      style={inputStyle}
      type="number" min={0} max={5} step={0.1}
      className="w-24 rounded-control px-2 py-1.5 text-sm tabular-nums tactil:min-h-[44px]"
      value={texto}
      onChange={alCambiar}
      onBlur={alSalir}
    />
  );
}
