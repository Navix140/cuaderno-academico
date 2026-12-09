import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup, within } from "@testing-library/react";
import App from "./cuaderno_academico.jsx";
import { MESES, fmtFechaLarga } from "./lib/fechas.js";
import { leerArchivoTexto } from "./lib/descarga.js";
import { LIMITE_BYTES } from "./lib/respaldo.js";

const CLAVE = "cuaderno-academico";
const guardado = () => JSON.parse(localStorage.getItem(CLAVE));
const nav = (nombre) => fireEvent.click(screen.getAllByRole("button", { name: new RegExp(`^${nombre}$`) })[0]);
const boton = (nombre) => screen.getAllByRole("button", { name: nombre })[0];

async function abrirApp() {
  render(<App />);
  await screen.findByRole("heading", { level: 2, name: /^(Buenos días|Buenas tardes|Buenas noches)$/ });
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
    // la nota 99 se recorta a 5.0 → acumulada 2.50 → para llegar a 3.0 necesitas 1.00 en el 50% restante
    expect(screen.getByText("1.00")).toBeTruthy();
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

    // el título aparece en la etiqueta del día y en el panel del día
    expect((await screen.findAllByText("Parcial de prueba")).length).toBeGreaterThanOrEqual(1);
    await waitFor(() => expect(guardado().eventos.some((e) => e.titulo === "Parcial de prueba")).toBe(true));
  });

  it("elimina un evento tras confirmar", async () => {
    const hoy = new Date();
    const iso = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
    localStorage.setItem(CLAVE, JSON.stringify({ materias: [], eventos: [{ id: "e1", titulo: "Entrega X", fecha: iso, tipo: "Entrega", prioridad: "Alta" }] }));
    await abrirApp();
    nav("Calendario");
    expect((await screen.findAllByText("Entrega X")).length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByRole("button", { name: "Eliminar evento" }));
    fireEvent.click(screen.getByRole("button", { name: "Sí" }));
    await waitFor(() => expect(screen.queryAllByText("Entrega X")).toHaveLength(0));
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
    const celda = screen.getAllByRole("button", { name: /^\d{1,2} de [a-z]+/ }).find((b) => b.getAttribute("aria-pressed") === "false" && b.parentElement.style.opacity === "1");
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
    expect(screen.getAllByText("Evento de hoy").length).toBeGreaterThanOrEqual(2); // etiqueta del día + panel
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

describe("Inicio: hoy y esta semana, materias y acciones rápidas", () => {
  const evento = (id, titulo, dias, extra = {}) => ({ id, titulo, fecha: isoDesplazado(dias), tipo: "Examen", prioridad: "Alta", descripcion: "", ...extra });
  const guardarTodo = (materias, eventos) => localStorage.setItem(CLAVE, JSON.stringify({ materias, eventos }));
  const materia = (id, nombre, evaluaciones) => ({ id, nombre, notaMinima: 3, evaluaciones });
  const ev = (id, porcentaje, nota = "") => ({ id, nombre: id, porcentaje, nota });

  it("el saludo depende de la hora y resume lo que tienes hoy", async () => {
    guardarTodo([], [evento("a", "Parcial de Cálculo", 0, { hora: "14:00" }), evento("b", "Taller", 2)]);
    await abrirApp();
    expect(screen.getByText("Hoy tienes 1 actividad y 1 más en los próximos días.")).toBeTruthy();
  });

  it("la semana agrupa por día y rotula Hoy / Mañana / En N días", async () => {
    guardarTodo([], [evento("a", "Parcial de Cálculo", 0, { hora: "14:00" }), evento("b", "Quiz de Estadística", 1), evento("c", "Presentación", 4)]);
    await abrirApp();
    const semana = within(screen.getByRole("region", { name: "Hoy y esta semana" }));
    expect(semana.getByText("Parcial de Cálculo")).toBeTruthy();
    expect(semana.getByText("Hoy")).toBeTruthy();
    expect(semana.getByText("Mañana")).toBeTruthy();
    expect(semana.getByText("En 4 días")).toBeTruthy();
  });

  it("solo muestra los próximos 7 días; si no hay nada, dice «Semana tranquila» y ofrece lo siguiente", async () => {
    guardarTodo([], [evento("lejos", "Final de Estadística", 20), evento("pasado", "Evento viejo", -3)]);
    await abrirApp();
    const semana = within(screen.getByRole("region", { name: "Hoy y esta semana" }));
    expect(semana.getByText("Semana tranquila")).toBeTruthy();
    expect(semana.getByText("Final de Estadística")).toBeTruthy();
    expect(semana.queryByText("Evento viejo")).toBeNull();
    expect(screen.getByText(/Semana tranquila: no tienes actividades en los próximos 7 días\./)).toBeTruthy();
  });

  it("tocar un evento abre el calendario en ese día", async () => {
    guardarTodo([], [evento("a", "Entrega de Ética", 2)]);
    await abrirApp();
    fireEvent.click(within(screen.getByRole("region", { name: "Hoy y esta semana" })).getByText("Entrega de Ética"));
    expect(await screen.findByRole("heading", { level: 2, name: "Calendario" })).toBeTruthy();
    expect(screen.getAllByText("Entrega de Ética").length).toBeGreaterThan(0);
  });

  it("las materias van por orden de atención y las vacías al final", async () => {
    guardarTodo([
      materia("v", "Materia vacía", []),
      materia("b", "Materia bien", [ev("x", 30, 3.5), ev("y", 30), ev("z", 40)]),
      materia("i", "Materia imposible", [ev("x", 50, 0.5), ev("y", 50)]),
    ], []);
    await abrirApp();
    const esperado = ["Materia imposible", "Materia bien", "Materia vacía"];
    const nombres = within(screen.getByRole("region", { name: "Mis materias" })).getAllByRole("button")
      .map((b) => esperado.find((n) => b.textContent.startsWith(n))).filter(Boolean);
    expect(nombres).toEqual(esperado);
  });

  it("cada materia muestra su dato clave (necesitas / máximo / acumulada)", async () => {
    guardarTodo([materia("b", "Cálculo", [ev("x", 30, 3.5), ev("y", 30), ev("z", 40)])], []);
    await abrirApp();
    const panel = within(screen.getByRole("region", { name: "Mis materias" }));
    expect(panel.getByText("Necesitas")).toBeTruthy();
    expect(panel.getByText("2.79")).toBeTruthy();
    expect(panel.getByText("Evaluado 30%")).toBeTruthy();
  });

  it("«Nuevo evento» desde Inicio abre directamente el formulario en el calendario", async () => {
    await abrirApp();
    fireEvent.click(screen.getByRole("button", { name: /^Nuevo evento$/ }));
    expect(await screen.findByPlaceholderText(/Parcial de Cálculo/)).toBeTruthy();
  });

  it("«Nueva materia» desde Inicio abre directamente el formulario de Notas", async () => {
    await abrirApp();
    fireEvent.click(screen.getByRole("button", { name: /^Nueva materia$/ }));
    expect(await screen.findByPlaceholderText(/Nombre de la materia/)).toBeTruthy();
  });

  it("la acción rápida no se repite al volver a la sección con el menú", async () => {
    await abrirApp();
    fireEvent.click(screen.getByRole("button", { name: /^Nuevo evento$/ }));
    await screen.findByPlaceholderText(/Parcial de Cálculo/);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    nav("Inicio");
    nav("Calendario");
    expect(screen.queryByPlaceholderText(/Parcial de Cálculo/)).toBeNull();
  });

  it("la primera vez la guía va arriba y abierta; con datos queda abajo y cerrada", async () => {
    guardarTodo([], []);
    await abrirApp();
    expect(screen.getByRole("button", { name: /Cómo usar tu cuaderno/ }).getAttribute("aria-expanded")).toBe("true");
    cleanup();
    guardarTodo([materia("a", "Física", [ev("x", 100)])], []);
    await abrirApp();
    expect(screen.getByRole("button", { name: /Cómo usar tu cuaderno/ }).getAttribute("aria-expanded")).toBe("false");
  });

  it("sin materias ni eventos ofrece crear la primera de cada una", async () => {
    guardarTodo([], []);
    await abrirApp();
    expect(screen.getByText("Todo listo para empezar el semestre.")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Crear mi primera materia/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Agregar mi primer evento/ })).toBeTruthy();
  });
});

