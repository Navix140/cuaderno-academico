import { useState, useEffect, useRef } from "react";
import { BookOpen, CalendarDays, LayoutGrid, Settings } from "lucide-react";
import { cargarDatos, configuracionNueva, datosDeCopia, guardarCopia, guardarDatos, leerCopia, obtenerAlmacen, prepararReemplazo, serializar } from "./lib/almacenamiento.js";
import { ConfiguracionProvider } from "./lib/useConfiguracion.js";
import { descargarTexto } from "./lib/descarga.js";
import { crearRespaldo, nombreArchivo } from "./lib/respaldo.js";
import { C } from "./tema.js";
import { NotasModule } from "./components/notas/NotasModule.jsx";
import { CalendarioModule } from "./components/calendario/CalendarioModule.jsx";
import { Dashboard } from "./components/inicio/Dashboard.jsx";
import { ErrorBoundary } from "./components/ErrorBoundary.jsx";
import { AjustesModule } from "./components/ajustes/AjustesModule.jsx";
import { AvisoDatos } from "./components/AvisoDatos.jsx";
import { RecuperacionDatos } from "./components/RecuperacionDatos.jsx";
import { Marca } from "./components/ui.jsx";

export default function App() {
  const [tab, setTab] = useState("inicio");
  const [materias, setMaterias] = useState([]);
  const [eventos, setEventos] = useState([]);
  // Escala y formato de las notas: la única fuente de verdad, repartida a toda la interfaz por el contexto.
  const [configuracion, setConfiguracion] = useState(configuracionNueva);
  const [loaded, setLoaded] = useState(false);
  const [puedeGuardar, setPuedeGuardar] = useState(false);
  const [proteccion, setProteccion] = useState(null); // datos ilegibles o incompatibles: no se guarda nada
  // Estado del guardado: "normal" | "no_disponible" (el navegador lo bloquea) | "fallo" (no se pudo guardar) | "recuperado"
  const [estadoGuardado, setEstadoGuardado] = useState("normal");
  const [copiaEscala, setCopiaEscala] = useState(null); // la copia que deja cada cambio de escala (para poder volver)
  const [saneado, setSaneado] = useState(null); // { corregidos, descartados } al abrir
  const [focoMateriaId, setFocoMateriaId] = useState(null);
  const [focoFecha, setFocoFecha] = useState(null);
  const [accion, setAccion] = useState(null); // "nueva-materia" | "nuevo-evento" (desde Inicio)

  const irAMateria = (id) => { setAccion(null); setFocoMateriaId(id); setTab("notas"); };
  const irAFecha = (iso) => { setAccion(null); setFocoFecha(iso); setTab("calendario"); };
  const irATab = (id) => { setAccion(null); setFocoMateriaId(null); setFocoFecha(null); setTab(id); };
  const alternarEvento = (id) => setEventos((lista) => lista.map((e) => (e.id === id ? { ...e, completado: !e.completado } : e)));

  // Importar o restaurar un respaldo: reemplaza todo de una vez (el guardado automático lo persiste).
  const reemplazarDatos = ({ materias: nuevasMaterias, eventos: nuevosEventos, configuracion: nuevaConfiguracion }) => {
    setMaterias(nuevasMaterias);
    setEventos(nuevosEventos);
    if (nuevaConfiguracion) setConfiguracion(nuevaConfiguracion); // los datos importados llegan con SU escala
  };
  const irAAccion = (id, a) => { setFocoMateriaId(null); setFocoFecha(null); setAccion(a); setTab(id); };

  // Al cambiar de sección empezamos arriba (en móvil se conservaba el scroll anterior).
  useEffect(() => {
    try { window.scrollTo({ top: 0 }); } catch { /* entornos sin scroll */ }
  }, [tab]);

  // Carga los datos. Leer nunca escribe: si algo no se puede leer con seguridad, entramos en
  // modo protegido y el guardado automático queda desactivado hasta que la persona decida.
  // Devuelve true si la carga fue sana.
  const cargar = () => {
    const r = cargarDatos();
    if (r.estado === "protegido") {
      setProteccion(r);
      setPuedeGuardar(false);
      return false;
    }
    setMaterias(r.datos.materias);
    setEventos(r.datos.eventos);
    setConfiguracion(r.datos.configuracion);
    setCopiaEscala(leerCopia(obtenerAlmacen(), "escala"));
    setProteccion(null);
    setPuedeGuardar(r.puedeGuardar);
    setEstadoGuardado(r.estado === "sin_acceso" ? "no_disponible" : "normal");
    setSaneado(r.estado === "ok" && r.descartados + r.corregidos > 0 ? { corregidos: r.corregidos, descartados: r.descartados } : null);
    return true;
  };

  useEffect(() => {
    cargar();
    setLoaded(true);
  }, []);

  // Intenta guardar y recuerda si funcionó. El aviso de fallo solo se quita cuando un guardado se comprueba bien.
  const intentarGuardar = () => {
    const ok = guardarDatos({ materias, eventos, configuracion });
    setEstadoGuardado((previo) => (ok ? (previo === "fallo" ? "recuperado" : previo) : "fallo"));
    return ok;
  };
  const intentarGuardarRef = useRef(intentarGuardar);
  intentarGuardarRef.current = intentarGuardar;

  useEffect(() => {
    if (!loaded || !puedeGuardar) return;
    intentarGuardar();
  }, [materias, eventos, configuracion, loaded, puedeGuardar]);

  // Mientras no se pueda guardar, al volver a la pestaña se reintenta (quizá ya liberaste espacio).
  useEffect(() => {
    if (estadoGuardado !== "fallo") return undefined;
    const alVolver = () => intentarGuardarRef.current();
    window.addEventListener("focus", alVolver);
    return () => window.removeEventListener("focus", alVolver);
  }, [estadoGuardado]);

  const descargarRespaldoAhora = () => descargarTexto(nombreArchivo(), JSON.stringify(crearRespaldo({ materias, eventos, configuracion }), null, 2));

  // Cambiar la escala: antes se guarda una copia de TODO tal como está; sin copia no se cambia nada.
  const aplicarCambioDeEscala = (nuevaConfiguracion, nuevasMaterias) => {
    const almacen = obtenerAlmacen();
    if (!guardarCopia(almacen, "escala", serializar({ materias, eventos, configuracion }))) return false;
    setCopiaEscala(leerCopia(almacen, "escala"));
    setMaterias(nuevasMaterias);
    setConfiguracion(nuevaConfiguracion);
    return true;
  };
  // Volver a los datos de la copia. Lo que había se guarda en su lugar, así que se puede ir y volver.
  const deshacerCambioDeEscala = () => {
    const almacen = obtenerAlmacen();
    const datos = datosDeCopia(leerCopia(almacen, "escala"));
    if (!datos) return false;
    if (!guardarCopia(almacen, "escala", serializar({ materias, eventos, configuracion }))) return false;
    setCopiaEscala(leerCopia(almacen, "escala"));
    setMaterias(datos.materias);
    setEventos(datos.eventos);
    setConfiguracion(datos.configuracion);
    return true;
  };
  const cambiarFormato = (formato) => setConfiguracion((c) => ({ ...c, formato }));

  // Salir del modo protegido (importar un respaldo o empezar de cero): primero se copia el original.
  const salirDeProteccion = (nuevos) => {
    if (!prepararReemplazo(proteccion?.crudo)) return false;
    setMaterias(nuevos.materias);
    setEventos(nuevos.eventos);
    setConfiguracion(nuevos.configuracion ?? configuracionNueva());
    setProteccion(null);
    setPuedeGuardar(true);
    return true;
  };

  const NAV = [
    { id: "inicio", label: "Inicio", icon: LayoutGrid },
    { id: "notas", label: "Notas", icon: BookOpen },
    { id: "calendario", label: "Calendario", icon: CalendarDays },
  ];

  return (
    <ConfiguracionProvider configuracion={configuracion}>
    <div style={{ background: C.paper, minHeight: "100vh", color: C.ink }} className="w-full min-h-screen">
      <style>{`
        html, body, #root { min-height: 100%; margin: 0; }
        html, body { background: ${C.paper}; }
        *, *::before, *::after { box-sizing: border-box; }
        body { min-width: 320px; overflow-x: hidden; -webkit-text-size-adjust: 100%; }
        button, input, select, textarea { font: inherit; }
        .tabular-nums { font-variant-numeric: tabular-nums; }
        .app-header-inner, .app-main { width: min(100% - 2rem, 1152px); }
        .modal-caja { max-height: 90vh; max-height: 90dvh; }
        :focus-visible { outline: 2px solid ${C.pine}; outline-offset: 2px; }
        @media (max-width: 639px) {
          .app-header-inner, .app-main { width: min(100% - 1.5rem, 1152px); }
        }
        /* 16 px evita el zoom automático de Safari al enfocar un campo (iPhone y iPad) */
        @media (max-width: 639px), (pointer: coarse) {
          input:not([type="range"]):not([type="checkbox"]), select, textarea { font-size: 16px !important; }
        }
        @media (prefers-reduced-motion: reduce) {
          *, *::before, *::after { transition-duration: 0.01ms !important; animation-duration: 0.01ms !important; scroll-behavior: auto !important; }
        }
      `}</style>

      <header style={{ borderBottom: `1px solid ${C.rule}`, background: C.paper, paddingTop: "env(safe-area-inset-top)" }} className="sticky top-0 z-10">
        <div className="app-header-inner mx-auto px-5 py-4 max-sm:py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Marca />
            <h1 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-xl tracking-tight">Cuaderno</h1>
          </div>
          <div className="flex items-center gap-1">
          <nav aria-label="Principal" className="hidden sm:flex items-center gap-1">
            {NAV.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => irATab(id)}
                aria-current={tab === id ? "page" : undefined}
                style={{
                  color: tab === id ? C.white : C.inkSoft,
                  background: tab === id ? C.pine : "transparent",
                  fontFamily: "Inter, sans-serif",
                }}
                className="inline-flex items-center gap-1.5 rounded-control px-3 py-1.5 tactil:min-h-[44px] text-sm font-medium transition-colors hover:opacity-90"
              >
                <Icon size={15} /> {label}
              </button>
            ))}
          </nav>
          <button
            onClick={() => irATab("ajustes")}
            aria-label="Ajustes"
            aria-current={tab === "ajustes" ? "page" : undefined}
            title="Ajustes"
            style={{ color: tab === "ajustes" ? C.white : C.inkSoft, background: tab === "ajustes" ? C.pine : "transparent" }}
            className="inline-flex items-center justify-center rounded-control w-9 h-9 tactil:w-11 tactil:h-11 transition-colors hover:opacity-90"
          >
            <Settings size={17} />
          </button>
          </div>
        </div>
        <AvisoDatos
          estado={proteccion ? "normal" : estadoGuardado}
          saneado={proteccion ? null : saneado}
          hayDatos={materias.length + eventos.length > 0}
          onDescargar={descargarRespaldoAhora}
          onReintentar={intentarGuardar}
          onCerrarRecuperado={() => setEstadoGuardado("normal")}
          onCerrarSaneado={() => setSaneado(null)}
        />
      </header>

      <main className="app-main mx-auto px-5 py-8 max-sm:pt-6 max-sm:pb-40">
        <ErrorBoundary key={tab} onVolver={() => setTab("inicio")}>
          <div className="entrada">
          {!loaded ? (
            <p style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-sm">Cargando…</p>
          ) : proteccion ? (
            <RecuperacionDatos proteccion={proteccion} onReintentar={cargar} onSalir={salirDeProteccion} />
          ) : tab === "inicio" ? (
            <Dashboard materias={materias} eventos={eventos} irATab={irATab} irAMateria={irAMateria} irAFecha={irAFecha} irAAccion={irAAccion} onReemplazar={reemplazarDatos} onAlternarEvento={alternarEvento} />
          ) : tab === "ajustes" ? (
            <AjustesModule
              materias={materias} configuracion={configuracion} copiaEscala={copiaEscala}
              onAplicar={aplicarCambioDeEscala} onFormato={cambiarFormato} onDeshacer={deshacerCambioDeEscala}
            />
          ) : tab === "notas" ? (
            <NotasModule materias={materias} setMaterias={setMaterias} focoInicial={focoMateriaId} accionInicial={accion} />
          ) : (
            <CalendarioModule eventos={eventos} setEventos={setEventos} diaInicial={focoFecha} accionInicial={accion} />
          )}
          </div>
        </ErrorBoundary>
      </main>

      <nav
        aria-label="Navegación inferior"
        style={{ background: C.paper, borderTop: `1px solid ${C.rule}`, paddingBottom: "env(safe-area-inset-bottom)" }}
        className="sm:hidden fixed bottom-0 inset-x-0 z-20 grid grid-cols-3"
      >
        {NAV.map(({ id, label, icon: Icon }) => {
          const activo = tab === id;
          return (
            <button
              key={id}
              onClick={() => irATab(id)}
              aria-current={activo ? "page" : undefined}
              style={{ fontFamily: "Inter, sans-serif", color: activo ? C.pine : C.inkSoft }}
              className="flex flex-col items-center justify-center gap-0.5 min-h-[60px] text-xs font-medium"
            >
              <span style={{ background: activo ? C.pine : "transparent", color: activo ? C.white : C.inkSoft }} className="rounded-full px-5 py-1 transition-colors">
                <Icon size={20} />
              </span>
              {label}
            </button>
          );
        })}
      </nav>
    </div>
    </ConfiguracionProvider>
  );
}
