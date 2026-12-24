import { useMemo, useState } from "react";
import { aplicarCambio, analizarCambio, claveNota } from "../../lib/cambioEscala.js";
import { crearFormateador } from "../../lib/escala.js";
import { C } from "../../tema.js";
import { Dialogo } from "../Dialogo.jsx";
import { BotonPrimario, BotonSecundario, inputStyle } from "../ui.jsx";

/* ============================================================
   CAMBIAR DE ESCALA CUANDO YA HAY NOTAS
   Explica qué pasará con las notas que ya registraste, muestra ejemplos reales y deja elegir:
   convertirlas proporcionalmente o conservar sus valores. Si al conservar alguna no cabe en la escala
   nueva, hay que decidir qué hacer con cada una antes de poder aplicar: nunca queda una configuración
   incoherente ni se cambia ninguna nota sin que lo sepas.
   ============================================================ */
const fuente = { fontFamily: "Inter, sans-serif" };

export function DialogoCambioEscala({ materias, escalaActual, escalaNueva, formato, onConfirm, onCancel }) {
  const analisis = useMemo(() => analizarCambio({ materias, escalaActual, escalaNueva }), [materias, escalaActual, escalaNueva]);
  const [estrategia, setEstrategia] = useState("convertir");
  const [decisiones, setDecisiones] = useState({ notas: {}, minimas: {} });
  const antes = crearFormateador({ escala: escalaActual, formato });
  const despues = crearFormateador({ escala: escalaNueva, formato });
  const resultado = useMemo(
    () => aplicarCambio({ materias, escalaActual, escalaNueva, estrategia, decisiones }),
    [materias, escalaActual, escalaNueva, estrategia, decisiones],
  );
  const { notasFuera, minimasFuera } = analisis.conservar;
  const hayPorDecidir = estrategia === "conservar" && notasFuera.length + minimasFuera.length > 0;
  const decidir = (grupo, clave, valor) => setDecisiones((d) => ({ ...d, [grupo]: { ...d[grupo], [clave]: valor } }));
  const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

  return (
    <Dialogo titulo="Cambiar la escala de calificación" onClose={onCancel} ancho="max-w-2xl">
      <p style={{ color: C.ink, ...fuente }} className="text-sm">
        Vas a pasar de <strong>{antes.rango}</strong> (se aprueba con {antes.notaSola(escalaActual.aprobacion)}) a <strong>{despues.rango}</strong> (se aprueba con {despues.notaSola(escalaNueva.aprobacion)}).
        Ya tienes {plural(analisis.totalNotas, "nota registrada", "notas registradas")}
        {analisis.totalMinimas > 0 ? ` y ${plural(analisis.totalMinimas, "nota para aprobar propia", "notas para aprobar propias")}` : ""}. ¿Qué hacemos con ellas?
      </p>

      <fieldset className="flex flex-col gap-2 border-0 p-0 m-0">
        <legend className="sr-only">Qué hacer con las notas registradas</legend>
        {[
          ["convertir", "Convertirlas proporcionalmente (recomendado)", "Cada nota se lleva a la escala nueva manteniendo su significado: un 3.5 de 0–5 pasa a 70 de 0–100."],
          ["conservar", "Conservar los valores tal cual", "Cada nota queda con el mismo número. Si alguna no cabe en la escala nueva, tendrás que decidir qué hacer con ella."],
        ].map(([valor, titulo, texto]) => (
          <label key={valor} style={{ border: `1px solid ${estrategia === valor ? C.pine : C.rule}`, background: C.white, ...fuente }} className="rounded-control p-3 flex items-start gap-3 cursor-pointer">
            <input type="radio" name="estrategia" value={valor} checked={estrategia === valor} onChange={() => setEstrategia(valor)} className="mt-1" />
            <span>
              <span style={{ color: C.ink }} className="block text-sm font-medium">{titulo}</span>
              <span style={{ color: C.inkSoft }} className="block text-xs mt-0.5">{texto}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {analisis.ejemplos.length > 0 && (
        <div style={fuente}>
          <p style={{ color: C.inkSoft }} className="text-xs font-medium mb-1">Así quedarían algunas de tus notas</p>
          <table className="w-full text-sm" style={{ color: C.ink }}>
            <thead>
              <tr style={{ color: C.inkSoft }} className="text-xs text-left">
                <th className="font-medium py-1 pr-2">Nota</th><th className="font-medium pr-2">Ahora</th>
                <th className="font-medium pr-2">Si conviertes</th><th className="font-medium">Si conservas</th>
              </tr>
            </thead>
            <tbody>
              {analisis.ejemplos.map((e) => (
                <tr key={`${e.materiaId}-${e.evaluacionId}`} style={{ borderTop: `1px solid ${C.ruleSoft}` }}>
                  <td className="py-1 pr-2">{e.materiaNombre} · {e.evaluacionNombre}</td>
                  <td className="tabular-nums pr-2">{antes.valor(e.nota)}</td>
                  <td className="tabular-nums pr-2">{despues.valor(e.convertida)}</td>
                  <td className="tabular-nums">{despues.valor(e.nota)}{e.nota < escalaNueva.min || e.nota > escalaNueva.max ? " (no cabe)" : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p style={{ color: C.inkSoft, ...fuente }} className="text-xs">
        {estrategia === "convertir"
          ? `La nota para aprobar del cuaderno será ${despues.notaSola(escalaNueva.aprobacion)}, la que escribiste. Las notas para aprobar propias de cada materia se convierten igual que las notas.`
          : `La nota para aprobar del cuaderno será ${despues.notaSola(escalaNueva.aprobacion)}, la que escribiste. Las notas para aprobar propias de cada materia se conservan, salvo las que no quepan.`}
      </p>

      {estrategia === "conservar" && !hayPorDecidir && (
        <p style={{ color: C.green, ...fuente }} className="text-sm">Todos los valores caben en la escala nueva: no cambia ninguna nota.</p>
      )}

      {hayPorDecidir && (
        <div style={{ border: `1px solid ${C.red}`, background: C.redBg, ...fuente }} className="rounded-control p-3 flex flex-col gap-2">
          <p style={{ color: C.red }} className="text-sm font-semibold">
            {plural(notasFuera.length + minimasFuera.length, "valor no cabe", "valores no caben")} en {despues.rango}. Decide qué hacer con cada uno para poder aplicar el cambio.
          </p>
          {notasFuera.map((n) => (
            <label key={claveNota(n.materiaId, n.evaluacionId)} className="flex flex-wrap items-center gap-2 text-sm" style={{ color: C.ink }}>
              <span className="min-w-0 flex-1">{n.materiaNombre} · {n.evaluacionNombre}: <strong className="tabular-nums">{antes.valor(n.nota)}</strong></span>
              <select
                aria-label={`Qué hacer con la nota ${n.evaluacionNombre} de ${n.materiaNombre}`}
                style={inputStyle} className="rounded-control px-2 py-1.5 text-sm"
                value={decisiones.notas[claveNota(n.materiaId, n.evaluacionId)] ?? ""}
                onChange={(e) => decidir("notas", claveNota(n.materiaId, n.evaluacionId), e.target.value)}
              >
                <option value="">Elige…</option>
                <option value="ajustar">Llevarla al límite de la escala ({despues.notaSola(n.nota > escalaNueva.max ? escalaNueva.max : escalaNueva.min)})</option>
                <option value="pendiente">Dejarla sin nota (pendiente)</option>
              </select>
            </label>
          ))}
          {minimasFuera.map((m) => (
            <label key={m.materiaId} className="flex flex-wrap items-center gap-2 text-sm" style={{ color: C.ink }}>
              <span className="min-w-0 flex-1">{m.materiaNombre} · nota para aprobar propia: <strong className="tabular-nums">{antes.valor(m.valor)}</strong></span>
              <select
                aria-label={`Qué hacer con la nota para aprobar de ${m.materiaNombre}`}
                style={inputStyle} className="rounded-control px-2 py-1.5 text-sm"
                value={decisiones.minimas[m.materiaId] ?? ""}
                onChange={(e) => decidir("minimas", m.materiaId, e.target.value)}
              >
                <option value="">Elige…</option>
                <option value="general">Usar la general del cuaderno</option>
                <option value="ajustar">Llevarla al valor válido más cercano</option>
              </select>
            </label>
          ))}
        </div>
      )}

      {analisis.yaFueraDeEscala > 0 && (
        <p style={{ color: C.inkSoft, ...fuente }} className="text-xs">
          {plural(analisis.yaFueraDeEscala, "valor ya estaba", "valores ya estaban")} fuera de la escala actual: no {analisis.yaFueraDeEscala === 1 ? "lo toco" : "los toco"} y {analisis.yaFueraDeEscala === 1 ? "seguirá" : "seguirán"} señalado{analisis.yaFueraDeEscala === 1 ? "" : "s"}.
        </p>
      )}
      {analisis.decimalesExtra > 0 && (
        <p style={{ color: C.inkSoft, ...fuente }} className="text-xs">
          {plural(analisis.decimalesExtra, "nota tiene", "notas tienen")} más decimales de los que se mostrarán ({escalaNueva.decimales}): se muestran redondeadas, pero se conserva su valor exacto.
        </p>
      )}

      <p style={{ color: C.inkSoft, ...fuente }} className="text-xs">
        Antes de aplicar guardo una copia de tus datos. Si el resultado no es el esperado, podrás volver desde Ajustes.
      </p>

      <div className="flex justify-end gap-2 mt-1">
        <BotonSecundario onClick={onCancel}>Cancelar</BotonSecundario>
        <BotonPrimario disabled={!resultado.ok} onClick={() => onConfirm(resultado.materias, estrategia)}>Aplicar el cambio</BotonPrimario>
      </div>
    </Dialogo>
  );
}