describe("formulario de evento: estable y accesible", () => {
  it("al abrirlo desde Inicio vive en <body> y es un diálogo (no se deforma con la animación de entrada)", async () => {
    await abrirApp();
    fireEvent.click(screen.getByRole("button", { name: /^Nuevo evento$/ }));
    const dialogo = await screen.findByRole("dialog", { name: "Nuevo evento" });
    expect(dialogo.getAttribute("aria-modal")).toBe("true");
    expect(dialogo.parentElement.parentElement).toBe(document.body); // capa oscura → cuerpo
  });

  it("ningún elemento fijo (botón flotante, formulario) queda dentro de la sección animada", async () => {
    await abrirApp();
    fireEvent.click(screen.getByRole("button", { name: /^Nuevo evento$/ }));
    await screen.findByRole("dialog");
    expect(document.querySelectorAll(".entrada .fixed").length).toBe(0);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(document.querySelectorAll(".entrada .fixed").length).toBe(0);
  });

  it("Escape lo cierra sin guardar nada", async () => {
    await abrirApp();
    nav("Calendario");
    fireEvent.click(boton(/Nuevo evento/));
    await screen.findByRole("dialog");
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(guardado().eventos).toEqual([]);
  });
});

describe("calendario (mes): etiquetas, botón «+» y leyenda", () => {
  const hoyIso = () => isoDesplazado(0);
  const evento = (id, titulo, extra = {}) => ({ id, titulo, fecha: hoyIso(), tipo: "Examen", prioridad: "Alta", descripcion: "", ...extra });
  const guardar = (eventos) => localStorage.setItem(CLAVE, JSON.stringify({ materias: [], eventos }));
  const celdaDeHoy = () => screen.getByRole("button", { name: new RegExp(`^${fmtFechaLarga(hoyIso())}`) });

  it("cada día muestra etiquetas con el título, ordenadas por hora, y cuenta las que no caben", async () => {
    guardar([
      evento("a", "Taller de tarde", { hora: "16:00" }), evento("b", "Parcial de mañana", { hora: "08:00" }),
      evento("c", "Quiz", { hora: "10:00" }), evento("d", "Entrega", { hora: "18:00" }), evento("e", "Otro", { hora: "19:00" }),
    ]);
    await abrirApp();
    nav("Calendario");
    const celda = within(celdaDeHoy());
    expect(celda.getByText("Parcial de mañana").title).toBe("08:00 · Parcial de mañana"); // la hora va en el tooltip
    expect(celda.getByText("Quiz")).toBeTruthy();
    expect(celda.queryByText("Taller de tarde")).toBeNull(); // no cabe: se resume
    expect(celda.getByText("+3 más")).toBeTruthy();
    expect(celdaDeHoy().getAttribute("aria-label")).toContain("5 eventos");
  });

  it("si solo sobra un evento se muestra completo en lugar de «+1 más»", async () => {
    guardar([evento("a", "Uno", { hora: "08:00" }), evento("b", "Dos", { hora: "09:00" }), evento("c", "Tres", { hora: "10:00" })]);
    await abrirApp();
    nav("Calendario");
    const celda = within(celdaDeHoy());
    expect(celda.getByText("Tres")).toBeTruthy();
    expect(celda.queryByText(/más$/)).toBeNull();
  });

  it("el «+» de un día abre el formulario ya con esa fecha", async () => {
    await abrirApp();
    nav("Calendario");
    fireEvent.click(screen.getByRole("button", { name: `Agregar evento el ${fmtFechaLarga(hoyIso())}` }));
    expect(await screen.findByRole("dialog", { name: "Nuevo evento" })).toBeTruthy();
    expect(screen.getByDisplayValue(hoyIso())).toBeTruthy();
  });

  it("el «+» no selecciona otro día por accidente ni deja eventos a medias", async () => {
    await abrirApp();
    nav("Calendario");
    fireEvent.click(screen.getByRole("button", { name: `Agregar evento el ${fmtFechaLarga(hoyIso())}` }));
    fireEvent.click(await screen.findByRole("button", { name: "Cancelar" }));
    expect(guardado().eventos).toEqual([]);
  });

  it("muestra la leyenda de prioridades", async () => {
    await abrirApp();
    nav("Calendario");
    expect(screen.getByText("Prioridad:")).toBeTruthy();
    for (const p of ["Alta", "Media", "Baja"]) expect(screen.getAllByText(p).length).toBeGreaterThan(0);
  });

  it("hoy se marca con un círculo de color en el número", async () => {
    await abrirApp();
    nav("Calendario");
    const numero = celdaDeHoy().querySelector("span");
    expect(numero.className).toContain("rounded-full");
    expect(numero.style.background).not.toBe("transparent");
  });
});

