// La configuración del cuaderno (escala y formato) disponible para toda la interfaz.
// Es la única vía por la que los componentes conocen la escala: así no hay dos versiones de ella.
// No hay valor por defecto: un componente fuera del proveedor fallaría con un error claro en vez de
// mostrar notas con una escala que nadie eligió.
import { createContext, createElement, useContext, useMemo } from "react";
import { crearFormateador } from "./escala.js";

const construir = (configuracion) => ({
  configuracion,
  escala: configuracion.escala,
  formato: configuracion.formato,
  fmt: crearFormateador(configuracion),
});

export const ConfiguracionContext = createContext(null);

export function ConfiguracionProvider({ configuracion, children }) {
  const valor = useMemo(() => construir(configuracion), [configuracion]);
  return createElement(ConfiguracionContext.Provider, { value: valor }, children);
}

// { configuracion, escala, formato, fmt }
export function useConfiguracion() {
  const valor = useContext(ConfiguracionContext);
  if (valor === null) throw new Error("useConfiguracion debe usarse dentro de ConfiguracionProvider.");
  return valor;
}
