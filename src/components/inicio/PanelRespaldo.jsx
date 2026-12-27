import { useRef, useState } from "react";
import { Archive, Download, RotateCcw, Upload } from "lucide-react";
import { descargarTexto, leerArchivoTexto } from "../../lib/descarga.js";
import { fmtFechaLarga, isoLocal } from "../../lib/fechas.js";
import {
  LIMITE_BYTES, borrarAnterior, contar, crearRespaldo, estadoRespaldo, guardarAnterior, guardarUltimoRespaldo,
  leerAnterior, leerRespaldo, leerUltimoRespaldo, nombreArchivo,
} from "../../lib/respaldo.js";
import { useConfirmar } from "../../lib/useConfirmar.js";
import { useConfiguracion } from "../../lib/useConfiguracion.js";
import { useHoy } from "../../lib/useHoy.js";
import { C, SUPERFICIE } from "../../tema.js";
import { BotonPrimario, BotonSecundario } from "../ui.jsx";
import { ModalImportar } from "./ModalImportar.jsx";

/* ============================================================
   INICIO — respaldo de tus datos (descargar / importar)
   Los datos viven solo en este navegador: el respaldo es la forma de no perderlos
   y de llevarlos a otro dispositivo.
   ============================================================ */
const fuente = { fontFamily: "Inter, sans-serif" };
const COLOR_NIVEL = { vacio: C.inkSoft, pendiente: C.highlightText, reciente: C.green, antiguo: C.highlightText };
const PUNTO_NIVEL = { vacio: C.slate, pendiente: C.highlight, reciente: C.pine, antiguo: C.highlight };
// Fecha local de la copia, para que se vea a qué momento corresponde.
const fechaCopia = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : fmtFechaLarga(isoLocal(d));
};
const resumen = (m, e) => `${contar(m, "materia", "materias")} y ${contar(e, "evento", "eventos")}`;