describe("estados vacíos, eliminar con doble clic y detalles", () => {
  const abrirDetalle = async (evaluaciones) => {
    localStorage.setItem(CLAVE, JSON.stringify({ materias: [{ id: "m1", nombre: "Física", notaMinima: 3, evaluaciones }], eventos: [] }));
    await abrirApp();
    nav("Notas");
    fireEvent.click(screen.getAllByText("Física")[0]);
    await screen.findByText("Volver a materias");
  };

  it("sin materias: ilustración decorativa, mensaje y botón que abre el formulario", async () => {
    localStorage.setItem(CLAVE, JSON.stringify({ materias: [], eventos: [] }));
    await abrirApp();
    nav("Notas");
    expect(screen.getByText("Tu cuaderno está listo")).toBeTruthy();
    expect(document.querySelector('svg[aria-hidden="true"][viewBox="0 0 160 120"]')).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Crear mi primera materia/ }));
    expect(await screen.findByPlaceholderText(/Nombre de la materia/)).toBeTruthy();
  });

  it("la agenda vacía tiene su ilustración y su mensaje", async () => {
    localStorage.setItem(CLAVE, JSON.stringify({ materias: [], eventos: [] }));
    await abrirApp();
    nav("Calendario");
    fireEvent.click(screen.getByRole("button", { name: "Agenda" }));
    expect(screen.getByText("Tu agenda está libre")).toBeTruthy();
    expect(screen.getByText("Todavía no tienes eventos programados.")).toBeTruthy();
  });

  it("eliminar una evaluación pide el segundo toque y el primero solo la «arma»", async () => {
    await abrirDetalle([{ id: "a", nombre: "Parcial", porcentaje: 50, nota: 4 }, { id: "b", nombre: "Final", porcentaje: 50, nota: "" }]);
    const borrar = screen.getAllByRole("button", { name: "Eliminar evaluación" })[0];
    fireEvent.click(borrar);
    expect(screen.getAllByLabelText("Nombre de la evaluación")).toHaveLength(2); // todavía están las dos
    const confirmar = screen.getByRole("button", { name: /Toca de nuevo para eliminar/ });
    fireEvent.click(confirmar);
    await waitFor(() => expect(screen.getAllByLabelText("Nombre de la evaluación")).toHaveLength(1));
    expect(guardado().materias[0].evaluaciones.map((e) => e.id)).toEqual(["b"]);
  });

  it("al agregar una evaluación, su nombre queda enfocado y seleccionado para escribir encima", async () => {
    await abrirDetalle([{ id: "a", nombre: "Parcial", porcentaje: 50, nota: "" }]);
    fireEvent.click(boton(/Agregar evaluación/));
    await waitFor(() => expect(screen.getAllByLabelText("Nombre de la evaluación")).toHaveLength(2));
    const enfocado = document.activeElement;
    expect(enfocado.getAttribute("aria-label")).toBe("Nombre de la evaluación");
    expect(enfocado.value).toBe("Nueva evaluación");
    expect(enfocado.closest("[data-fila]").classList.contains("destacada")).toBe(true);
  });

  it("al guardar un evento en otro mes, el calendario se mueve a su fecha", async () => {
    await abrirApp();
    nav("Calendario");
    const lejos = new Date(); lejos.setMonth(lejos.getMonth() + 2, 15);
    const iso = `${lejos.getFullYear()}-${String(lejos.getMonth() + 1).padStart(2, "0")}-15`;
    fireEvent.click(boton(/Nuevo evento/));
    fireEvent.change(screen.getByPlaceholderText(/Parcial de Cálculo/), { target: { value: "Evento lejano" } });
    fireEvent.change(screen.getByDisplayValue(isoDesplazado(0)), { target: { value: iso } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    expect(await screen.findByRole("heading", { level: 3, name: `${MESES[lejos.getMonth()]} ${lejos.getFullYear()}` })).toBeTruthy();
    expect(screen.getAllByText("Evento lejano").length).toBeGreaterThan(0);
  });
});

