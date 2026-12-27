import React, { useState } from "react";
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { Dialogo } from "./Dialogo.jsx";

afterEach(cleanup);

function PruebaDialogo({ children, onCloseExtra, ocultarBoton = false }) {
  const [abierto, setAbierto] = useState(false);
  const [contador, setContador] = useState(0);
  return (
    <div>
      {!ocultarBoton && <button type="button" onClick={() => setAbierto(true)}>Abrir</button>}
      <button type="button">Fuera</button>
      {abierto && (
        <Dialogo titulo="Prueba" onClose={() => { setAbierto(false); onCloseExtra?.(); }}>
          {typeof children === "function" ? children({ contador, setContador }) : children}
        </Dialogo>
      )}
    </div>
  );
}

describe("Dialogo: accesibilidad y gestión del foco", () => {
  it("al abrir mueve el foco dentro del diálogo y al cerrar con Escape lo devuelve al disparador", () => {
    render(
      <PruebaDialogo>
        <input aria-label="Nombre" />
        <button type="button">Aceptar</button>
      </PruebaDialogo>,
    );
    const abrir = screen.getByRole("button", { name: "Abrir" });
    abrir.focus();
    fireEvent.click(abrir);

    const dialogo = screen.getByRole("dialog", { name: "Prueba" });
    expect(dialogo.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Cerrar" }));

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(abrir);
  });

  it("Tab y Shift+Tab contienen el foco dentro del diálogo en ambos sentidos", () => {
    render(
      <PruebaDialogo>
        <input aria-label="Campo" />
        <button type="button">Guardar</button>
      </PruebaDialogo>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Abrir" }));

    const cerrar = screen.getByRole("button", { name: "Cerrar" });
    const campo = screen.getByLabelText("Campo");
    const guardar = screen.getByRole("button", { name: "Guardar" });

    // En el primero (Cerrar), Shift+Tab envuelve hacia el último (Guardar)
    cerrar.focus();
    const evShift = fireEvent.keyDown(cerrar, { key: "Tab", shiftKey: true });
    expect(evShift).toBe(false); // preventDefault() aplicado
    expect(document.activeElement).toBe(guardar);

    // En el último (Guardar), Tab envuelve hacia el primero (Cerrar)
    const evTab = fireEvent.keyDown(guardar, { key: "Tab" });
    expect(evTab).toBe(false);
    expect(document.activeElement).toBe(cerrar);

    // En un elemento intermedio (Campo), no interfiere con el comportamiento natural
    campo.focus();
    const evMedio = fireEvent.keyDown(campo, { key: "Tab" });
    expect(evMedio).toBe(true);
  });

  it("si el foco escapa fuera del diálogo, Tab lo recupera dentro", () => {
    render(
      <PruebaDialogo>
        <button type="button">Acción</button>
      </PruebaDialogo>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Abrir" }));
    const fuera = screen.getByRole("button", { name: "Fuera" });
    const cerrar = screen.getByRole("button", { name: "Cerrar" });
    const accion = screen.getByRole("button", { name: "Acción" });

    fuera.focus();
    fireEvent.keyDown(fuera, { key: "Tab" });
    expect(document.activeElement).toBe(cerrar);

    fuera.focus();
    fireEvent.keyDown(fuera, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(accion);
  });

  it("si no existen elementos enfocables, enfoca el contenedor del diálogo y retiene Tab/Shift+Tab", () => {
    render(
      <Dialogo titulo="Sin enfocables" onClose={vi.fn()}>
        <p>Solo texto informativo</p>
      </Dialogo>,
    );
    const dialogo = screen.getByRole("dialog", { name: "Sin enfocables" });
    // Se deshabilita también el botón Cerrar para simular ausencia total de elementos enfocables
    const cerrar = screen.getByRole("button", { name: "Cerrar" });
    cerrar.setAttribute("disabled", "true");

    const fuera = document.createElement("button");
    document.body.appendChild(fuera);
    fuera.focus();

    fireEvent.keyDown(fuera, { key: "Tab" });
    expect(document.activeElement).toBe(dialogo);

    fireEvent.keyDown(dialogo, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(dialogo);
    fuera.remove();
  });

  it("no pierde el foco al re-renderizar con un nuevo onClose mientras se escribe", () => {
    render(
      <PruebaDialogo>
        {({ contador, setContador }) => (
          <input aria-label="Texto" value={String(contador)} onChange={() => setContador((c) => c + 1)} />
        )}
      </PruebaDialogo>,
    );
    const abrir = screen.getByRole("button", { name: "Abrir" });
    abrir.focus();
    fireEvent.click(abrir);

    const input = screen.getByLabelText("Texto");
    input.focus();
    fireEvent.change(input, { target: { value: "1" } });
    expect(document.activeElement).toBe(input);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(document.activeElement).toBe(abrir);
  });

  it("respeta autoFocus en un campo hijo sin robarle el foco al abrir", () => {
    render(
      <PruebaDialogo>
        <input autoFocus aria-label="Auto" />
      </PruebaDialogo>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Abrir" }));
    expect(document.activeElement).toBe(screen.getByLabelText("Auto"));
  });

  it("al desmontar no falla si el disparador original fue eliminado del DOM", () => {
    const { rerender } = render(
      <div>
        <button type="button">Temporal</button>
      </div>,
    );
    const temporal = screen.getByRole("button", { name: "Temporal" });
    temporal.focus();
    rerender(
      <div>
        <button type="button">Temporal</button>
        <Dialogo titulo="Prueba" onClose={vi.fn()}>
          <p>Contenido</p>
        </Dialogo>
      </div>,
    );
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Cerrar" }));
    expect(() => rerender(<div />)).not.toThrow();
  });
});
