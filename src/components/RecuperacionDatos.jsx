import { useRef, useState } from "react";
import { Download, RotateCcw, ShieldAlert, Trash2, Upload } from "lucide-react";
import { SCHEMA_ACTUAL, contenidoOriginal } from "../lib/almacenamiento.js";
import { ESCALA_PREDETERMINADA } from "../lib/escala.js";
import { descargarTexto, leerArchivoTexto } from "../lib/descarga.js";
import { isoLocal } from "../lib/fechas.js";
import { LIMITE_BYTES, leerRespaldo } from "../lib/respaldo.js";
import { useConfirmar } from "../lib/useConfirmar.js";
import { C, SUPERFICIE } from "../tema.js";
import { ModalImportar } from "./inicio/ModalImportar.jsx";
import { BotonPrimario, BotonSecundario } from "./ui.jsx";

/* ============================================================
   RECUPERACIÓN — se muestra cuando lo guardado no se puede leer con seguridad.
   Mientras esta pantalla esté activa la app NO guarda nada: lo original queda intacto.
   ============================================================ */
const fuente = { fontFamily: "Inter, sans-serif" };
const VACIO = { materias: [], eventos: [] };

function explicar(proteccion) {
  switch (proteccion.razon) {
    case "incompatible":
      return `Tus datos fueron guardados con una versión más nueva de Cuaderno (formato ${proteccion.version}; esta versión entiende hasta el ${SCHEMA_ACTUAL}). Para no dañarlos, esta versión no los toca. Actualiza la aplicación y vuelve a intentarlo.`;
    case "migracion_fallida":
      return "No pude actualizar tus datos al formato nuevo. Para no dañarlos, los dejé exactamente como estaban.";
    case "sin_copia":
      return "No pude guardar una copia de seguridad antes de actualizar tus datos (quizá el almacenamiento del navegador está lleno). Por seguridad no los modifiqué.";
    default:
      return "No pude leer tus datos guardados: parecen dañados. No he borrado ni cambiado nada.";
  }
}

export function RecuperacionDatos({ proteccion, onReintentar, onSalir }) {
  const selector = useRef(null);
  const [pendiente, setPendiente] = useState(null);
  const [mensaje, setMensaje] = useState(null);
  const [armado, setArmado] = useConfirmar();
  const hayOriginal = typeof proteccion.crudo === "string";

  const descargarOriginales = () => {
    const { texto, escapado } = contenidoOriginal(proteccion.crudo);
    descargarTexto(`cuaderno-datos-originales-${isoLocal(new Date())}${escapado ? "-escapado" : ""}.txt`, texto, "text/plain");
    setMensaje({
      tipo: "ok",
      texto: escapado
        ? "Descargué tus datos originales. Tenían caracteres inválidos que un archivo de texto no puede guardar tal cual, así que el contenido va escrito entre comillas con códigos de escape para no alterarlo."
        : "Descargué tus datos tal como están guardados. Consérvalos aunque decidas empezar de nuevo.",
    });
  };

  const intentarSalir = (nuevos) => {
    if (onSalir(nuevos)) return true;
    setMensaje({ tipo: "error", texto: "No pude guardar una copia de tus datos actuales antes de reemplazarlos, así que no cambié nada. Descarga tus datos originales y libera espacio del navegador." });
    return false;
  };

  const alElegirArchivo = async (e) => {
    const archivo = e.target.files?.[0];
    e.target.value = "";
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

  const confirmarImportar = () => {
    const ok = intentarSalir({ materias: pendiente.materias, eventos: pendiente.eventos, configuracion: pendiente.configuracion ?? undefined });
    setPendiente(null);
    return ok;
  };

  const empezarDeCero = () => {
    if (!armado) { setArmado(true); return; }
    setArmado(false);
    intentarSalir(VACIO);
  };

  const reintentar = () => {
    setMensaje(null);
    if (!onReintentar()) setMensaje({ tipo: "error", texto: "Sigue sin poder leerse. Tus datos continúan intactos." });
  };

  return (
    <section aria-label="Recuperación de datos" style={SUPERFICIE} className="rounded-card p-5 flex flex-col gap-4 max-w-2xl">
      <div className="flex items-start gap-3">
        <ShieldAlert size={22} style={{ color: C.highlight }} className="shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <h2 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-2xl tracking-tight">Protegimos tus datos</h2>
          <p style={{ color: C.inkSoft, ...fuente }} className="text-sm mt-1">{explicar(proteccion)}</p>
        </div>
      </div>

      <p style={{ color: C.ink, ...fuente }} className="text-sm">
        Mientras no elijas una opción, Cuaderno no guarda nada nuevo para no pisar lo que ya tienes.
      </p>

      <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
        {hayOriginal && <BotonPrimario onClick={descargarOriginales}><Download size={15} /> Descargar mis datos originales</BotonPrimario>}
        <BotonSecundario onClick={reintentar}><RotateCcw size={15} /> Reintentar</BotonSecundario>
        <BotonSecundario onClick={() => selector.current?.click()}><Upload size={15} /> Importar un respaldo</BotonSecundario>
        <BotonSecundario onClick={empezarDeCero} style={armado ? { color: C.red, border: `1px solid ${C.red}` } : undefined}>
          <Trash2 size={15} /> {armado ? "Toca otra vez para empezar de cero" : "Empezar de cero"}
        </BotonSecundario>
      </div>
      <input ref={selector} type="file" accept=".json,application/json" className="sr-only" aria-label="Archivo de respaldo" tabIndex={-1} onChange={alElegirArchivo} />

      <p style={{ color: C.inkSoft, ...fuente }} className="text-xs">
        Importar un respaldo o empezar de cero reemplaza lo guardado, pero antes se guarda una copia del original en este navegador.
      </p>

      {mensaje && (
        <p role={mensaje.tipo === "error" ? "alert" : "status"} style={{ color: mensaje.tipo === "error" ? C.red : C.green, ...fuente }} className="text-sm">
          {mensaje.texto}
        </p>
      )}

      {pendiente && (
        <ModalImportar
          pendiente={pendiente}
          actual={VACIO}
          escalaActual={ESCALA_PREDETERMINADA}
          avisoReemplazo="Antes de reemplazar, guardo una copia de tus datos actuales en este navegador."
          onConfirm={confirmarImportar}
          onCancel={() => setPendiente(null)}
        />
      )}
    </section>
  );
}