describe("respaldo: descargar e importar", () => {
  let descargas;
  beforeEach(() => {
    descargas = [];
    window.URL.createObjectURL = (blob) => { descargas.push({ blob }); return "blob:prueba"; };
    window.URL.revokeObjectURL = () => {};
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function () { descargas[descargas.length - 1].nombre = this.download; });
  });
  afterEach(() => { vi.restoreAllMocks(); delete window.URL.createObjectURL; delete window.URL.revokeObjectURL; });

  const panel = () => within(screen.getByRole("region", { name: "Respaldo de tus datos" }));
  const materia = (id, nombre) => ({ id, nombre, notaMinima: 3, evaluaciones: [{ id: `${id}-e`, nombre: "Parcial", porcentaje: 100, nota: 4 }] });
  const evento = (id, titulo) => ({ id, titulo, fecha: "2026-12-20", hora: "", tipo: "Examen", prioridad: "Alta", descripcion: "" });
  const archivo = (contenido, nombre = "respaldo.json") => new File([typeof contenido === "string" ? contenido : JSON.stringify(contenido)], nombre, { type: "application/json" });
  const elegir = (f) => fireEvent.change(screen.getByLabelText("Archivo de respaldo"), { target: { files: [f] } });
  const guardarTodo = (materias, eventos) => localStorage.setItem(CLAVE, JSON.stringify({ materias, eventos }));

  it("muestra la tarjeta con el estado «aún no has hecho un respaldo» cuando hay datos", async () => {
    await abrirApp();
    expect(panel().getByText("Aún no has hecho un respaldo.")).toBeTruthy();
    expect(panel().getByRole("button", { name: /Descargar respaldo/ }).disabled).toBe(false);
  });

  it("sin datos no se puede descargar, y recuerda que se puede importar", async () => {
    guardarTodo([], []);
    await abrirApp();
    expect(panel().getByRole("button", { name: /Descargar respaldo/ }).disabled).toBe(true);
    expect(panel().getByText(/¿Ya tienes un respaldo\? Impórtalo aquí\./)).toBeTruthy();
  });

  it("descargar genera un archivo con nombre fechado y todos los datos, y lo recuerda", async () => {
    guardarTodo([materia("m1", "Física"), materia("m2", "Química")], [evento("e1", "Parcial")]);
    await abrirApp();
    fireEvent.click(panel().getByRole("button", { name: /Descargar respaldo/ }));
    expect(descargas).toHaveLength(1);
    expect(descargas[0].nombre).toMatch(/^cuaderno-respaldo-\d{4}-\d{2}-\d{2}\.json$/);
    const contenido = JSON.parse(await leerArchivoTexto(descargas[0].blob));
    expect(contenido).toMatchObject({ aplicacion: "cuaderno-academico", version: 1 });
    expect(contenido.materias.map((m) => m.nombre)).toEqual(["Física", "Química"]);
    expect(contenido.eventos).toHaveLength(1);
    expect(panel().getByText("Último respaldo: hoy.")).toBeTruthy();
    expect(panel().getByText(/Respaldo descargado con 2 materias y 1 evento/)).toBeTruthy();
    expect(localStorage.getItem("cuaderno-academico-respaldo")).toContain("fecha");
  });

  it("importar muestra una vista previa y solo reemplaza al confirmar", async () => {
    guardarTodo([materia("v", "Materia vieja")], []);
    await abrirApp();
    elegir(archivo({ aplicacion: "cuaderno-academico", version: 1, exportadoEn: "2026-12-01T10:00:00Z", materias: [materia("a", "Nueva A"), materia("b", "Nueva B")], eventos: [evento("e", "Examen final"), evento("f", "Entrega")] }, "mi-copia.json"));
    const dialogo = await screen.findByRole("dialog", { name: "Importar respaldo" });
    expect(within(dialogo).getByText("mi-copia.json")).toBeTruthy();
    expect(within(dialogo).getByText("2 materias y 2 eventos")).toBeTruthy();
    expect(within(dialogo).getByText(/Exportado el 1 de diciembre de 2026/)).toBeTruthy();
    expect(within(dialogo).getByText(/reemplazará/)).toBeTruthy();
    expect(guardado().materias[0].nombre).toBe("Materia vieja"); // todavía no cambia nada

    fireEvent.click(within(dialogo).getByRole("button", { name: "Reemplazar mis datos" }));
    expect(await panel().findByText("Listo: se importaron 2 materias y 2 eventos.")).toBeTruthy();
    await waitFor(() => expect(guardado().materias.map((m) => m.nombre)).toEqual(["Nueva A", "Nueva B"]));
    expect(guardado().eventos).toHaveLength(2);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("region", { name: "Mis materias" }).textContent).toContain("Nueva A");
  });

  it("cancelar o Escape no cambian nada", async () => {
    guardarTodo([materia("v", "Materia vieja")], []);
    await abrirApp();
    elegir(archivo({ materias: [materia("a", "Otra")], eventos: [] }));
    fireEvent.click(await screen.findByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    elegir(archivo({ materias: [materia("a", "Otra")], eventos: [] }));
    await screen.findByRole("dialog");
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(guardado().materias.map((m) => m.nombre)).toEqual(["Materia vieja"]);
  });

  it("un archivo que no sirve muestra el motivo y no toca los datos", async () => {
    guardarTodo([materia("v", "Materia vieja")], []);
    await abrirApp();
    for (const [contenido, motivo] of [
      ["esto no es json {", /no se pudo leer como JSON/],
      [{ aplicacion: "otra-app", materias: [] }, /no es un respaldo de este cuaderno/],
      [{ version: 7, materias: [] }, /versión más nueva/],
      [{ materias: [null, 1], eventos: [{}] }, /no contiene materias ni eventos válidos/],
    ]) {
      elegir(archivo(contenido));
      expect((await screen.findByRole("alert")).textContent).toMatch(motivo);
      expect(screen.queryByRole("dialog")).toBeNull();
    }
    expect(guardado().materias.map((m) => m.nombre)).toEqual(["Materia vieja"]);
  });

  it("rechaza archivos demasiado grandes sin leerlos", async () => {
    await abrirApp();
    const grande = archivo("{}");
    Object.defineProperty(grande, "size", { value: LIMITE_BYTES + 1 });
    elegir(grande);
    expect((await screen.findByRole("alert")).textContent).toContain("demasiado grande");
  });

  it("avisa cuántos elementos inválidos se omitieron", async () => {
    guardarTodo([], []);
    await abrirApp();
    elegir(archivo({ materias: [materia("a", "Buena"), null, { x: 1 }], eventos: [evento("e", "Bueno"), { titulo: "sin fecha" }] }));
    const dialogo = await screen.findByRole("dialog");
    expect(within(dialogo).getByText(/Se omitieron 3 elementos que no eran válidos/)).toBeTruthy();
    expect(within(dialogo).getByText(/todavía está vacío/)).toBeTruthy();
    expect(within(dialogo).getByRole("button", { name: "Importar" })).toBeTruthy();
  });

  it("ida y vuelta: lo descargado se puede importar tal cual en un cuaderno vacío", async () => {
    guardarTodo([materia("m1", "Física")], [evento("e1", "Parcial")]);
    await abrirApp();
    fireEvent.click(panel().getByRole("button", { name: /Descargar respaldo/ }));
    const texto = await leerArchivoTexto(descargas[0].blob);
    cleanup();
    localStorage.clear();
    guardarTodo([], []);
    await abrirApp();
    elegir(archivo(texto, descargas[0].nombre));
    fireEvent.click(await screen.findByRole("button", { name: "Importar" }));
    await waitFor(() => expect(guardado().materias.map((m) => m.nombre)).toEqual(["Física"]));
    expect(guardado().eventos.map((e) => e.titulo)).toEqual(["Parcial"]);
  });

  it("después de importar se puede volver a los datos anteriores (con doble clic)", async () => {
    guardarTodo([materia("v", "Materia vieja")], [evento("ev", "Evento viejo")]);
    await abrirApp();
    elegir(archivo({ materias: [materia("a", "Importada")], eventos: [] }));
    fireEvent.click(await screen.findByRole("button", { name: "Reemplazar mis datos" }));
    await waitFor(() => expect(guardado().materias[0].nombre).toBe("Importada"));
    expect(panel().getByText(/Antes de importar tenías 1 materia y 1 evento/)).toBeTruthy();

    fireEvent.click(panel().getByRole("button", { name: /Volver a esos datos/ }));
    expect(guardado().materias[0].nombre).toBe("Importada"); // el primer toque solo arma el botón
    fireEvent.click(panel().getByRole("button", { name: /Toca de nuevo para restaurar/ }));
    await waitFor(() => expect(guardado().materias[0].nombre).toBe("Materia vieja"));
    expect(guardado().eventos[0].titulo).toBe("Evento viejo");
    expect(panel().queryByRole("button", { name: /Volver a esos datos/ })).toBeNull();
  });
});

