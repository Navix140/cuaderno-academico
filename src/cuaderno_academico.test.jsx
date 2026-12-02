import React from "react";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup, within } from "@testing-library/react";
import App from "./cuaderno_academico.jsx";

const CLAVE = "cuaderno-academico";
const guardado = () => JSON.parse(localStorage.getItem(CLAVE));
const nav = (nombre) => fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${nombre}$`) }));

async function abrirApp() {
  render(<App />);
  await screen.findByText("Bienvenido de vuelta");
}

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("arranque y datos guardados", () => {
  it("sin datos guardados muestra la materia de ejemplo", async () => {
    await abrirApp();
    expect(screen.getAllByText("Cálculo Integral").length).toBeGreaterThan(0);
  });

  it("con JSON dañado no falla y vuelve al ejemplo", async () => {
    localStorage.setItem(CLAVE, "{{{ no es json");
    await abrirApp();
    expect(screen.getAllByText("Cálculo Integral").length).toBeGreaterThan(0);
  });

  it("con forma inesperada (materias no es lista) usa el ejemplo", async () => {
    localStorage.setItem(CLAVE, JSON.stringify({ materias: "x", eventos: 5 }));
    await abrirApp();
    expect(screen.getAllByText("Cálculo Integral").length).toBeGreaterThan(0);
  });

  it("una lista vacía guardada se respeta y muestra el estado vacío", async () => {
    localStorage.setItem(CLAVE, JSON.stringify({ materias: [], eventos: [] }));
    await abrirApp();
    expect(screen.getByText("Aún no has creado ninguna materia.")).toBeTruthy();
    expect(screen.getByText("Todavía no tienes eventos programados.")).toBeTruthy();
  });

  it("recorta valores fuera de rango que vengan guardados", async () => {
    localStorage.setItem(CLAVE, JSON.stringify({
      materias: [{ id: "a", nombre: "Química", notaMinima: 3, evaluaciones: [{ id: "b", nombre: "P1", porcentaje: 50, nota: 99 }] }],
      eventos: [],
    }));
    await abrirApp();
    expect(screen.getByText("2.50")).toBeTruthy(); // 5.0 × 50%
  });
});

describe("notas", () => {
  it("crea una materia, agrega una evaluación y guarda en localStorage", async () => {
    await abrirApp();
    nav("Notas");
    fireEvent.click(screen.getByRole("button", { name: /Nueva materia/ }));
    fireEvent.change(screen.getByPlaceholderText(/Nombre de la materia/), { target: { value: "Física" } });
    fireEvent.click(screen.getByRole("button", { name: "Crear" }));

    expect(await screen.findByRole("heading", { name: "Física" })).toBeTruthy();
    expect(screen.getByText(/todavía no tiene evaluaciones/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Agregar evaluación/ }));
    expect(screen.getByLabelText("Nombre de la evaluación")).toBeTruthy();

    await waitFor(() => {
      const m = guardado().materias.find((x) => x.nombre === "Física");
      expect(m.evaluaciones).toHaveLength(1);
    });
  });

  it("no crea materias con nombre vacío", async () => {
    await abrirApp();
    nav("Notas");
    const antes = screen.queryAllByRole("heading", { level: 3 }).length;
    fireEvent.click(screen.getByRole("button", { name: /Nueva materia/ }));
    fireEvent.click(screen.getByRole("button", { name: "Crear" }));
    expect(screen.queryAllByRole("heading", { level: 3 }).length).toBe(antes);
  });

  it("al escribir una nota actualiza acumulada y estado", async () => {
    await abrirApp();
    nav("Notas");
    fireEvent.click(screen.getAllByText("Cálculo Integral")[0]);
    await screen.findByText("Volver a materias");
    const notas = screen.getAllByLabelText("Nota de la evaluación");
    fireEvent.change(notas[1], { target: { value: "4.5" } }); // Parcial 2 (30%)
    // 3.5×30% + 4.5×30% = 2.40
    expect(await screen.findAllByText("2.40")).toBeTruthy();
  });

  it("limita notas y porcentajes mientras se escriben", async () => {
    await abrirApp();
    nav("Notas");
    fireEvent.click(screen.getAllByText("Cálculo Integral")[0]);
    await screen.findByText("Volver a materias");
    const nota = screen.getAllByLabelText("Nota de la evaluación")[0];
    fireEvent.change(nota, { target: { value: "9" } });
    expect(nota.value).toBe("5");
    const pct = screen.getAllByLabelText("Porcentaje de la evaluación")[0];
    fireEvent.change(pct, { target: { value: "250" } });
    expect(pct.value).toBe("100");
  });

  it("avisa cuando la distribución supera el 100%", async () => {
    await abrirApp();
    nav("Notas");
    fireEvent.click(screen.getAllByText("Cálculo Integral")[0]);
    await screen.findByText("Volver a materias");
    fireEvent.change(screen.getAllByLabelText("Porcentaje de la evaluación")[2], { target: { value: "60" } });
    expect(await screen.findByText(/supera el 100%/)).toBeTruthy();
  });

  it("eliminar una materia pide un segundo clic", async () => {
    await abrirApp();
    nav("Notas");
    const borrar = screen.getByRole("button", { name: "Eliminar materia" });
    fireEvent.click(borrar);
    expect(screen.getByText("Clic de nuevo para eliminar.")).toBeTruthy();
    fireEvent.click(borrar);
    await waitFor(() => expect(screen.queryByText("Cálculo Integral")).toBeNull());
  });

  it("el simulador solo aparece con evaluaciones y no cambia las notas reales", async () => {
    await abrirApp();
    nav("Notas");
    fireEvent.click(screen.getAllByText("Cálculo Integral")[0]);
    await screen.findByText("Volver a materias");
    const antes = JSON.stringify(guardado());
    fireEvent.change(document.querySelector('input[type="range"]'), { target: { value: "5" } });
    expect(screen.getByText("Nota proyectada:")).toBeTruthy();
    expect(JSON.stringify(guardado())).toBe(antes);
  });
});

describe("calendario", () => {
  it("valida el título y luego crea el evento", async () => {
    await abrirApp();
    nav("Calendario");
    fireEvent.click(screen.getByRole("button", { name: /Nuevo evento/ }));
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    expect(screen.getByRole("alert").textContent).toBe("Escribe un título para el evento.");

    fireEvent.change(screen.getByPlaceholderText(/Parcial de Cálculo/), { target: { value: "Parcial de prueba" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Parcial de prueba")).toBeTruthy();
    await waitFor(() => expect(guardado().eventos.some((e) => e.titulo === "Parcial de prueba")).toBe(true));
  });

  it("elimina un evento tras confirmar", async () => {
    const hoy = new Date();
    const iso = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
    localStorage.setItem(CLAVE, JSON.stringify({ materias: [], eventos: [{ id: "e1", titulo: "Entrega X", fecha: iso, tipo: "Entrega", prioridad: "Alta" }] }));
    await abrirApp();
    nav("Calendario");
    expect(await screen.findByText("Entrega X")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Eliminar evento" }));
    fireEvent.click(screen.getByRole("button", { name: "Sí" }));
    await waitFor(() => expect(screen.queryByText("Entrega X")).toBeNull());
  });

  it("navega entre meses", async () => {
    await abrirApp();
    nav("Calendario");
    const titulo = () => screen.getByRole("heading", { level: 3, name: /\d{4}$/ }).textContent;
    const antes = titulo();
    fireEvent.click(screen.getByRole("button", { name: "Mes siguiente" }));
    expect(titulo()).not.toBe(antes);
  });
});

describe("pendientes conocidos (se activan al corregirlos)", () => {
  it.todo("el 'hoy' se actualiza al pasar la medianoche");
  it.todo("al borrar el campo de nota mínima no se guarda 0");
});