export function PanelRespaldo({ materias, eventos, onReemplazar }) {
  const { configuracion } = useConfiguracion(); // la escala viaja con el respaldo y con la copia «anterior»
  const hoy = useHoy();
  const selector = useRef(null);
  const [ultimo, setUltimo] = useState(() => leerUltimoRespaldo());
  const [anterior, setAnterior] = useState(() => leerAnterior());
  const [pendiente, setPendiente] = useState(null); // respaldo leído, esperando confirmación
  const [mensaje, setMensaje] = useState(null); // { tipo: "ok" | "error", texto }
  const [armado, setArmado] = useConfirmar(); // doble clic para volver a lo anterior

  const hayDatos = materias.length + eventos.length > 0;
  const estado = estadoRespaldo(ultimo, hayDatos, hoy);
  const urgente = estado.nivel === "pendiente" || estado.nivel === "antiguo";

  const exportar = () => {
    const ahora = new Date();
    descargarTexto(nombreArchivo(ahora), JSON.stringify(crearRespaldo({ materias, eventos, configuracion }, ahora), null, 2));
    const fecha = isoLocal(ahora);
    guardarUltimoRespaldo(fecha);
    setUltimo(fecha);
    setMensaje({ tipo: "ok", texto: `Respaldo descargado con ${resumen(materias.length, eventos.length)}. Guárdalo en un lugar seguro.` });
  };

  const alElegirArchivo = async (e) => {
    const archivo = e.target.files?.[0];
    e.target.value = ""; // permite elegir el mismo archivo otra vez
    if (!archivo) return;
    setMensaje(null);
    if (archivo.size > LIMITE_BYTES) {
      setMensaje({ tipo: "error", texto: "El archivo es demasiado grande para ser un respaldo del cuaderno." });
      return;
    }
    try {
      const r = leerRespaldo(await leerArchivoTexto(archivo));
      if (r.ok) setPendiente({ ...r, nombre: archivo.name });
      else setMensaje({ tipo: "error", texto: r.error });
    } catch {
      setMensaje({ tipo: "error", texto: "No se pudo leer el archivo. Prueba con otro." });
    }
  };

  const confirmarImportacion = () => {
    // Solo hay algo que proteger si ya tienes datos. Sin datos no se crea copia y NO se toca la que exista
    // (guardar una copia vacía encima destruiría una copia útil).
    if (hayDatos && !guardarAnterior({ materias, eventos, configuracion })) {
      // No se pudo crear la copia nueva: no se importa nada, tus datos siguen intactos y la copia
      // anterior (si había) NO se borra: es una posibilidad de recuperación que no debemos perder.
      const conservada = leerAnterior() !== null;
      setPendiente(null);
      setMensaje({
        tipo: "error",
        texto: `No fue posible crear una copia nueva de tus datos actuales (el almacenamiento está lleno o no está disponible), así que no importé nada y tus datos siguen intactos.${conservada ? " La copia anterior que ya tenías se conserva." : ""} Descarga un respaldo, libera espacio e inténtalo de nuevo.`,
      });
      return;
    }
    setAnterior(leerAnterior());
    onReemplazar({ materias: pendiente.materias, eventos: pendiente.eventos, configuracion: pendiente.configuracion ?? undefined });
    setMensaje({ tipo: "ok", texto: `Listo: se importaron ${resumen(pendiente.materias.length, pendiente.eventos.length)}.` });
    setPendiente(null);
  };

  const volverALoAnterior = () => {
    if (!armado) return setArmado(true);
    onReemplazar({ materias: anterior.materias, eventos: anterior.eventos, configuracion: anterior.configuracion ?? undefined });
    borrarAnterior();
    setMensaje({ tipo: "ok", texto: `Se restauraron los datos de antes de importar (${resumen(anterior.materias.length, anterior.eventos.length)}).` });
    setAnterior(null);
    setArmado(false);
  };

  return (
    <section aria-label="Respaldo de tus datos" style={SUPERFICIE} className="rounded-card p-5 flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <span style={{ background: C.pineMist, color: C.pine }} className="shrink-0 inline-flex items-center justify-center w-10 h-10 rounded-full">
          <Archive size={20} aria-hidden="true" />
        </span>
        <div>
          <h3 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-lg leading-snug">Respaldo de tus datos</h3>
          <p style={{ color: C.inkSoft, ...fuente }} className="text-sm mt-0.5">
            Tus datos viven solo en este dispositivo. Descarga una copia para no perderlos o para llevarlos a otro dispositivo.
            {!hayDatos && " ¿Ya tienes un respaldo? Impórtalo aquí."}
          </p>
        </div>
      </div>

      <p style={{ color: COLOR_NIVEL[estado.nivel], ...fuente }} className="text-sm flex items-center gap-2">
        <span style={{ background: PUNTO_NIVEL[estado.nivel] }} className="w-2 h-2 rounded-full shrink-0" aria-hidden="true" />
        {estado.texto}
      </p>

      <div className="flex flex-col sm:flex-row gap-2">
        {urgente
          ? <BotonPrimario onClick={exportar} disabled={!hayDatos}><Download size={16} /> Descargar respaldo</BotonPrimario>
          : <BotonSecundario onClick={exportar} disabled={!hayDatos}><Download size={16} /> Descargar respaldo</BotonSecundario>}
        <BotonSecundario onClick={() => selector.current?.click()}><Upload size={16} /> Importar desde archivo</BotonSecundario>
        <input ref={selector} type="file" accept="application/json,.json" onChange={alElegirArchivo} aria-label="Archivo de respaldo" className="hidden" />
      </div>

      {anterior && (
        <div style={{ borderTop: `1px solid ${C.ruleSoft}`, ...fuente }} className="pt-3 flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
          <p style={{ color: C.inkSoft }} className="text-xs">
            Antes de importar tenías {resumen(anterior.materias.length, anterior.eventos.length)}{fechaCopia(anterior.guardadoEn) ? ` (copia del ${fechaCopia(anterior.guardadoEn)})` : ""}. Aún puedes volver a ellos.
          </p>
          <button
            onClick={volverALoAnterior}
            style={{ color: armado ? C.red : C.pine, background: armado ? C.redBg : "transparent" }}
            className="inline-flex items-center justify-center gap-1.5 text-sm font-medium rounded-control px-3 py-2 hover:opacity-80 transition-colors tactil:min-h-[44px] shrink-0"
          >
            <RotateCcw size={15} aria-hidden="true" /> {armado ? "Toca de nuevo para restaurar" : "Volver a esos datos"}
          </button>
        </div>
      )}

      <p
        role={mensaje?.tipo === "error" ? "alert" : "status"}
        style={{ color: mensaje?.tipo === "error" ? C.red : C.green, ...fuente }}
        className={`text-sm ${mensaje ? "" : "hidden"}`}
      >
        {mensaje?.texto}
      </p>

      {pendiente && (
        <ModalImportar pendiente={pendiente} actual={{ materias, eventos }} escalaActual={configuracion.escala} configuracionActual={configuracion} onConfirm={confirmarImportacion} onCancel={() => setPendiente(null)} />
      )}
    </section>
  );
}