describe("eventos completados", () => {
  const ev = (id, titulo, dias, extra = {}) => ({ id, titulo, fecha: isoDesplazado(dias), tipo: "Examen", prioridad: "Alta", descripcion: "", hora: "", ...extra });
  const guardarEventos = (eventos) => localStorage.setItem(CLAVE, JSON.stringify({ materias: [], eventos }));
  const casilla = (titulo, dentro = screen) => dentro.getByRole("checkbox", { name: `Marcar como completado: ${titulo}` });

  it("en el panel del día se marca y desmarca; se tacha, se guarda y se puede deshacer", async () => {
    guardarEventos([ev("a", "Parcial de Cálculo", 0)]);
    await abrirApp();
    nav("Calendario");
    const panel = within(screen.getByRole("heading", { level: 3, name: "Hoy" }).parentElement);
    expect(casilla("Parcial de Cálculo", panel).getAttribute("aria-checked")).toBe("false");
    fireEvent.click(casilla("Parcial de Cálculo", panel));
    expect(casilla("Parcial de Cálculo", panel).getAttribute("aria-checked")).toBe("true");
    expect(panel.getByText("Parcial de Cálculo").className).toContain("line-through");
    await waitFor(() => expect(guardado().eventos[0].completado).toBe(true));
    fireEvent.click(casilla("Parcial de Cálculo", panel));
    await waitFor(() => expect(guardado().eventos[0].completado).toBe(false));
    expect(panel.getByText("Parcial de Cálculo").className).not.toContain("line-through");
  });

  it("la etiqueta del día en la cuadrícula también se ve tachada", async () => {
    guardarEventos([ev("a", "Taller", 0, { completado: true }), ev("b", "Quiz", 0)]);
    await abrirApp();
    nav("Calendario");
    const celda = within(screen.getByRole("button", { name: new RegExp(`^${fmtFechaLarga(isoDesplazado(0))}`) }));
    expect(celda.getByText("Taller").className).toContain("line-through");
    expect(celda.getByText("Quiz").className).not.toContain("line-through");
  });

  it("se puede completar desde Inicio sin entrar al calendario; el resumen y el contador cambian", async () => {
    guardarEventos([ev("a", "Entrega de Ética", 0), ev("b", "Quiz", 2)]);
    await abrirApp();
    expect(screen.getByText("Hoy tienes 1 actividad y 1 más en los próximos días.")).toBeTruthy();
    const semana = within(screen.getByRole("region", { name: "Hoy y esta semana" }));
    expect(semana.getByLabelText("2 pendientes")).toBeTruthy();
    fireEvent.click(casilla("Entrega de Ética", semana));
    expect(await screen.findByText("¡Hoy ya cumpliste todo! Más adelante tienes 1 actividad esta semana.")).toBeTruthy();
    expect(semana.getByLabelText("1 pendientes")).toBeTruthy();
    expect(semana.getByText("Entrega de Ética").className).toContain("line-through"); // sigue visible, atenuado
    await waitFor(() => expect(guardado().eventos.find((e) => e.id === "a").completado).toBe(true));
    expect(screen.getByRole("heading", { level: 2 })).toBeTruthy(); // no cambió de pantalla
  });

  it("al completar todo lo de la semana, dice que estás al día", async () => {
    guardarEventos([ev("a", "Único", 3)]);
    await abrirApp();
    fireEvent.click(casilla("Único"));
    expect(await screen.findByText("¡Estás al día! Completaste todo lo de esta semana.")).toBeTruthy();
  });

  it("tocar el título de un evento (no la casilla) sigue abriendo el calendario", async () => {
    guardarEventos([ev("a", "Entrega de Ética", 2)]);
    await abrirApp();
    fireEvent.click(within(screen.getByRole("region", { name: "Hoy y esta semana" })).getByText("Entrega de Ética"));
    expect(await screen.findByRole("heading", { level: 2, name: "Calendario" })).toBeTruthy();
  });

  it("también funciona en la vista Agenda", async () => {
    guardarEventos([ev("a", "Presentación", 1)]);
    await abrirApp();
    nav("Calendario");
    fireEvent.click(screen.getByRole("button", { name: "Agenda" }));
    fireEvent.click(casilla("Presentación"));
    await waitFor(() => expect(guardado().eventos[0].completado).toBe(true));
    expect(casilla("Presentación").getAttribute("aria-checked")).toBe("true");
  });

  it("un evento nuevo nace pendiente y editarlo no lo desmarca", async () => {
    guardarEventos([ev("a", "Hecho", 0, { completado: true })]);
    await abrirApp();
    nav("Calendario");
    fireEvent.click(boton(/Nuevo evento/));
    fireEvent.change(screen.getByPlaceholderText(/Parcial de Cálculo/), { target: { value: "Nuevo" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(guardado().eventos).toHaveLength(2));
    expect(guardado().eventos.find((e) => e.titulo === "Nuevo").completado).toBe(false);
    fireEvent.click(screen.getAllByRole("button", { name: "Editar evento" })[0]);
    fireEvent.click(await screen.findByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(guardado().eventos.find((e) => e.id === "a").completado).toBe(true);
  });

  it("los datos de antes (sin el campo) siguen funcionando como pendientes", async () => {
    localStorage.setItem(CLAVE, JSON.stringify({ materias: [], eventos: [{ id: "v", titulo: "Viejo", fecha: isoDesplazado(1), tipo: "Quiz", prioridad: "Baja" }] }));
    await abrirApp();
    expect(casilla("Viejo").getAttribute("aria-checked")).toBe("false");
  });
});
