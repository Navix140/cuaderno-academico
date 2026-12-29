import { useEffect, useMemo, useRef, useState } from "react";
import { analizarCambio, cambiaElSentidoDeLasNotas, escalasIguales, sugerirAprobacion } from "../../lib/cambioEscala.js";
import { describirCopia } from "../../lib/almacenamiento.js";
import { MAX_DECIMALES, SEPARADORES, crearFormateador, validarEscala } from "../../lib/escala.js";
import { fmtFechaLarga, isoLocal } from "../../lib/fechas.js";
import { useConfirmar } from "../../lib/useConfirmar.js";
import { C, SUPERFICIE } from "../../tema.js";
import { BotonPrimario, BotonSecundario, Campo, inputStyle } from "../ui.jsx";
import { DialogoCambioEscala } from "./DialogoCambioEscala.jsx";

/* ============================================================
   AJUSTES — escala de calificación y formato de las notas
   El estudiante configura la escala de su institución. Mientras escribe se valida todo; al aplicar,
   si ya hay notas y cambia el mínimo o el máximo, se abre la vista previa para decidir qué pasa con ellas.
   ============================================================ */
const fuente = { fontFamily: "Inter, sans-serif" };
const titulo = { fontFamily: "'Source Serif 4', serif", color: C.ink };
const PRESETS = [
  ["0.0–5.0", { min: 0, max: 5, aprobacion: 3, decimales: 1 }],
  ["1.0–5.0", { min: 1, max: 5, aprobacion: 3, decimales: 1 }],
  ["0–10", { min: 0, max: 10, aprobacion: 6, decimales: 1 }],
  ["0–100", { min: 0, max: 100, aprobacion: 60, decimales: 0 }],
  ["1–7", { min: 1, max: 7, aprobacion: 4, decimales: 1 }],
];
const aTexto = (e) => ({ min: String(e.min), max: String(e.max), aprobacion: String(e.aprobacion), decimales: String(e.decimales) });
const textosIguales = (a, b) => a.min === b.min && a.max === b.max && a.aprobacion === b.aprobacion && a.decimales === b.decimales;
const numero = (t) => (t.trim() === "" ? NaN : Number(t));

