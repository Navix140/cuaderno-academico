import { escalasIguales } from "../../lib/cambioEscala.js";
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
const describirFormato = (f) => `${f.separador === "," ? "coma decimal" : "punto decimal"}, ${f.mostrarEscala ? "con escala visible" : "sin escala visible"}`;
const formatoIgual = (a, b) => a.separador === b.separador && a.mostrarEscala === b.mostrarEscala;

// Qué dice el respaldo de su configuración (escala y formato) y qué pasará con la tuya (null si coincide).
function avisoDeEscala(pendiente, escalaActual, formatoActual) {
  if (!escalaActual) return null;
  const mia = `${rangoDe(escalaActual)}, se aprueba con ${escalaActual.aprobacion}`;
  if (pendiente.escalaInvalida) return { tono: "atencion", texto: `La escala guardada en el respaldo no es válida, así que se mantiene la tuya (${mia}). Revisa que las notas tengan sentido en ella.` };
  if (!pendiente.configuracion) return { tono: "atencion", texto: `Este respaldo no indica con qué escala se hicieron sus notas: se leerán con la tuya (${mia}).` };
  const e = pendiente.configuracion.escala;
  const f = pendiente.configuracion.formato;
  const mismaEscala = escalasIguales(e, escalaActual);
  const mismoFormato = !formatoActual || !f || formatoIgual(f, formatoActual);
  if (mismaEscala && mismoFormato) return null;

  const partes = [];
  if (!mismaEscala) {
    const soloDecimales = e.min === escalaActual.min && e.max === escalaActual.max && e.aprobacion === escalaActual.aprobacion && e.decimales !== escalaActual.decimales;
    if (soloDecimales) {
      partes.push(`Este respaldo usa la misma escala (${rangoDe(e)}, se aprueba con ${e.aprobacion}) pero con distinta cantidad de decimales (${contar(e.decimales, "decimal", "decimales")} en el respaldo; ${contar(escalaActual.decimales, "decimal", "decimales")} en tu cuaderno). Al importar, tu cuaderno pasará a esa configuración.`);
    } else {
      partes.push(`Este respaldo usa otra escala (${rangoDe(e)}, se aprueba con ${e.aprobacion}) y la tuya es ${mia}. Al importar, tu cuaderno pasará a la escala del respaldo.`);
    }
  }
  if (!mismoFormato) {
    partes.push(mismaEscala
      ? `Este respaldo usa otro formato de presentación (${describirFormato(f)}) y el tuyo es ${describirFormato(formatoActual)}. Al importar, tu cuaderno pasará al formato del respaldo.`
      : `También cambia el formato de presentación (${describirFormato(f)} en el respaldo; ${describirFormato(formatoActual)} en tu cuaderno).`);
  }
  return { tono: "atencion", texto: partes.join(" ") };
}
const resumen = (m, e) => `${contar(m, "materia", "materias")} y ${contar(e, "evento", "eventos")}`;

export function ModalImportar({ pendiente, actual, escalaActual, configuracionActual, onConfirm, onCancel, avisoReemplazo }) {
  const hayActual = actual.materias.length + actual.eventos.length > 0;
  const fecha = pendiente.exportadoEn;
  const escalaEfectiva = configuracionActual?.escala ?? escalaActual;
  const formatoEfectivo = configuracionActual?.formato ?? null;
  return (
    <Dialogo titulo="Importar respaldo" onClose={onCancel}>
      <p style={{ color: C.inkSoft, ...fuente }} className="text-sm break-words">Archivo: <strong style={{ color: C.ink }}>{pendiente.nombre}</strong></p>

      <div style={{ background: C.pineMist, border: `1px solid ${C.ruleSoft}`, ...fuente }} className="rounded-control p-3">
        <p style={{ color: C.ink }} className="text-sm">Contiene <strong>{resumen(pendiente.materias.length, pendiente.eventos.length)}</strong>.</p>
        {fecha && <p style={{ color: C.inkSoft }} className="text-xs mt-0.5">Exportado el {fmtFechaLarga(isoLocal(fecha))} de {fecha.getFullYear()}</p>}
      </div>

      {pendiente.ignorados > 0 && (
        <p style={{ color: C.highlightText, ...fuente }} className="text-sm">
          {pendiente.ignorados === 1
            ? "Se omitió 1 elemento que no era válido."
            : `Se omitieron ${pendiente.ignorados} elementos que no eran válidos.`}
        </p>
      )}

      {pendiente.corregidos > 0 && (
        <p style={{ color: C.highlightText, ...fuente }} className="text-sm">
          {pendiente.corregidos === 1
            ? "Se ajustó 1 valor que no era válido."
            : `Se ajustaron ${pendiente.corregidos} valores que no eran válidos.`}
        </p>
      )}

      {(() => {
        const a = avisoDeEscala(pendiente, escalaEfectiva, formatoEfectivo);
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
