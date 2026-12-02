import { useEffect, useState } from "react";
import { isoLocal, msHastaMedianoche } from "./fechas.js";

// Devuelve la fecha de hoy (AAAA-MM-DD) y se actualiza sola al pasar la medianoche
// o al volver a la pestaña (los temporizadores se pausan en segundo plano).
export function useHoy() {
  const [hoy, setHoy] = useState(() => isoLocal(new Date()));

  useEffect(() => {
    let temporizador;
    const refrescar = () => setHoy(isoLocal(new Date()));
    const programar = () => {
      temporizador = setTimeout(() => {
        refrescar();
        programar();
      }, msHastaMedianoche());
    };
    programar();
    const alVolver = () => { if (document.visibilityState === "visible") refrescar(); };
    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("focus", refrescar);
    return () => {
      clearTimeout(temporizador);
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("focus", refrescar);
    };
  }, []);

  return hoy;
}
