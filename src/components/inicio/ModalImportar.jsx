import { fmtFechaLarga, isoLocal } from "../../lib/fechas.js";
import { contar } from "../../lib/respaldo.js";
import { C } from "../../tema.js";
import { Dialogo } from "../Dialogo.jsx";
import { FORMATO_PREDETERMINADO, crearFormateador } from "../../lib/escala.js";
import { BotonPrimario, BotonSecundario } from "../ui.jsx";

/* ============================================================
   INICIO — confirmar la importación de un respaldo (vista previa)
   ============================================================ */
const fuente = { fontFamily: "Inter, sans-serif" };
const rangoDe = (escala) => crearFormateador({ escala, formato: FORMATO_PREDETERMINADO }).rango;
// Qué dice el respaldo de su escala y qué pasará con la tuya (null si no hay nada que decir).
function avisoDeEscala(pendiente, escalaActual) {
  if (!escalaActual) return null;
  const mia = `${rangoDe(escalaActual)}, se aprueba con ${escalaActual.aprobacion}`;
  if (pendiente.escalaInvalida) return { tono: "atencion", texto: `La escala guardada en el respaldo no es válida, así que se mantiene la tuya (${mia}). Revisa que las notas tengan sentido en ella.` };
  if (!pendiente.configuracion) return { tono: "atencion", texto: `Este respaldo no indica con qué escala se hicieron sus notas: se leerán con la tuya (${mia}).` };
  const e = pendiente.configuracion.escala;
  const igual = e.min === escalaActual.min && e.max === escalaActual.max && e.aprobacion === escalaActual.aprobacion;
  return igual
    ? null
    : { tono: "atencion", texto: `Este respaldo usa otra escala (${rangoDe(e)}, se aprueba con ${e.aprobacion}) y la tuya es ${mia}. Al importar, tu cuaderno pasará a la escala del respaldo.` };
}
const resumen = (m, e) => `${contar(m, "materia", "materias")} y ${contar(e, "evento", "eventos")}`;

export function ModalImportar({ pendiente, actual, escalaActual, onConfirm, onCancel, avisoReemplazo }) {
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

      {(() => {
        const a = avisoDeEscala(pendiente, escalaActual);
        return a && <p role="note" style={{ color: C.ink, ...fuente }} className="text-sm font-medium">{a.texto}</p>;
      })()}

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
