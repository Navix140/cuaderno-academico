import React from "react";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup, within } from "@testing-library/react";
import App from "./cuaderno_academico.jsx";

const CLAVE = "cuaderno-academico";
const guardado = () => JSON.parse(localStorage.getItem(CLAVE));
const nav = (nombre) => fireEvent.click(screen.getAllByRole("button", { name: new RegExp(`^${nombre}$`) })[0]);
const boton = (nombre) => screen.getAllByRole("button", { name: nombre })[0];

async function abrirApp() {
  render(<App />);
  await screen.findByText("Bienvenido de vuelta");
}

beforeEach(() => {
  localStorage.clear();
  window.scrollTo = () => {};
});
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
    fireEvent.click(boton(/Nueva materia/));
    fireEvent.change(screen.getByPlaceholderText(/Nombre de la materia/), { target: { value: "Física" } });
    fireEvent.click(screen.getByRole("button", { name: "Crear" }));

    expect(await screen.findByRole("heading", { name: "Física" })).toBeTruthy();
    expect(screen.getByText("Aquí empieza tu materia")).toBeTruthy();

    fireEvent.click(boton(/Agregar evaluación/));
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
    fireEvent.click(boton(/Nueva materia/));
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
    fireEvent.click(boton(/Nuevo evento/));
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

