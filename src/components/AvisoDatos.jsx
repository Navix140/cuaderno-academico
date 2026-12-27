import { Check, Download, Info, RefreshCw, ShieldAlert, X } from "lucide-react";
import { useConfirmar } from "../lib/useConfirmar.js";
import { C } from "../tema.js";
import { BotonPrimario, BotonSecundario } from "./ui.jsx";

/* ============================================================
   AVISOS SOBRE LOS DATOS — siempre visibles (viven en la cabecera fija).
   - no_disponible: el navegador no deja leer ni guardar. Nada se conserva.
   - fallo:         se pudo leer pero no guardar (sin espacio u otro error). Los últimos cambios podrían perderse.
                    NO desaparece hasta que un guardado se comprueba bien.
   - recuperado:    el guardado volvió a funcionar (se puede cerrar).
   - saneado:       al abrir, se corrigieron o quitaron datos inválidos; la copia del original quedó guardada.
   - conflicto:     otra pestaña cambió los datos mientras había cambios locales pendientes, datos que
                    requieren revisión, o un contenido inválido/eliminado. El guardado automático queda en pausa.
   ============================================================ */
const fuente = { fontFamily: "Inter, sans-serif" };

function Franja({ tono, icono: Icono, titulo, role, children, acciones }) {
  const colores = { alerta: [C.red, C.redBg], ok: [C.green, C.greenBg], info: [C.highlightText, C.yellowBg] }[tono];
  return (
    <div role={role} style={{ background: colores[1], borderTop: `1px solid ${colores[0]}`, ...fuente }}>
      <div className="app-header-inner mx-auto px-5 py-2.5 flex items-start gap-3">
        <Icono size={18} style={{ color: colores[0] }} className="shrink-0 mt-0.5" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p style={{ color: colores[0] }} className="text-sm font-semibold">{titulo}</p>
          <p style={{ color: C.ink }} className="text-sm mt-0.5">{children}</p>
          {acciones && <div className="flex flex-wrap gap-2 mt-2">{acciones}</div>}
        </div>
      </div>
    </div>
  );
}

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

export function AvisoDatos({
  estado, saneado, conflicto, hayDatos,
  onDescargar, onReintentar, onCerrarRecuperado, onCerrarSaneado,
  onUsarExterno, onMantenerLocal,
}) {
  const [confirmarLocal, setConfirmarLocal] = useConfirmar();
  const descargar = (
    <BotonPrimario onClick={onDescargar} disabled={!hayDatos}><Download size={15} /> Descargar respaldo ahora</BotonPrimario>
  );
  const mantenerLocal = () => {
    if (!confirmarLocal) { setConfirmarLocal(true); return; }
    setConfirmarLocal(false);
    onMantenerLocal();
  };
  const externoInvalido = conflicto?.tipo === "externo_invalido";
  const externoEliminado = externoInvalido && conflicto?.razon === "eliminado";
  return (
    <>
      {estado === "no_disponible" && (
        <Franja
          tono="alerta" icono={ShieldAlert} role="alert"
          titulo="Este navegador no permite guardar tus datos"
          acciones={<>{descargar}<BotonSecundario onClick={() => window.location.reload()}><RefreshCw size={15} /> Recargar la página</BotonSecundario></>}
        >
          El almacenamiento está bloqueado (por ejemplo, en modo privado o con las cookies desactivadas). No pude leer tus datos guardados
          y <strong>lo que escribas ahora no se conservará</strong> al cerrar o recargar. Descarga un respaldo antes de salir; si habilitas el almacenamiento, recarga la página.
        </Franja>
      )}
      {estado === "fallo" && (
        <Franja
          tono="alerta" icono={ShieldAlert} role="alert"
          titulo="Tus últimos cambios podrían no estar guardados"
          acciones={<>{descargar}<BotonSecundario onClick={onReintentar}><RefreshCw size={15} /> Reintentar guardado</BotonSecundario></>}
        >
          El navegador no está dejando guardar (quizá no queda espacio). Descarga un respaldo para proteger tus datos y libera espacio
          (borra datos de otros sitios o archivos del navegador). Este aviso desaparecerá cuando se compruebe que el guardado funciona.
        </Franja>
      )}
      {conflicto && (
        <Franja
          tono={externoInvalido ? "alerta" : "info"} icono={ShieldAlert} role="alert"
          titulo={
            externoEliminado
              ? "Otra pestaña borró los datos guardados"
              : externoInvalido
                ? "Otra pestaña dejó datos inválidos o incompatibles"
                : "Se detectaron cambios en otra pestaña"
          }
          acciones={(
            <>
              <BotonPrimario onClick={onUsarExterno}>
                <RefreshCw size={15} /> {externoInvalido ? "Reintentar lectura" : "Usar datos de la otra pestaña"}
              </BotonPrimario>
              <BotonSecundario onClick={mantenerLocal} style={confirmarLocal ? { color: C.red, border: `1px solid ${C.red}` } : undefined}>
                {confirmarLocal ? "Confirmar: sobrescribir lo guardado" : "Mantener mis datos"}
              </BotonSecundario>
              <BotonSecundario onClick={onDescargar} disabled={!hayDatos}><Download size={15} /> Descargar respaldo</BotonSecundario>
            </>
          )}
        >
          {externoEliminado
            ? "Mantuve tus datos actuales en pantalla y pausé el guardado automático para no sobrescribir nada sin tu permiso."
            : externoInvalido
              ? "No reemplacé tus datos actuales ni los sobrescribí: el guardado automático está en pausa hasta que decidas qué hacer."
              : conflicto.requiereRevision
                ? "Los datos guardados por la otra pestaña necesitan migración o saneamiento antes de cargarse. El guardado automático está en pausa hasta que decidas qué hacer."
                : "Tienes cambios locales sin guardar o diferentes de lo guardado por la otra pestaña. Pausé el guardado automático para no perder ni sobrescribir datos en silencio."}
          {confirmarLocal && (
            <> <strong>Advertencia:</strong> si confirmas, tus datos locales reemplazarán lo que está guardado actualmente (se intentará guardar una copia del contenido reemplazado).</>
          )}
          {conflicto.error && (
            <> <strong>{conflicto.error}</strong></>
          )}
        </Franja>
      )}
      {estado === "recuperado" && (
        <Franja
          tono="ok" icono={Check} role="status"
          titulo="El guardado volvió a funcionar"
          acciones={<BotonSecundario onClick={onCerrarRecuperado}><X size={15} /> Cerrar</BotonSecundario>}
        >
          Comprobé que tus datos actuales se guardaron correctamente.
        </Franja>
      )}
      {saneado && (
        <Franja
          tono="info" icono={Info} role="status"
          titulo="Corregí datos que no eran válidos al abrir tu cuaderno"
          acciones={<BotonSecundario onClick={onCerrarSaneado}><Check size={15} /> Entendido</BotonSecundario>}
        >
          {[saneado.corregidos > 0 && `Cambié ${plural(saneado.corregidos, "valor", "valores")} (por ejemplo, una nota fuera de rango)`,
            saneado.descartados > 0 && `quité ${plural(saneado.descartados, "elemento", "elementos")}`].filter(Boolean).join(" y ")}.
          {" "}Antes de hacerlo guardé una copia del original en este navegador.
        </Franja>
      )}
    </>
  );
}
