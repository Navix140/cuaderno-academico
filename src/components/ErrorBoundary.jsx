import React from "react";
import { C } from "../tema.js";
import { BotonPrimario } from "./ui.jsx";

/* ============================================================
   APP
   ============================================================ */
export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hayError: false };
  }
  static getDerivedStateFromError() {
    return { hayError: true };
  }
  componentDidCatch(error) {
    console.error("Error en el cuaderno:", error);
  }
  render() {
    if (this.state.hayError) {
      return (
        <div role="alert" style={{ background: C.white, border: `1px solid ${C.rule}` }} className="rounded-sm p-6 flex flex-col gap-3 items-start">
          <h2 style={{ fontFamily: "'Source Serif 4', serif", color: C.ink }} className="text-xl">Algo salió mal al mostrar esta sección</h2>
          <p style={{ color: C.inkSoft, fontFamily: "Inter, sans-serif" }} className="text-sm">No se ha borrado ningún dato. Puedes volver al inicio e intentarlo de nuevo.</p>
          <BotonPrimario onClick={() => { this.setState({ hayError: false }); this.props.onVolver(); }}>Volver al inicio</BotonPrimario>
        </div>
      );
    }
    return this.props.children;
  }
}