const isoDesplazado = (dias) => {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

describe("nota mínima", () => {
  it("al vaciar el campo no se guarda 0 y al salir vuelve al último valor válido", async () => {
    await abrirApp();
    nav("Notas");
    fireEvent.click(screen.getAllByText("Cálculo Integral")[0]);
    await screen.findByText("Volver a materias");
    const campo = screen.getByLabelText("Nota mínima para aprobar");
    fireEvent.change(campo, { target: { value: "" } });
    expect(campo.value).toBe("");
    expect(guardado().materias[0].notaMinima).toBe(3);
    fireEvent.blur(campo);
    expect(campo.value).toBe("3");
  });

  it("guarda un valor válido y recorta los que se pasan del rango", async () => {
    await abrirApp();
    nav("Notas");
    fireEvent.click(screen.getAllByText("Cálculo Integral")[0]);
    await screen.findByText("Volver a materias");
    const campo = screen.getByLabelText("Nota mínima para aprobar");
    fireEvent.change(campo, { target: { value: "3.5" } });
    await waitFor(() => expect(guardado().materias[0].notaMinima).toBe(3.5));
    fireEvent.change(campo, { target: { value: "9" } });
    expect(campo.value).toBe("5");
    await waitFor(() => expect(guardado().materias[0].notaMinima).toBe(5));
  });
});

describe("navegación", () => {
  it("la barra inferior (móvil) cambia de sección y marca la actual", async () => {
    await abrirApp();
    const barraInferior = screen.getByRole("navigation", { name: "Navegación inferior" });
    fireEvent.click(within(barraInferior).getByRole("button", { name: /^Notas$/ }));
    expect(await screen.findByRole("heading", { level: 2, name: "Notas" })).toBeTruthy();
    expect(within(barraInferior).getByRole("button", { name: /^Notas$/ }).getAttribute("aria-current")).toBe("page");
    expect(within(barraInferior).getByRole("button", { name: /^Inicio$/ }).getAttribute("aria-current")).toBeNull();
  });

  it("el botón flotante abre el formulario de nueva materia", async () => {
    await abrirApp();
    nav("Notas");
    const botones = screen.getAllByRole("button", { name: /Nueva materia/ });
    expect(botones.length).toBe(2); // cabecera (escritorio) + flotante (móvil)
    fireEvent.click(botones[1]);
    expect(screen.getByPlaceholderText(/Nombre de la materia/)).toBeTruthy();
  });
});

describe("calendario: panel del día y agenda", () => {
  const eventosDePrueba = () => ({
    materias: [],
    eventos: [
      { id: "p", titulo: "Evento pasado", fecha: isoDesplazado(-5), tipo: "Quiz", prioridad: "Baja" },
      { id: "h", titulo: "Evento de hoy", fecha: isoDesplazado(0), tipo: "Examen", prioridad: "Alta", hora: "08:00" },
      { id: "m", titulo: "Evento de mañana", fecha: isoDesplazado(1), tipo: "Taller", prioridad: "Media" },
    ],
  });

  it("el título del día va en minúscula salvo la primera letra (sin 'De')", async () => {
    localStorage.setItem(CLAVE, JSON.stringify(eventosDePrueba()));
    await abrirApp();
    nav("Calendario");
    const celda = screen.getAllByRole("button", { name: /^\d{1,2} de [a-z]+/ }).find((b) => b.getAttribute("aria-pressed") === "false" && b.style.opacity === "1");
    fireEvent.click(celda);
    const titulo = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent).join(" | ");
    expect(titulo).not.toMatch(/\bDe\b/);
    // jsdom no aplica CSS: esta guarda evita que vuelva la clase que ponía "De" en mayúscula
    expect(document.querySelector(".capitalize")).toBeNull();
  });

  it("el día de hoy se rotula 'Hoy' y muestra la fecha larga debajo", async () => {
    localStorage.setItem(CLAVE, JSON.stringify(eventosDePrueba()));
    await abrirApp();
    nav("Calendario");
    expect(screen.getByRole("heading", { level: 3, name: "Hoy" })).toBeTruthy();
    expect(screen.getByText("Evento de hoy")).toBeTruthy();
  });

  it("la agenda lista solo lo próximo, agrupado por día, y puede incluir los anteriores", async () => {
    localStorage.setItem(CLAVE, JSON.stringify(eventosDePrueba()));
    await abrirApp();
    nav("Calendario");
    fireEvent.click(screen.getByRole("button", { name: "Agenda" }));

    expect(screen.getByText("Evento de hoy")).toBeTruthy();
    expect(screen.getByText("Evento de mañana")).toBeTruthy();
    expect(screen.queryByText("Evento pasado")).toBeNull();
    expect(screen.getByRole("heading", { level: 3, name: "Hoy" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 3, name: "Mañana" })).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/Mostrar también los anteriores/));
    expect(screen.getByText("Evento pasado")).toBeTruthy();
  });

  it("la agenda permite eliminar con confirmación", async () => {
    localStorage.setItem(CLAVE, JSON.stringify(eventosDePrueba()));
    await abrirApp();
    nav("Calendario");
    fireEvent.click(screen.getByRole("button", { name: "Agenda" }));
    const itemMañana = screen.getByText("Evento de mañana").closest("div[style]").parentElement.parentElement;
    fireEvent.click(within(itemMañana).getByRole("button", { name: "Eliminar evento" }));
    fireEvent.click(within(itemMañana).getByRole("button", { name: "Sí" }));
    await waitFor(() => expect(screen.queryByText("Evento de mañana")).toBeNull());
    expect(guardado().eventos.some((e) => e.id === "m")).toBe(false);
  });

  it("la agenda vacía lo dice", async () => {
    localStorage.setItem(CLAVE, JSON.stringify({ materias: [], eventos: [] }));
    await abrirApp();
    nav("Calendario");
    fireEvent.click(screen.getByRole("button", { name: "Agenda" }));
    expect(screen.getByText("Todavía no tienes eventos programados.")).toBeTruthy();
  });
});

describe("estado «Aprobada»", () => {
  it("una materia con la nota mínima asegurada se marca Aprobada en la lista", async () => {
    localStorage.setItem(CLAVE, JSON.stringify({
      materias: [{ id: "x", nombre: "Inglés", notaMinima: 3, evaluaciones: [{ id: "a", nombre: "Oral", porcentaje: 70, nota: 4.5 }, { id: "b", nombre: "Final", porcentaje: 30, nota: "" }] }],
      eventos: [],
    }));
    await abrirApp();
    nav("Notas");
    expect(await screen.findByText("Aprobada")).toBeTruthy();
  });
});

describe("botón flotante", () => {
  it("vive directamente en <body> para que ningún contenedor animado cambie su posición fija", async () => {
    await abrirApp();
    nav("Notas");
    const fab = screen.getAllByRole("button", { name: /Nueva materia/ }).find((b) => b.className.includes("fixed"));
    expect(fab.parentElement).toBe(document.body);
  });
});

