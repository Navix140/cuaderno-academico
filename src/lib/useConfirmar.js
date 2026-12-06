import { useEffect, useState } from "react";

// Doble clic para eliminar: el primer toque «arma» el botón y, si no se confirma
// en unos segundos, se desarma solo (en el teléfono no hay «mouse fuera» que lo apague).
export function useConfirmar(ms = 4000) {
  const [armado, setArmado] = useState(false);
  useEffect(() => {
    if (!armado) return undefined;
    const temporizador = setTimeout(() => setArmado(false), ms);
    return () => clearTimeout(temporizador);
  }, [armado, ms]);
  return [armado, setArmado];
}