export function AjustesModule({ materias, configuracion, copiaEscala, onAplicar, onFormato, onDeshacer }) {
  const actual = configuracion.escala;
  const [campos, setCampos] = useState(() => aTexto(actual));
  const [aprobacionManual, setAprobacionManual] = useState(false);
  const [borradorPendiente, setBorradorPendiente] = useState(false);
  const [actualizadoAfuera, setActualizadoAfuera] = useState(false);
  const borradorRef = useRef(false);
  borradorRef.current = borradorPendiente;
  const [dialogo, setDialogo] = useState(false);
  const [mensaje, setMensaje] = useState(null);
  const [armado, setArmado] = useConfirmar();

  const limpiarBorrador = () => {
    borradorRef.current = false;
    setBorradorPendiente(false);
    setActualizadoAfuera(false);
    setAprobacionManual(false);
  };

  // Si la escala vigente cambia por otra vía (aplicar, volver atrás, importar un respaldo o
  // sincronización entre pestañas), el formulario solo la sigue si no hay cambios locales sin aplicar.
  useEffect(() => {
    if (borradorRef.current) {
      setActualizadoAfuera(true);
      return;
    }
    setCampos(aTexto(actual));
    setAprobacionManual(false);
    setActualizadoAfuera(false);
  }, [actual.min, actual.max, actual.aprobacion, actual.decimales]);

  const nueva = { min: numero(campos.min), max: numero(campos.max), aprobacion: numero(campos.aprobacion), decimales: numero(campos.decimales) };
  const validacion = validarEscala(nueva);
  const errores = {};
  for (const e of validacion.errores) if (!errores[e.campo]) errores[e.campo] = e.mensaje;
  const cambiada = validacion.ok && !escalasIguales(nueva, actual);
  const copia = useMemo(() => describirCopia(copiaEscala), [copiaEscala]);
  const fmtActual = crearFormateador(configuracion);

  const cambiar = (campo, valor) => {
    setMensaje(null);
    if (campo === "aprobacion") setAprobacionManual(true);
    setCampos((previos) => {
      const siguiente = { ...previos, [campo]: valor };
      // Mientras la nota para aprobar no se haya tocado a mano, sigue al mínimo, al máximo y a los decimales de forma proporcional.
      if ((campo === "min" || campo === "max" || campo === "decimales") && !aprobacionManual) {
        const mn = numero(siguiente.min);
        const mx = numero(siguiente.max);
        const dec = numero(siguiente.decimales);
        const decValido = Number.isInteger(dec) && dec >= 0 && dec <= MAX_DECIMALES;
        if (Number.isFinite(mn) && Number.isFinite(mx) && mn < mx && (campo !== "decimales" || decValido)) {
          const destino = decValido ? { min: mn, max: mx, decimales: dec } : { min: mn, max: mx };
          siguiente.aprobacion = String(sugerirAprobacion(actual, destino));
        }
      }
      const dirty = !textosIguales(siguiente, aTexto(actual));
      borradorRef.current = dirty;
      setBorradorPendiente(dirty);
      if (!dirty) setActualizadoAfuera(false);
      return siguiente;
    });
  };
  const usarPreset = (escala) => {
    setMensaje(null);
    setAprobacionManual(true);
    const siguiente = aTexto(escala);
    const dirty = !textosIguales(siguiente, aTexto(actual));
    borradorRef.current = dirty;
    setBorradorPendiente(dirty);
    if (!dirty) setActualizadoAfuera(false);
    setCampos(siguiente);
  };
  const descartar = () => {
    setMensaje(null);
    limpiarBorrador();
    setCampos(aTexto(actual));
  };

  const resultado = (ok, rango, analisis) => {
    if (!ok) return setMensaje({ tipo: "error", texto: "No pude guardar una copia de tus datos antes del cambio, así que no cambié nada. Libera espacio del navegador e inténtalo de nuevo." });
    const extra = analisis?.decimalesExtra > 0 ? ` ${analisis.decimalesExtra === 1 ? "Una nota tiene" : `${analisis.decimalesExtra} notas tienen`} más decimales de los que se muestran: se conserva su valor exacto.` : "";
    return setMensaje({ tipo: "ok", texto: `Listo: tu escala ahora es ${rango}. Guardé una copia de tus datos de antes, por si quieres volver.${extra}` });
  };

  const aplicar = () => {
    const analisis = analizarCambio({ materias, escalaActual: actual, escalaNueva: nueva });
    const hayNotas = analisis.totalNotas + analisis.totalMinimas > 0;
    if (hayNotas && cambiaElSentidoDeLasNotas(actual, nueva)) { setDialogo(true); return; }
    const ok = onAplicar({ escala: nueva, formato: configuracion.formato }, materias);
    resultado(ok, crearFormateador({ escala: nueva, formato: configuracion.formato }).rango, analisis);
    if (ok) limpiarBorrador();
  };
  const confirmarDialogo = (materiasNuevas) => {
    const ok = onAplicar({ escala: nueva, formato: configuracion.formato }, materiasNuevas);
    setDialogo(false);
    resultado(ok, crearFormateador({ escala: nueva, formato: configuracion.formato }).rango, null);
    if (ok) limpiarBorrador();
  };
  const volver = () => {
    if (!armado) { setArmado(true); return; }
    setArmado(false);
    const ok = onDeshacer();
    if (ok) limpiarBorrador();
    setMensaje(ok
      ? { tipo: "ok", texto: "Listo: volví a tus datos de antes del cambio. Lo que tenías hasta ahora quedó guardado por si quieres regresar." }
      : { tipo: "error", texto: "No pude guardar una copia de lo actual antes de volver, así que no cambié nada." });
  };

  const campo = (id, etiqueta, ayuda, extra = {}) => (
    <div>
      <Campo label={etiqueta}>
        <input
          style={errores[id] ? { ...inputStyle, border: `1px solid ${C.red}` } : inputStyle}
          type="number" step="any" inputMode="decimal" value={campos[id]}
          onChange={(e) => cambiar(id, e.target.value)}
          aria-invalid={errores[id] ? true : undefined}
          aria-describedby={`ajuste-${id}-ayuda`}
          className="w-full rounded-control px-3 py-2 text-sm tabular-nums tactil:min-h-[44px]"
          {...extra}
        />
      </Campo>
      <p id={`ajuste-${id}-ayuda`} style={{ ...fuente, color: errores[id] ? C.red : C.inkSoft }} className="text-xs mt-1">{errores[id] ?? ayuda}</p>
    </div>
  );

  const escalaEjemplo = validacion.ok ? nueva : actual;
  const ejemplo = crearFormateador({ escala: escalaEjemplo, formato: configuracion.formato }).nota(
    escalaEjemplo.min + (escalaEjemplo.max - escalaEjemplo.min) * 0.42,
  );

  return (
    <div className="flex flex-col gap-5 max-w-2xl">
      <div>
        <h2 style={titulo} className="text-2xl tracking-tight">Ajustes</h2>
        <p style={{ ...fuente, color: C.inkSoft }} className="text-sm mt-1">Configura la escala de calificación de tu institución y cómo se muestran las notas.</p>
      </div>

      {mensaje && (
        <p role={mensaje.tipo === "error" ? "alert" : "status"} style={{ ...fuente, color: mensaje.tipo === "error" ? C.red : C.green }} className="text-sm font-medium">{mensaje.texto}</p>
      )}

      <section aria-label="Escala de calificación" style={SUPERFICIE} className="rounded-card p-5 flex flex-col gap-4">
        <div>
          <h3 style={titulo} className="text-lg">Escala de calificación</h3>
          <p style={{ ...fuente, color: C.inkSoft }} className="text-sm mt-0.5">
            Ahora: <strong style={{ color: C.ink }}>{fmtActual.rango}</strong>, se aprueba con {fmtActual.notaSola(actual.aprobacion)}.
            La nota mínima de la escala ({fmtActual.minimo}) puede ser una nota válida; lo que no puede ser igual a la mínima es la nota para aprobar.
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Escalas frecuentes">
          {PRESETS.map(([nombre, escala]) => (
            <BotonSecundario key={nombre} onClick={() => usarPreset(escala)}>{nombre}</BotonSecundario>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {campo("min", "Nota mínima de la escala", "La nota más baja que se puede sacar.")}
          {campo("max", "Nota máxima de la escala", "La nota más alta que se puede sacar.")}
          {campo("aprobacion", "Nota mínima para aprobar", "Debe ser mayor que la mínima de la escala.")}
          {campo("decimales", "Decimales permitidos", `De 0 a ${MAX_DECIMALES}.`, { min: 0, max: MAX_DECIMALES, step: 1 })}
        </div>

        {actualizadoAfuera && (
          <p role="status" style={{ ...fuente, color: C.highlightText }} className="text-xs font-medium">
            La escala activa cambió en otra pestaña. Conservé tu borrador: aplícalo o descártalo para cargar la escala actual.
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <BotonPrimario disabled={!cambiada} onClick={aplicar}>Aplicar la escala</BotonPrimario>
          <BotonSecundario disabled={escalasIguales(nueva, actual) && !borradorPendiente && textosIguales(campos, aTexto(actual))} onClick={descartar}>Descartar cambios</BotonSecundario>
        </div>
        {!validacion.ok && <p role="status" style={{ ...fuente, color: C.inkSoft }} className="text-xs">Corrige los campos marcados para poder aplicar la escala.</p>}
        {validacion.ok && !cambiada && <p style={{ ...fuente, color: C.inkSoft }} className="text-xs">La escala escrita es la que ya usas.</p>}
      </section>

      <section aria-label="Formato de las notas" style={SUPERFICIE} className="rounded-card p-5 flex flex-col gap-3">
        <h3 style={titulo} className="text-lg">Formato de las notas</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <Campo label="Separador decimal">
            <select
              style={inputStyle} className="w-full rounded-control px-3 py-2 text-sm tactil:min-h-[44px]"
              value={configuracion.formato.separador}
              onChange={(e) => onFormato({ ...configuracion.formato, separador: e.target.value })}
            >
              {SEPARADORES.map((s) => <option key={s} value={s}>{s === "." ? "Punto (3.5)" : "Coma (3,5)"}</option>)}
            </select>
          </Campo>
          <label style={{ ...fuente, color: C.ink }} className="flex items-center gap-2 text-sm tactil:min-h-[44px]">
            <input
              type="checkbox" checked={configuracion.formato.mostrarEscala}
              onChange={(e) => onFormato({ ...configuracion.formato, mostrarEscala: e.target.checked })}
            />
            Mostrar la escala junto a la nota
          </label>
        </div>
        <p style={{ ...fuente, color: C.inkSoft }} className="text-sm">Así se verá una nota: <strong style={{ color: C.ink }}>{ejemplo}</strong></p>
        <p style={{ ...fuente, color: C.inkSoft }} className="text-xs">El formato solo cambia cómo se muestran los números: no modifica ninguna nota.</p>
      </section>

      {copia && (
        <section aria-label="Volver a la escala anterior" style={SUPERFICIE} className="rounded-card p-5 flex flex-col gap-3">
          <h3 style={titulo} className="text-lg">Volver a los datos de antes del cambio</h3>
          <p style={{ ...fuente, color: C.inkSoft }} className="text-sm">
            Tienes guardada una copia de tus datos con la escala {crearFormateador({ escala: copia.escala, formato: copia.formato }).rango}
            {copia.guardadoEn ? ` (del ${fmtFechaLarga(isoLocal(copia.guardadoEn))})` : ""}. Si el resultado no es el esperado, puedes volver a ella.
            Lo que tengas ahora quedará guardado para poder regresar.
          </p>
          <BotonSecundario onClick={volver} style={armado ? { color: C.red, border: `1px solid ${C.red}` } : undefined}>
            {armado ? "Toca otra vez para volver a esos datos" : "Volver a esos datos"}
          </BotonSecundario>
        </section>
      )}

      {dialogo && (
        <DialogoCambioEscala
          materias={materias} escalaActual={actual} escalaNueva={nueva} formato={configuracion.formato}
          onConfirm={confirmarDialogo} onCancel={() => setDialogo(false)}
        />
      )}
    </div>
  );
}
