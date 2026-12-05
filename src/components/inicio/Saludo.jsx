import { Plus } from "lucide-react";
import { fechaConDia } from "../../lib/fechas.js";
import { saludoPorHora } from "../../lib/inicioVista.js";
import { C } from "../../tema.js";
import { BotonPrimario, BotonSecundario } from "../ui.jsx";

/* ============================================================
   INICIO — saludo, resumen del día y acciones rápidas
   ============================================================ */
export function Saludo({ hoy, frase, onNuevaMateria, onNuevoEvento }) {
  const saludo = saludoPorHora(new Date().getHours());
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-xs font-medium uppercase tracking-wider first-letter:uppercase">{fechaConDia(hoy)}</p>
        <h2 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-3xl mt-1 tracking-tight">{saludo}</h2>
        <p style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-sm mt-1">{frase}</p>
      </div>
      <div className="flex gap-2">
        <BotonSecundario className="flex-1 sm:flex-none" onClick={onNuevaMateria}><Plus size={16} /> Nueva materia</BotonSecundario>
        <BotonPrimario className="flex-1 sm:flex-none" onClick={onNuevoEvento}><Plus size={16} /> Nuevo evento</BotonPrimario>
      </div>
    </div>
  );
}
