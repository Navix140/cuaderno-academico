import { useMemo, useState } from "react";
import { useHoy } from "../../lib/useHoy.js";
import { fraseResumen, resumenAgenda } from "../../lib/inicioVista.js";
import { GuiaUso } from "./GuiaUso.jsx";
import { PanelMaterias } from "./PanelMaterias.jsx";
import { PanelRespaldo } from "./PanelRespaldo.jsx";
import { PanelSemana } from "./PanelSemana.jsx";
import { Saludo } from "./Saludo.jsx";

/* ============================================================
   INICIO — lo primero que ves: qué tienes hoy y cómo vas
   ============================================================ */
const retraso = (ms) => ({ "--retraso": `${ms}ms` });

export function Dashboard({ materias, eventos, irATab, irAMateria, irAFecha, irAAccion, onReemplazar, onAlternarEvento }) {
  const hoy = useHoy();
  const res = useMemo(() => resumenAgenda(eventos, hoy), [eventos, hoy]);
  const primeraVez = materias.length === 0 && eventos.length === 0;
  const [guiaAbierta, setGuiaAbierta] = useState(primeraVez);

  const nuevaMateria = () => irAAccion("notas", "nueva-materia");
  const nuevoEvento = () => irAAccion("calendario", "nuevo-evento");
  const guia = <GuiaUso abierta={guiaAbierta} onToggle={() => setGuiaAbierta((v) => !v)} />;

  return (
    <div className="flex flex-col gap-6">
      <Saludo hoy={hoy} frase={fraseResumen(res)} onNuevaMateria={nuevaMateria} onNuevoEvento={nuevoEvento} />

      {primeraVez && guia}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 items-start">
        <div className="escalonada lg:col-span-3" style={retraso(0)}>
          <PanelSemana hoy={hoy} res={res} irAFecha={irAFecha} onNuevoEvento={nuevoEvento} onVerCalendario={() => irATab("calendario")} onAlternarEvento={onAlternarEvento} />
        </div>
        <div className="escalonada lg:col-span-2" style={retraso(90)}>
          <PanelMaterias materias={materias} irAMateria={irAMateria} onNuevaMateria={nuevaMateria} onVerTodas={() => irATab("notas")} />
        </div>
      </div>

      <div className="escalonada" style={retraso(180)}>
        <PanelRespaldo materias={materias} eventos={eventos} onReemplazar={onReemplazar} />
      </div>

      {!primeraVez && <div className="escalonada" style={retraso(240)}>{guia}</div>}
    </div>
  );
}
