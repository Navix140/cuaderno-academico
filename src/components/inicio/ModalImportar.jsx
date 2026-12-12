import { fmtFechaLarga, isoLocal } from "../../lib/fechas.js";
import { contar } from "../../lib/respaldo.js";
import { C } from "../../tema.js";
import { Dialogo } from "../Dialogo.jsx";
import { BotonPrimario, BotonSecundario } from "../ui.jsx";

/* ============================================================
   INICIO — confirmar la importación de un respaldo (vista previa)
   ============================================================ */
const fuente = { fontFamily: "Inter, sans-serif" };
const resumen = (m, e) => `${contar(m, "materia", "materias")} y ${contar(e, "evento", "eventos")}`;

export function ModalImportar({ pendiente, actual, onConfirm, onCancel, avisoReemplazo }) {
  const hayActual = actual.materias.length + actual.eventos.length > 0;
  const fecha = pendiente.exportadoEn;
  return (
    <Dialogo titulo="Importar respaldo" onClose={onCancel}>
      <p style={{ color: C.inkSoft, ...fuente }} className="text-sm break-words">Archivo: <strong style={{ color: C.ink }}>{pendiente.nombre}</strong></p>

      <div style={{ background: C.pineMist, border: `1px solid ${C.ruleSoft}`, ...fuente }} className="rounded-control p-3">
        <p style={{ color: C.ink }} className="text-sm">Contiene <strong>{resumen(pendiente.materias.length, pendiente.eventos.length)}</strong>.</p>
        {fecha && <p style={{ color: C.inkSoft }} className="text-xs mt-0.5">Exportado el {fmtFechaLarga(isoLocal(fecha))} de {fecha.getFullYear()}</p>}
      </div>

      {pendiente.ignorados > 0 && (
        <p style={{ color: C.highlightText, ...fuente }} className="text-sm">
          Se omitieron {contar(pendiente.ignorados, "elemento", "elementos")} que no eran válidos.
        </p>
      )}

      <p style={{ color: C.inkSoft, ...fuente }} className="text-sm">
        {avisoReemplazo ?? (hayActual
          ? <>Esto <strong style={{ color: C.ink }}>reemplazará</strong> tus datos actuales ({resumen(actual.materias.length, actual.eventos.length)}). Antes guardo una copia por si quieres volver atrás.</>
          : "Tu cuaderno todavía está vacío, así que no se reemplaza nada.")}
      </p>

      <div className="flex justify-end gap-2 mt-1">
        <BotonSecundario onClick={onCancel}>Cancelar</BotonSecundario>
        <BotonPrimario onClick={onConfirm}>{hayActual ? "Reemplazar mis datos" : "Importar"}</BotonPrimario>
      </div>
    </Dialogo>
  );
}