describe("pantalla de materia: panel de estado, medidor y barra", () => {
  const guardarMateria = (evaluaciones, notaMinima = 3) =>
    localStorage.setItem(CLAVE, JSON.stringify({ materias: [{ id: "m1", nombre: "Estadística", notaMinima, evaluaciones }], eventos: [] }));
  const ev = (id, nombre, porcentaje, nota = "") => ({ id, nombre, porcentaje, nota });
  const abrirMateria = async () => {
    await abrirApp();
    nav("Notas");
    fireEvent.click(screen.getAllByText("Estadística")[0]);
    await screen.findByText("Volver a materias");
  };

  it("muestra la nota necesaria en grande y un mensaje según el estado", async () => {
    guardarMateria([ev("a", "Quiz", 25, 1.5), ev("b", "Parcial", 25, 2), ev("c", "Proyecto", 50)]);
    await abrirMateria();
    expect(screen.getByText("Exigente, pero se puede")).toBeTruthy();
    expect(screen.getByText("4.25")).toBeTruthy();
    expect(screen.getByText(/necesitas en el 50% que falta para llegar a 3\.0/)).toBeTruthy();
  });

  it("aprobada: celebra y dice que lo que falta solo suma", async () => {
    guardarMateria([ev("a", "Oral", 70, 4.5), ev("b", "Final", 30)]);
    await abrirMateria();
    expect(screen.getByText("¡Ya aseguraste la nota mínima!")).toBeTruthy();
    expect(screen.getByText(/Lo que falta solo suma/)).toBeTruthy();
  });

  it("aprobar ya no es posible: lo dice con el máximo alcanzable y el simulador arranca en 5.0", async () => {
    guardarMateria([ev("a", "Parcial", 50, 0.5), ev("b", "Final", 50)]);
    await abrirMateria();
    expect(screen.getByText("Aprobar ya no es posible")).toBeTruthy();
    expect(screen.getByText(/llegarías a 2\.75/)).toBeTruthy();
    expect(screen.getByRole("slider", { name: /Nota que sacarías/ }).value).toBe("5");
  });

  it("materia vacía: invita a empezar y el botón agrega la primera evaluación", async () => {
    guardarMateria([]);
    await abrirMateria();
    expect(screen.getByText("Aquí empieza tu materia")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Agregar mi primera evaluación/ }));
    await waitFor(() => expect(guardado().materias[0].evaluaciones).toHaveLength(1));
  });

  it("el medidor arranca en la nota necesaria y proyecta el resultado al moverlo", async () => {
    guardarMateria([ev("a", "P1", 30, 3.5), ev("b", "P2", 30), ev("c", "Final", 40)]);
    await abrirMateria();
    const medidor = screen.getByRole("slider", { name: /Nota que sacarías en el 70% restante/ });
    expect(medidor.value).toBe("2.8"); // necesitas 2.79
    fireEvent.change(medidor, { target: { value: "5" } });
    const proyeccion = () => screen.getByText("Nota proyectada:").parentElement.textContent;
    await waitFor(() => expect(proyeccion()).toContain("4.55")); // 1.05 + 5 × 70%
    expect(proyeccion()).toContain("aprobarías");
    fireEvent.change(medidor, { target: { value: "1" } });
    await waitFor(() => expect(proyeccion()).toContain("te faltarían")); // 1.05 + 1 × 70% = 1.75
  });

  it("la barra de evaluaciones tiene una columna accesible por evaluación y al tocarla lleva a su nota", async () => {
    guardarMateria([ev("a", "Quiz", 40, 4), ev("b", "Proyecto", 60)]);
    await abrirMateria();
    const columna = screen.getByRole("button", { name: /Proyecto: 60% del total, sin nota todavía/ });
    expect(screen.getByRole("button", { name: /Quiz: 40% del total, nota 4/ })).toBeTruthy();
    fireEvent.click(columna);
    const campoNota = document.getElementById("eval-b-nota");
    expect(document.activeElement).toBe(campoNota);
  });

  it("avisa lo que queda sin repartir y no dibuja evaluaciones de 0%", async () => {
    guardarMateria([ev("a", "Quiz", 30, 3), ev("b", "Vacía", 0)]);
    await abrirMateria();
    expect(screen.getByText("Sin repartir")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Vacía: 0%/ })).toBeNull();
  });
});
