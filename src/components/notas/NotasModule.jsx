import { useState } from "react";
import { Plus } from "lucide-react";
import { uid } from "../../lib/datos.js";
import { C, SUPERFICIE } from "../../tema.js";
import { BotonPrimario, BotonSecundario, Fab, inputStyle } from "../ui.jsx";
import { EstadoVacio } from "../Ilustracion.jsx";
import { MateriaCard } from "./MateriaCard.jsx";
import { MateriaDetalle } from "./MateriaDetalle.jsx";

/* ============================================================
   MÓDULO NOTAS
   ============================================================ */
export function NotasModule({ materias, setMaterias, focoInicial, accionInicial }) {
  const [abiertaId, setAbiertaId] = useState(focoInicial || null);
  const [nuevoNombre, setNuevoNombre] = useState("");
  const [creando, setCreando] = useState(accionInicial === "nueva-materia");

  const materiaAbierta = materias.find((m) => m.id === abiertaId);

  const crearMateria = () => {
    if (!nuevoNombre.trim()) return;
    const nueva = { id: uid(), nombre: nuevoNombre.trim(), notaMinima: null, evaluaciones: [] };
    setMaterias([...materias, nueva]);
    setNuevoNombre("");
    setCreando(false);
    setAbiertaId(nueva.id);
  };

  const actualizarMateria = (materia) => setMaterias(materias.map((m) => (m.id === materia.id ? materia : m)));
  const eliminarMateria = (id) => setMaterias(materias.filter((m) => m.id !== id));

  if (materiaAbierta) {
    return <MateriaDetalle materia={materiaAbierta} materias={materias} onUpdate={actualizarMateria} onBack={() => setAbiertaId(null)} />;
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h2 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-2xl">Notas</h2>
        {!creando && <BotonPrimario className="max-sm:hidden" onClick={() => setCreando(true)}><Plus size={16} /> Nueva materia</BotonPrimario>}
      </div>

      {creando && (
        <div style={SUPERFICIE} className="rounded-card p-3 flex flex-wrap items-center gap-2">
          <input
            autoFocus
            style={inputStyle}
            className="flex-1 min-w-full sm:min-w-0 rounded-control px-3 py-2 text-sm tactil:min-h-[44px]"
            placeholder="Nombre de la materia (ej. Cálculo Integral)"
            value={nuevoNombre}
            onChange={(e) => setNuevoNombre(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && crearMateria()}
          />
          <BotonPrimario onClick={crearMateria}>Crear</BotonPrimario>
          <BotonSecundario onClick={() => { setCreando(false); setNuevoNombre(""); }}>Cancelar</BotonSecundario>
        </div>
      )}

      {materias.length === 0 ? (
        <div style={SUPERFICIE} className="rounded-card">
          <EstadoVacio
            ilustracion="cuaderno"
            titulo="Tu cuaderno está listo"
            accion={<BotonPrimario onClick={() => setCreando(true)}><Plus size={16} /> Crear mi primera materia</BotonPrimario>}
          >
            Todavía no tienes materias. Crea la primera para empezar a calcular tus notas.
          </EstadoVacio>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {materias.map((m) => (
            <MateriaCard key={m.id} materia={m} onOpen={setAbiertaId} onDelete={eliminarMateria} />
          ))}
        </div>
      )}

      {!creando && <Fab label="Nueva materia" onClick={() => setCreando(true)} />}
    </div>
  );
}
