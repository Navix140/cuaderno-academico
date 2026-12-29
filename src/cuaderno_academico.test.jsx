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

// Datos guardados en la versión actual (con configuración de escala).
const CONFIG_0_5 = { escala: { min: 0, max: 5, aprobacion: 3, decimales: 1 }, formato: { separador: ".", mostrarEscala: false } };
const CONFIG_1_5 = { escala: { min: 1, max: 5, aprobacion: 3, decimales: 1 }, formato: { separador: ".", mostrarEscala: false } };
// Los avisos que la app muestra sobre los datos al abrir (corregidos, migrados, etc.).
const AVISOS_DE_DATOS = /Corregí datos|Cambié \d|Mantuve tu escala|ahora usa la escala/;
const datosV2 = (materias, { eventos = [], configuracion = CONFIG_0_5 } = {}) => JSON.stringify({ schemaVersion: 2, configuracion, materias, eventos });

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

  it("con JSON dañado no lo reemplaza por el ejemplo: entra en modo protegido y no toca lo guardado", async () => {
    localStorage.setItem(CLAVE, "{{{ no es json");
    render(<App />);
    await screen.findByRole("heading", { level: 2, name: "Protegimos tus datos" });
    expect(screen.queryByText("Cálculo Integral")).toBeNull();
    expect(localStorage.getItem(CLAVE)).toBe("{{{ no es json");
  });

  it("con forma inesperada (materias no es lista) también queda protegido, sin sobrescribir", async () => {
    const crudo = JSON.stringify({ materias: "x", eventos: 5 });
    localStorage.setItem(CLAVE, crudo);
    render(<App />);
    await screen.findByRole("heading", { level: 2, name: "Protegimos tus datos" });
    expect(localStorage.getItem(CLAVE)).toBe(crudo);
  });

  it("una lista vacía guardada se respeta y muestra el estado vacío", async () => {
    localStorage.setItem(CLAVE, JSON.stringify({ materias: [], eventos: [] }));
    await abrirApp();
    expect(screen.getByText("Aún no has creado ninguna materia.")).toBeTruthy();
    expect(screen.getByText("Todavía no tienes eventos programados.")).toBeTruthy();
  });

  it("una nota que no cabe en la escala NO se recorta: se conserva, se deja fuera del cálculo y se señala", async () => {
    const original = datosV2([{ id: "a", nombre: "Química", notaMinima: null, evaluaciones: [{ id: "b", nombre: "P1", porcentaje: 50, nota: 99 }] }]);
    localStorage.setItem(CLAVE, original);
    await abrirApp();
    expect(screen.getAllByText("Revisa tus notas").length).toBeGreaterThan(0); // el estado de la materia pide revisar
    await new Promise((r) => setTimeout(r, 60));
    expect(localStorage.getItem(CLAVE)).toBe(original); // ni siquiera se reescribió: nada cambió
    expect(localStorage.getItem("cuaderno-academico-copia-saneamiento")).toBeNull(); // no hubo corrección que respaldar
  });
});

describe("almacenamiento versionado y modo protegido", () => {
  let descargas;
  beforeEach(() => {
    descargas = [];
    window.URL.createObjectURL = (blob) => { descargas.push({ blob }); return "blob:prueba"; };
    window.URL.revokeObjectURL = () => {};
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function () { descargas[descargas.length - 1].nombre = this.download; });
  });
  afterEach(() => { vi.restoreAllMocks(); delete window.URL.createObjectURL; delete window.URL.revokeObjectURL; });

  const datosAntiguos = () => JSON.stringify({
    materias: [{ id: "m1", nombre: "Química", notaMinima: 3, evaluaciones: [{ id: "e1", nombre: "P1", porcentaje: 50, nota: 4 }] }],
    eventos: [],
  });
  const abrirProtegida = async (crudo) => {
    localStorage.setItem(CLAVE, crudo);
    render(<App />);
    await screen.findByRole("heading", { level: 2, name: "Protegimos tus datos" });
  };

  it("datos antiguos sin versión se conservan, se migran y se guardan con schemaVersion", async () => {
    const original = datosAntiguos();
    localStorage.setItem(CLAVE, original);
    await abrirApp();
    expect(screen.getAllByText("Química").length).toBeGreaterThan(0);
    await waitFor(() => expect(guardado().schemaVersion).toBe(2));
    expect(guardado().materias[0].nombre).toBe("Química");
    expect(guardado().configuracion.escala).toEqual(CONFIG_0_5.escala);
    // el original queda copiado, idéntico al de antes de migrar
    expect(JSON.parse(localStorage.getItem("cuaderno-academico-copia-migracion")).crudo).toBe(original);
  });

  it("un cuaderno nuevo se guarda con schemaVersion y la escala predeterminada (0.0–5.0), sin avisos", async () => {
    await abrirApp();
    await waitFor(() => expect(guardado().schemaVersion).toBe(2));
    expect(guardado().configuracion).toEqual(CONFIG_0_5);
    expect(screen.queryByText(AVISOS_DE_DATOS)).toBeNull();
  });

  it("en modo protegido, moverse por la app no guarda nada", async () => {
    await abrirProtegida("{{{ no es json");
    nav("Notas");
    nav("Calendario");
    expect(localStorage.getItem(CLAVE)).toBe("{{{ no es json");
  });

  it("una versión más nueva se explica y no se modifica", async () => {
    const crudo = JSON.stringify({ schemaVersion: 99, materias: [], eventos: [] });
    await abrirProtegida(crudo);
    expect(screen.getByText(/versión más nueva/)).toBeTruthy();
    expect(localStorage.getItem(CLAVE)).toBe(crudo);
  });

  it("permite descargar los datos originales tal cual están guardados", async () => {
    const crudo = "{{{ no es json";
    await abrirProtegida(crudo);
    fireEvent.click(boton(/Descargar mis datos originales/));
    expect(descargas).toHaveLength(1);
    expect(descargas[0].nombre).toMatch(/^cuaderno-datos-originales-\d{4}-\d{2}-\d{2}\.txt$/);
    expect(await leerArchivoTexto(descargas[0].blob)).toBe(crudo);
  });

  const bytesDe = (blob) => new Promise((ok, fallo) => {
    const l = new FileReader();
    l.onload = () => ok(Array.from(new Uint8Array(l.result)));
    l.onerror = fallo;
    l.readAsArrayBuffer(blob);
  });

  it("la descarga de datos originales es idéntica byte a byte (BOM, saltos de Windows, emojis, nulos)", async () => {
    const crudo = "\uFEFF{\"materias\": [{\"nombre\": \"Ñandú 😀\"}\r\n\u0000 {{{";
    await abrirProtegida(crudo);
    fireEvent.click(boton(/Descargar mis datos originales/));
    expect(await bytesDe(descargas[0].blob)).toEqual(Array.from(new TextEncoder().encode(crudo)));
  });

  it("si el original tiene caracteres inválidos, se descarga escapado y se recupera exacto con JSON.parse", async () => {
    const crudo = "{{{ roto \ud83d fin";
    await abrirProtegida(crudo);
    fireEvent.click(boton(/Descargar mis datos originales/));
    expect(descargas[0].nombre).toMatch(/-escapado\.txt$/);
    expect(JSON.parse(await leerArchivoTexto(descargas[0].blob))).toBe(crudo);
    expect(screen.getByRole("status").textContent).toMatch(/códigos de escape/);
  });

  it("tras esperar, un JSON cortado sigue exactamente igual (ningún guardado tardío lo pisa)", async () => {
    const crudo = datosAntiguos().slice(0, 60);
    await abrirProtegida(crudo);
    await new Promise((r) => setTimeout(r, 80));
    expect(localStorage.getItem(CLAVE)).toBe(crudo);
  });

  it("con el almacenamiento realmente lleno: no migra, no reemplaza, no pierde nada y se recupera al liberar espacio", async () => {
    const original = datosAntiguos();
    localStorage.setItem(CLAVE, original);
    let total = 0;
    for (let paso = 1_000_000; paso >= 1;) {
      try { localStorage.setItem("relleno", "x".repeat(total + paso)); total += paso; } catch { paso = Math.floor(paso / 10); }
    }
    render(<App />);
    await screen.findByRole("heading", { level: 2, name: "Protegimos tus datos" });
    expect(screen.getByText(/No pude guardar una copia de seguridad/)).toBeTruthy();
    expect(localStorage.getItem(CLAVE)).toBe(original);

    // importar un respaldo tampoco debe reemplazar nada si no cabe la copia
    const respaldo = { aplicacion: "cuaderno-academico", version: 1, exportadoEn: new Date().toISOString(), materias: [{ id: "r1", nombre: "Biología", notaMinima: 3, evaluaciones: [] }], eventos: [] };
    fireEvent.change(screen.getByLabelText("Archivo de respaldo"), { target: { files: [new File([JSON.stringify(respaldo)], "r.json", { type: "application/json" })] } });
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Importar respaldo" })).getByRole("button", { name: "Importar" }));
    expect(screen.getByRole("alert").textContent).toMatch(/no cambié nada/);
    expect(localStorage.getItem(CLAVE)).toBe(original);

    // los datos originales se pueden descargar aun con el almacenamiento lleno
    fireEvent.click(boton(/Descargar mis datos originales/));
    expect(await leerArchivoTexto(descargas[0].blob)).toBe(original);

    // al liberar espacio, «Reintentar» migra con copia y todo vuelve a la normalidad
    localStorage.removeItem("relleno");
    fireEvent.click(boton(/Reintentar/));
    await screen.findByRole("heading", { level: 2, name: /^(Buenos días|Buenas tardes|Buenas noches)$/ });
    expect(screen.getAllByText("Química").length).toBeGreaterThan(0);
    expect(JSON.parse(localStorage.getItem("cuaderno-academico-copia-migracion")).crudo).toBe(original);
  });

  it("«Reintentar» avisa si sigue sin poder leerse y no toca nada", async () => {
    await abrirProtegida("{{{ no es json");
    fireEvent.click(boton(/Reintentar/));
    expect(screen.getByRole("alert").textContent).toMatch(/Sigue sin poder leerse/);
    expect(localStorage.getItem(CLAVE)).toBe("{{{ no es json");
  });

  it("«Reintentar» recupera la app si el problema ya no existe", async () => {
    await abrirProtegida("{{{ no es json");
    localStorage.setItem(CLAVE, datosAntiguos());
    fireEvent.click(boton(/Reintentar/));
    await screen.findByRole("heading", { level: 2, name: /^(Buenos días|Buenas tardes|Buenas noches)$/ });
    expect(screen.getAllByText("Química").length).toBeGreaterThan(0);
  });

  it("«Empezar de cero» pide confirmar y antes guarda copia del original", async () => {
    await abrirProtegida("{{{ no es json");
    fireEvent.click(boton(/^Empezar de cero$/));
    expect(localStorage.getItem(CLAVE)).toBe("{{{ no es json"); // un solo toque no cambia nada
    fireEvent.click(boton(/Toca otra vez para empezar de cero/));
    await screen.findByRole("heading", { level: 2, name: /^(Buenos días|Buenas tardes|Buenas noches)$/ });
    expect(screen.getByText("Aún no has creado ninguna materia.")).toBeTruthy();
    expect(JSON.parse(localStorage.getItem("cuaderno-academico-copia-reemplazo")).crudo).toBe("{{{ no es json");
    await waitFor(() => expect(guardado()).toMatchObject({ schemaVersion: 2, configuracion: CONFIG_0_5, materias: [], eventos: [] }));
  });

  it("si no se puede guardar la copia, «Empezar de cero» no borra nada", async () => {
    await abrirProtegida("{{{ no es json");
    const setItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (k, v) {
      if (k.includes("copia")) throw new Error("lleno");
      return setItem.call(this, k, v);
    });
    fireEvent.click(boton(/^Empezar de cero$/));
    fireEvent.click(boton(/Toca otra vez/));
    expect(screen.getByRole("alert").textContent).toMatch(/no cambié nada/);
    expect(localStorage.getItem(CLAVE)).toBe("{{{ no es json");
    expect(screen.getByRole("heading", { level: 2, name: "Protegimos tus datos" })).toBeTruthy();
  });

  it("importar un respaldo desde la pantalla de recuperación guarda copia y restaura", async () => {
    await abrirProtegida("{{{ no es json");
    const respaldo = {
      aplicacion: "cuaderno-academico", version: 1, exportadoEn: new Date().toISOString(),
      materias: [{ id: "r1", nombre: "Biología", notaMinima: 3, evaluaciones: [] }], eventos: [],
    };
    const f = new File([JSON.stringify(respaldo)], "respaldo.json", { type: "application/json" });
    fireEvent.change(screen.getByLabelText("Archivo de respaldo"), { target: { files: [f] } });
    const dialogo = await screen.findByRole("dialog", { name: "Importar respaldo" });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Importar" }));
    await screen.findByRole("heading", { level: 2, name: /^(Buenos días|Buenas tardes|Buenas noches)$/ });
    expect(screen.getAllByText("Biología").length).toBeGreaterThan(0);
    expect(JSON.parse(localStorage.getItem("cuaderno-academico-copia-reemplazo")).crudo).toBe("{{{ no es json");
    await waitFor(() => expect(guardado().materias[0].nombre).toBe("Biología"));
  });
});

describe("avisos de almacenamiento y datos corregidos", () => {
  let descargas;
  beforeEach(() => {
    descargas = [];
    window.URL.createObjectURL = (blob) => { descargas.push({ blob }); return "blob:prueba"; };
    window.URL.revokeObjectURL = () => {};
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function () { descargas[descargas.length - 1].nombre = this.download; });
  });
  afterEach(() => { vi.restoreAllMocks(); delete window.URL.createObjectURL; delete window.URL.revokeObjectURL; });

  // Lo que hace un navegador con el almacenamiento bloqueado: ACCEDER a localStorage lanza un error.
  async function conAlmacenamientoBloqueado(prueba) {
    const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    Object.defineProperty(globalThis, "localStorage", { configurable: true, get() { throw new DOMException("denied", "SecurityError"); } });
    try { await prueba(); } finally { Object.defineProperty(globalThis, "localStorage", original); }
  }
  // Hace que guardar en la clave principal falle (como con el disco lleno), dejando pasar el resto.
  function llenarClavePrincipal() {
    const original = Storage.prototype.setItem;
    return vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (k, v) {
      if (k === CLAVE) throw new DOMException("quota", "QuotaExceededError");
      return original.call(this, k, v);
    });
  }
  const crearMateria = (nombre) => {
    nav("Notas");
    fireEvent.click(boton(/Nueva materia/));
    fireEvent.change(screen.getByPlaceholderText(/Nombre de la materia/), { target: { value: nombre } });
    fireEvent.click(screen.getByRole("button", { name: "Crear" }));
  };
  const datosGuardados = (extra = {}) => JSON.stringify({
    schemaVersion: 2,
    configuracion: CONFIG_0_5,
    materias: [{ id: "m1", nombre: "Química", notaMinima: null, evaluaciones: [{ id: "e1", nombre: "P1", porcentaje: 50, nota: 4 }] }],
    eventos: [],
    ...extra,
  });

  /* ---------- almacenamiento inaccesible ---------- */
  it("con el almacenamiento bloqueado la app NO se rompe: avisa con claridad y no muestra datos de ejemplo", async () => {
    await conAlmacenamientoBloqueado(async () => {
      render(<App />);
      await screen.findByRole("heading", { level: 2, name: /^(Buenos días|Buenas tardes|Buenas noches)$/ });
      const aviso = screen.getByRole("alert");
      expect(aviso.textContent).toMatch(/Este navegador no permite guardar tus datos/);
      expect(aviso.textContent).toMatch(/no se conservará/);
      expect(screen.queryByText("Cálculo Integral")).toBeNull();
      expect(within(aviso).getByRole("button", { name: /Descargar respaldo ahora/ }).disabled).toBe(true); // aún no hay nada que descargar
      expect(within(aviso).getByRole("button", { name: /Recargar la página/ })).toBeTruthy();
    });
  });

  it("con el almacenamiento bloqueado se puede seguir trabajando y descargar un respaldo; el aviso no desaparece", async () => {
    await conAlmacenamientoBloqueado(async () => {
      render(<App />);
      await screen.findByRole("heading", { level: 2, name: /^(Buenos días|Buenas tardes|Buenas noches)$/ });
      crearMateria("Física");
      await screen.findByRole("heading", { name: "Física" });
      const aviso = screen.getByRole("alert");
      expect(aviso.textContent).toMatch(/Este navegador no permite guardar/);
      const descargar = within(aviso).getByRole("button", { name: /Descargar respaldo ahora/ });
      expect(descargar.disabled).toBe(false);
      fireEvent.click(descargar);
      expect(descargas[0].nombre).toMatch(/^cuaderno-respaldo-\d{4}-\d{2}-\d{2}\.json$/);
      const respaldo = JSON.parse(await leerArchivoTexto(descargas[0].blob));
      expect(respaldo.materias.map((m) => m.nombre)).toEqual(["Física"]);
      expect(respaldo.eventos).toEqual([]);
      expect(respaldo.configuracion).toEqual(CONFIG_0_5);
    });
  });

  it("el respaldo de emergencia conserva materias, eventos y la configuración actual del estudiante", async () => {
    const configPersonalizada = {
      escala: { min: 0, max: 100, aprobacion: 60, decimales: 0 },
      formato: { separador: ",", mostrarEscala: true },
    };
    const evento = {
      id: "ev1",
      titulo: "Parcial de Física",
      fecha: "2026-12-30",
      hora: "08:00",
      tipo: "Parcial",
      prioridad: "Alta",
      descripcion: "Capítulos 1 y 2",
      completado: false,
    };
    localStorage.setItem(CLAVE, datosGuardados({ configuracion: configPersonalizada, eventos: [evento] }));
    await abrirApp();
    expect(screen.queryByRole("alert")).toBeNull();

    const espia = llenarClavePrincipal();
    crearMateria("Física");
    const aviso = await screen.findByRole("alert");
    fireEvent.click(within(aviso).getByRole("button", { name: /Descargar respaldo ahora/ }));
    espia.mockRestore();

    expect(descargas).toHaveLength(1);
    expect(descargas[0].nombre).toMatch(/^cuaderno-respaldo-\d{4}-\d{2}-\d{2}\.json$/);
    const respaldo = JSON.parse(await leerArchivoTexto(descargas[0].blob));
    expect(respaldo.aplicacion).toBe("cuaderno-academico");
    expect(respaldo.version).toBe(1);
    expect(typeof respaldo.exportadoEn).toBe("string");
    expect(respaldo.materias.map((m) => m.nombre)).toEqual(["Química", "Física"]);
    expect(respaldo.eventos).toEqual([evento]);
    expect(respaldo.configuracion).toEqual(configPersonalizada);
  });

  /* ---------- almacenamiento lleno durante el uso normal ---------- */
  it("si el guardado falla en el uso normal, el aviso es visible, persiste mientras falle y lo anterior queda intacto", async () => {
    localStorage.setItem(CLAVE, datosGuardados());
    await abrirApp();
    expect(screen.queryByRole("alert")).toBeNull(); // todo normal: sin avisos
    const antes = localStorage.getItem(CLAVE);

    const espia = llenarClavePrincipal();
    crearMateria("Física");
    const aviso = await screen.findByRole("alert");
    expect(aviso.textContent).toMatch(/Tus últimos cambios podrían no estar guardados/);
    expect(aviso.textContent).toMatch(/Descarga un respaldo/);
    expect(aviso.textContent).toMatch(/libera espacio/);
    expect(localStorage.getItem(CLAVE)).toBe(antes); // lo guardado antes sigue intacto

    // reintentar mientras sigue fallando NO quita el aviso
    fireEvent.click(within(aviso).getByRole("button", { name: /Reintentar guardado/ }));
    expect(screen.getByRole("alert").textContent).toMatch(/podrían no estar guardados/);
    // seguir trabajando tampoco lo quita
    fireEvent.click(boton(/Agregar evaluación/));
    expect(screen.getByRole("alert")).toBeTruthy();

    // al liberar espacio, solo desaparece cuando el guardado se comprueba
    espia.mockRestore();
    expect(screen.getByRole("alert")).toBeTruthy(); // liberar espacio no basta: falta comprobarlo
    fireEvent.click(within(screen.getByRole("alert")).getByRole("button", { name: /Reintentar guardado/ }));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("status").textContent).toMatch(/El guardado volvió a funcionar/);
    expect(guardado().materias.map((m) => m.nombre)).toEqual(["Química", "Física"]);
    expect(guardado().materias[1].evaluaciones).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: /Cerrar/ }));
    expect(screen.queryByText(AVISOS_DE_DATOS)).toBeNull();
  });

  it("si el guardado falla, al volver a la pestaña se reintenta solo", async () => {
    localStorage.setItem(CLAVE, datosGuardados());
    await abrirApp();
    const espia = llenarClavePrincipal();
    crearMateria("Física");
    await screen.findByRole("alert");
    espia.mockRestore();
    fireEvent(window, new Event("focus"));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(guardado().materias.map((m) => m.nombre)).toContain("Física");
  });

  it("con la cuota REAL llena: avisa, no pierde lo anterior y se recupera al liberar espacio", async () => {
    localStorage.setItem(CLAVE, datosGuardados());
    const antes = localStorage.getItem(CLAVE);
    let total = 0;
    for (let paso = 1_000_000; paso >= 1;) {
      try { localStorage.setItem("relleno", "x".repeat(total + paso)); total += paso; } catch { paso = Math.floor(paso / 10); }
    }
    await abrirApp(); // al abrir, guardar lo mismo cabe: sin avisos
    expect(screen.queryByRole("alert")).toBeNull();

    crearMateria("Una materia con nombre bastante más largo que el espacio que queda");
    const aviso = await screen.findByRole("alert");
    expect(aviso.textContent).toMatch(/podrían no estar guardados/);
    expect(localStorage.getItem(CLAVE)).toBe(antes);

    localStorage.removeItem("relleno"); // el estudiante libera espacio
    fireEvent.click(within(aviso).getByRole("button", { name: /Reintentar guardado/ }));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(guardado().materias).toHaveLength(2);
  });

  /* ---------- datos que se corrigen al abrir ---------- */
  it("un valor que sí se corrige (porcentaje de 150) se cambia solo DESPUÉS de guardar copia del original, y se avisa", async () => {
    const original = datosGuardados({ materias: [{ id: "m1", nombre: "Química", notaMinima: null, evaluaciones: [{ id: "e1", nombre: "P1", porcentaje: 150, nota: 4 }] }] });
    localStorage.setItem(CLAVE, original);
    await abrirApp();
    const aviso = screen.getByText(/Corregí datos que no eran válidos/).closest('[role="status"]');
    expect(aviso).toBeTruthy();
    expect(aviso.textContent).toMatch(/Cambié 1 valor/);
    expect(aviso.textContent).toMatch(/guardé una copia del original/);
    expect(JSON.parse(localStorage.getItem("cuaderno-academico-copia-saneamiento")).crudo).toBe(original);
    await waitFor(() => expect(guardado().materias[0].evaluaciones[0].porcentaje).toBe(100));
    fireEvent.click(within(aviso).getByRole("button", { name: /Entendido/ }));
    expect(screen.queryByText(/Corregí datos que no eran válidos/)).toBeNull();
  });

  it("una nota 99 ya NO se corrige: no hay aviso de corrección ni copia, y el valor sigue intacto en lo guardado", async () => {
    const original = datosGuardados({ materias: [{ id: "m1", nombre: "Química", notaMinima: null, evaluaciones: [{ id: "e1", nombre: "P1", porcentaje: 50, nota: 99 }] }] });
    localStorage.setItem(CLAVE, original);
    await abrirApp();
    expect(screen.queryByText(/Corregí datos que no eran válidos/)).toBeNull();
    await new Promise((r) => setTimeout(r, 60));
    expect(guardado().materias[0].evaluaciones[0].nota).toBe(99);
  });

  it("datos sanos o con campos que solo se completan NO generan aviso ni copia", async () => {
    localStorage.setItem(CLAVE, JSON.stringify({ materias: [{ nombre: "Sin id", evaluaciones: [{ nombre: "A", porcentaje: 100 }] }], eventos: [{ titulo: "Viejo", fecha: "2026-12-20" }] }));
    await abrirApp();
    expect(screen.queryByText(/Corregí datos/)).toBeNull();
    expect(localStorage.getItem("cuaderno-academico-copia-saneamiento")).toBeNull();
  });

  it("si no se puede guardar la copia antes de corregir, modo protegido y el original queda intacto (con el 150)", async () => {
    const original = datosGuardados({ materias: [{ id: "m1", nombre: "Química", notaMinima: null, evaluaciones: [{ id: "e1", nombre: "P1", porcentaje: 150, nota: 4 }] }] });
    localStorage.setItem(CLAVE, original);
    const setItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (k, v) {
      if (k.includes("copia")) throw new DOMException("quota", "QuotaExceededError");
      return setItem.call(this, k, v);
    });
    render(<App />);
    await screen.findByRole("heading", { level: 2, name: "Protegimos tus datos" });
    expect(screen.getByText(/No pude guardar una copia de seguridad/)).toBeTruthy();
    await new Promise((r) => setTimeout(r, 60));
    expect(localStorage.getItem(CLAVE)).toBe(original);
    expect(original).toContain('"porcentaje":150');
  });

  /* ---------- importar sin poder proteger lo actual ---------- */
  it("no importa si no se puede guardar una copia de los datos actuales", async () => {
    localStorage.setItem(CLAVE, datosGuardados());
    await abrirApp();
    const setItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (k, v) {
      if (k === "cuaderno-academico-anterior") throw new DOMException("quota", "QuotaExceededError");
      return setItem.call(this, k, v);
    });
    const respaldo = { aplicacion: "cuaderno-academico", version: 1, exportadoEn: new Date().toISOString(), materias: [{ id: "n", nombre: "Biología", notaMinima: 3, evaluaciones: [] }], eventos: [] };
    const entrada = screen.getByLabelText(/Importar|Archivo de respaldo/);
    fireEvent.change(entrada, { target: { files: [new File([JSON.stringify(respaldo)], "r.json", { type: "application/json" })] } });
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Importar respaldo" })).getByRole("button", { name: "Reemplazar mis datos" }));
    expect((await screen.findAllByRole("alert")).map((a) => a.textContent).join(" ")).toMatch(/no importé nada/);
    expect(guardado().materias.map((m) => m.nombre)).toEqual(["Química"]);
    expect(screen.queryByText("Biología")).toBeNull();
  });

  /* ---------- la copia anterior nunca se pierde ---------- */
  const anteriorGuardada = JSON.stringify({ guardadoEn: "2026-12-06T15:00:00.000Z", materias: [{ id: "x", nombre: "Materia de la copia vieja", notaMinima: 3, evaluaciones: [] }], eventos: [] });
  const respaldoDe = (nombre) => ({ aplicacion: "cuaderno-academico", version: 1, exportadoEn: new Date().toISOString(), materias: [{ id: "n", nombre, notaMinima: 3, evaluaciones: [] }], eventos: [] });
  const elegirRespaldo = (contenido) => fireEvent.change(screen.getByLabelText("Archivo de respaldo"), { target: { files: [new File([JSON.stringify(contenido)], "r.json", { type: "application/json" })] } });

  it("si falla la copia nueva: no importa, no borra la copia anterior (ni lo intenta) y lo informa", async () => {
    localStorage.setItem(CLAVE, datosGuardados());
    localStorage.setItem("cuaderno-academico-anterior", anteriorGuardada);
    await abrirApp();
    const setItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (k, v) {
      if (k === "cuaderno-academico-anterior") throw new DOMException("quota", "QuotaExceededError");
      return setItem.call(this, k, v);
    });
    const borrado = vi.spyOn(Storage.prototype, "removeItem");
    elegirRespaldo(respaldoDe("Biología"));
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Importar respaldo" })).getByRole("button", { name: "Reemplazar mis datos" }));

    const aviso = (await screen.findAllByRole("alert")).map((a) => a.textContent).join(" ");
    expect(aviso).toMatch(/No fue posible crear una copia nueva/);
    expect(aviso).toMatch(/no importé nada/);
    expect(aviso).toMatch(/tus datos siguen intactos/);
    expect(aviso).toMatch(/La copia anterior que ya tenías se conserva/);
    expect(localStorage.getItem("cuaderno-academico-anterior")).toBe(anteriorGuardada); // idéntica, byte a byte
    expect(borrado.mock.calls.filter(([k]) => k === "cuaderno-academico-anterior")).toEqual([]); // ni siquiera se intentó borrar
    expect(guardado().materias.map((m) => m.nombre)).toEqual(["Química"]); // datos actuales intactos
    expect(screen.queryByText("Biología")).toBeNull();
    // y la copia anterior sigue disponible para volver a ella
    expect(screen.getByText(/Antes de importar tenías 1 materia y 0 eventos \(copia del \d+ de diciembre\)/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Volver a esos datos/ })).toBeTruthy();
  });

  it("si falla la copia nueva y no había copia anterior, tampoco importa y no menciona una copia que no existe", async () => {
    localStorage.setItem(CLAVE, datosGuardados());
    await abrirApp();
    const setItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (k, v) {
      if (k === "cuaderno-academico-anterior") throw new DOMException("quota", "QuotaExceededError");
      return setItem.call(this, k, v);
    });
    elegirRespaldo(respaldoDe("Biología"));
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Importar respaldo" })).getByRole("button", { name: "Reemplazar mis datos" }));
    const aviso = (await screen.findAllByRole("alert")).map((a) => a.textContent).join(" ");
    expect(aviso).toMatch(/no importé nada/);
    expect(aviso).not.toMatch(/copia anterior que ya tenías/);
    expect(localStorage.getItem("cuaderno-academico-anterior")).toBeNull();
    expect(guardado().materias.map((m) => m.nombre)).toEqual(["Química"]);
  });

  it("importar a un cuaderno vacío no pisa la copia anterior con una copia vacía", async () => {
    localStorage.setItem(CLAVE, JSON.stringify({ schemaVersion: 1, materias: [], eventos: [] }));
    localStorage.setItem("cuaderno-academico-anterior", anteriorGuardada);
    await abrirApp();
    elegirRespaldo(respaldoDe("Biología"));
    fireEvent.click(await screen.findByRole("button", { name: "Importar" }));
    await waitFor(() => expect(guardado().materias[0].nombre).toBe("Biología"));
    expect(localStorage.getItem("cuaderno-academico-anterior")).toBe(anteriorGuardada); // intacta
    expect(screen.getByText(/Antes de importar tenías 1 materia y 0 eventos \(copia del \d+ de diciembre\)/)).toBeTruthy(); // y se ve de cuándo es
  });

  it("al importar con datos y poder copiar, la copia nueva sustituye a la anterior (una por motivo)", async () => {
    localStorage.setItem(CLAVE, datosGuardados());
    localStorage.setItem("cuaderno-academico-anterior", anteriorGuardada);
    await abrirApp();
    elegirRespaldo(respaldoDe("Biología"));
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Importar respaldo" })).getByRole("button", { name: "Reemplazar mis datos" }));
    await waitFor(() => expect(guardado().materias[0].nombre).toBe("Biología"));
    const copia = JSON.parse(localStorage.getItem("cuaderno-academico-anterior"));
    expect(copia.materias.map((m) => m.nombre)).toEqual(["Química"]);
  });
});

describe("escala configurable en la interfaz", () => {
  const cfg = (min, max, aprobacion, decimales, formato = { separador: ".", mostrarEscala: false }) => ({ escala: { min, max, aprobacion, decimales }, formato });
  const evalu = (id, porcentaje, nota) => ({ id, nombre: `Eval ${id}`, porcentaje, nota });
  const materia = (evaluaciones, notaMinima = null) => ({ id: "m1", nombre: "Física", notaMinima, evaluaciones });
  const abrirDetalle = async () => {
    await abrirApp();
    nav("Notas");
    fireEvent.click(screen.getAllByText("Física")[0]);
    await screen.findByText("Volver a materias");
  };
  const medidor = () => screen.getByLabelText(/Nota que sacarías/);

  it("escala 0–100 sin decimales: campos, medidor y mensajes usan 0, 100 y paso 1", async () => {
    localStorage.setItem(CLAVE, datosV2([materia([evalu("a", 50, 70), evalu("b", 50, "")])], { configuracion: cfg(0, 100, 60, 0) }));
    await abrirDetalle();
    const nota = screen.getAllByLabelText("Nota de la evaluación")[0];
    expect([nota.min, nota.max, nota.step]).toEqual(["0", "100", "1"]);
    expect([medidor().min, medidor().max, medidor().step]).toEqual(["0", "100", "1"]);
    expect(medidor().value).toBe("50"); // arranca justo en lo que necesitas: (60 − 35) ÷ 0.5
    expect(screen.getAllByText("50.00").length).toBeGreaterThan(0);
    expect(screen.getByLabelText("Nota mínima para aprobar").value).toBe("60");
    expect(screen.getAllByText("Vas bien").length).toBeGreaterThan(0);
  });

  it("escala 0–10 con coma y «/ 10»: los números se muestran con el formato elegido", async () => {
    localStorage.setItem(CLAVE, datosV2([materia([evalu("a", 50, 8), evalu("b", 50, "")])], { configuracion: cfg(0, 10, 6, 1, { separador: ",", mostrarEscala: true }) }));
    await abrirDetalle();
    expect(screen.getAllByText("4,00 / 10").length).toBeGreaterThan(0); // necesitas (6 − 4) ÷ 0.5
    expect(screen.getByText(/para llegar a 6,0 \/ 10/)).toBeTruthy();
    expect(medidor().max).toBe("10");
  });

  it("escala 1–7 con aprobación en 4: el medidor y la nota para aprobar son los de esa escala", async () => {
    localStorage.setItem(CLAVE, datosV2([materia([evalu("a", 50, 5), evalu("b", 50, "")])], { configuracion: cfg(1, 7, 4, 1) }));
    await abrirDetalle();
    expect([medidor().min, medidor().max]).toEqual(["1", "7"]);
    expect(screen.getByLabelText("Nota mínima para aprobar").value).toBe("4");
    expect(screen.getByLabelText("Nota mínima para aprobar").min).toBe("1");
    expect(screen.getAllByText("3.00").length).toBeGreaterThan(0); // (4 − 2.5) ÷ 0.5
  });

  it("en 1.0–5.0 el piso cuenta: 5.0 en la mitad ya asegura la nota mínima", async () => {
    localStorage.setItem(CLAVE, datosV2([materia([evalu("a", 50, 5), evalu("b", 50, "")])], { configuracion: CONFIG_1_5 }));
    await abrirDetalle();
    expect(screen.getAllByText("¡Ya aseguraste la nota mínima!").length).toBeGreaterThan(0);
    expect(screen.getByText(/aun sacando lo mínimo en lo que falta terminas en 3\.00 o más/)).toBeTruthy();
  });

  it("en 1.0–5.0 una nota que no cabe pide revisar, oculta el simulador, no se cambia, y al corregirla todo vuelve", async () => {
    localStorage.setItem(CLAVE, datosV2([materia([evalu("a", 50, 0), evalu("b", 50, "")])], { configuracion: CONFIG_1_5 }));
    await abrirDetalle();
    expect(screen.getAllByText("Revisa tus notas").length).toBeGreaterThan(0);
    expect(screen.getByText(/Hay una nota fuera de la escala 1\.0–5\.0/)).toBeTruthy();
    expect(screen.queryByLabelText(/Nota que sacarías/)).toBeNull(); // sin simulador mientras haya notas por revisar
    const nota = screen.getAllByLabelText("Nota de la evaluación")[0];
    expect(nota.value).toBe("0"); // intacta
    expect(guardado().materias[0].evaluaciones[0].nota).toBe(0);

    fireEvent.change(nota, { target: { value: "3" } });
    expect(screen.queryByText("Revisa tus notas")).toBeNull();
    expect(medidor()).toBeTruthy();
  });

  it("en Inicio las materias con notas por revisar van primero y dicen cuántas", async () => {
    localStorage.setItem(CLAVE, datosV2([
      { id: "x", nombre: "Con un cero", notaMinima: null, evaluaciones: [evalu("a", 50, 0), evalu("b", 50, 4)] },
      { id: "y", nombre: "Normal", notaMinima: null, evaluaciones: [evalu("c", 50, 4), evalu("d", 50, "")] },
    ], { configuracion: CONFIG_1_5 }));
    await abrirApp();
    const panel = screen.getByRole("region", { name: "Mis materias" });
    const filas = within(panel).getAllByRole("button").filter((b) => /Con un cero|Normal/.test(b.textContent));
    expect(filas[0].textContent).toMatch(/Con un cero/);
    expect(filas[0].textContent).toMatch(/Revisa tus notas/);
    expect(filas[0].textContent).toMatch(/Por revisar\s*1/);
  });

  it("una materia nueva se crea sin nota mínima propia: usa la general", async () => {
    await abrirApp();
    nav("Notas");
    fireEvent.click(boton(/Nueva materia/));
    fireEvent.change(screen.getByPlaceholderText(/Nombre de la materia/), { target: { value: "Historia" } });
    fireEvent.click(screen.getByRole("button", { name: "Crear" }));
    await waitFor(() => expect(guardado().materias.at(-1)).toMatchObject({ nombre: "Historia", notaMinima: null }));
  });

  /* ---------- migración desde el cuaderno de antes ---------- */
  it("un cuaderno de antes pasa a la escala configurable (0.0–5.0, la de siempre) sin avisos y sin tocar ninguna nota", async () => {
    localStorage.setItem(CLAVE, JSON.stringify({ materias: [{ id: "m1", nombre: "Física", notaMinima: 3, evaluaciones: [{ id: "a", nombre: "P1", porcentaje: 50, nota: 4.5 }] }], eventos: [] }));
    await abrirApp();
    expect(screen.queryByText(AVISOS_DE_DATOS)).toBeNull(); // nada cambió para quien ya lo usaba: no hay nada que avisar
    await waitFor(() => expect(guardado().schemaVersion).toBe(2));
    expect(guardado().configuracion.escala).toEqual({ min: 0, max: 5, aprobacion: 3, decimales: 1 });
    expect(guardado().materias[0]).toMatchObject({ notaMinima: null });
    expect(guardado().materias[0].evaluaciones[0].nota).toBe(4.5);
  });

  it("un 0.0 de antes se conserva: es una nota válida y no pide revisar nada", async () => {
    localStorage.setItem(CLAVE, JSON.stringify({ schemaVersion: 1, materias: [{ id: "m1", nombre: "Física", notaMinima: 3, evaluaciones: [{ id: "a", nombre: "P1", porcentaje: 50, nota: 0 }, { id: "b", nombre: "P2", porcentaje: 50, nota: "" }] }], eventos: [] }));
    await abrirApp();
    await waitFor(() => expect(guardado().schemaVersion).toBe(2));
    expect(guardado().materias[0].evaluaciones[0].nota).toBe(0);
    expect(screen.queryByText("Revisa tus notas")).toBeNull();
    expect(screen.queryByText(AVISOS_DE_DATOS)).toBeNull();
    nav("Notas");
    fireEvent.click(screen.getAllByText("Física")[0]);
    await screen.findByText("Volver a materias");
    const nota = screen.getAllByLabelText("Nota de la evaluación")[0];
    expect([nota.value, nota.min, nota.getAttribute("aria-invalid")]).toEqual(["0", "0", null]);
  });

  it("se puede digitar un 0.0 como nota: se acepta, se guarda y cuenta en el cálculo", async () => {
    await abrirApp();
    nav("Notas");
    fireEvent.click(screen.getAllByText("Cálculo Integral")[0]);
    await screen.findByText("Volver a materias");
    const nota = screen.getAllByLabelText("Nota de la evaluación")[1];
    fireEvent.change(nota, { target: { value: "0" } });
    expect(nota.value).toBe("0");
    expect(nota.getAttribute("aria-invalid")).toBeNull();
    expect(screen.queryByText(/no cabe en la escala/)).toBeNull();
    await waitFor(() => expect(guardado().materias[0].evaluaciones[1].nota).toBe(0));
    expect(screen.queryByText("Revisa tus notas")).toBeNull();
  });

  it("la nota para aprobar de una materia no puede ser 0: se señala y se vuelve a la general con un clic", async () => {
    await abrirApp();
    nav("Notas");
    fireEvent.click(screen.getAllByText("Cálculo Integral")[0]);
    await screen.findByText("Volver a materias");
    const campo = screen.getByLabelText("Nota mínima para aprobar");
    fireEvent.change(campo, { target: { value: "0" } });
    expect(campo.value).toBe("0"); // no se recorta ni se cambia lo escrito
    await waitFor(() => expect(guardado().materias[0].notaMinima).toBe(0));
    expect(screen.getByText(/Debe ser mayor que 0\.0/)).toBeTruthy();
    expect(screen.getAllByText("Revisa tus notas").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: /Usar la general/ }));
    await waitFor(() => expect(guardado().materias[0].notaMinima).toBeNull());
    expect(screen.queryByText(/Debe ser mayor que/)).toBeNull();
  });

  it("al guardar y volver a abrir un cuaderno migrado no hay avisos", async () => {
    localStorage.setItem(CLAVE, JSON.stringify({ materias: [{ id: "m1", nombre: "Física", notaMinima: 3, evaluaciones: [] }], eventos: [] }));
    await abrirApp();
    await waitFor(() => expect(guardado().schemaVersion).toBe(2));
    cleanup();
    await abrirApp();
    expect(screen.queryByText(AVISOS_DE_DATOS)).toBeNull();
  });

  it("una configuración inválida guardada se reemplaza por la predeterminada, con copia y aviso", async () => {
    const original = datosV2([materia([evalu("a", 50, 4)])], { configuracion: { escala: { min: 5, max: 1, aprobacion: 3, decimales: 1 }, formato: CONFIG_1_5.formato } });
    localStorage.setItem(CLAVE, original);
    await abrirApp();
    expect(screen.getByText(/Corregí datos que no eran válidos/)).toBeTruthy();
    expect(JSON.parse(localStorage.getItem("cuaderno-academico-copia-saneamiento")).crudo).toBe(original);
    await waitFor(() => expect(guardado().configuracion.escala).toEqual(CONFIG_0_5.escala));
  });
});

describe("ajustes: escala de calificación", () => {
  let descargas;
  beforeEach(() => {
    descargas = [];
    window.URL.createObjectURL = (blob) => { descargas.push({ blob }); return "blob:prueba"; };
    window.URL.revokeObjectURL = () => {};
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function () { descargas[descargas.length - 1].nombre = this.download; });
  });
  afterEach(() => { vi.restoreAllMocks(); delete window.URL.createObjectURL; delete window.URL.revokeObjectURL; });

  const abrirAjustes = async () => {
    await abrirApp();
    fireEvent.click(screen.getByRole("button", { name: "Ajustes" }));
    await screen.findByRole("heading", { level: 2, name: "Ajustes" });
  };
  const campo = (nombre) => screen.getByLabelText(nombre);
  const escribir = (nombre, valor) => fireEvent.change(campo(nombre), { target: { value: valor } });
  const valores = () => ["Nota mínima de la escala", "Nota máxima de la escala", "Nota mínima para aprobar", "Decimales permitidos"].map((n) => campo(n).value);
  const copiaEscala = () => JSON.parse(localStorage.getItem("cuaderno-academico-copia-escala"));
  const materia = (evaluaciones, notaMinima = null) => ({ id: "m1", nombre: "Física", notaMinima, evaluaciones });
  const ev = (id, porcentaje, nota) => ({ id, nombre: `P${id}`, porcentaje, nota });
  const aplicar = () => fireEvent.click(boton(/Aplicar la escala/));
  const dialogo = () => screen.findByRole("dialog", { name: "Cambiar la escala de calificación" });
  const ESCALA_0_100 = { min: 0, max: 100, aprobacion: 60, decimales: 0 };

  it("muestra la escala actual y no deja aplicar mientras no haya cambios", async () => {
    await abrirAjustes();
    expect(valores()).toEqual(["0", "5", "3", "1"]);
    expect(screen.getByRole("region", { name: "Escala de calificación" }).textContent).toMatch(/Ahora: 0\.0–5\.0, se aprueba con 3\.0/);
    expect(boton(/Aplicar la escala/).disabled).toBe(true);
    expect(screen.getByText("La escala escrita es la que ya usas.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Ajustes" }).getAttribute("aria-current")).toBe("page");
  });

  it("valida mientras se escribe y explica cada problema", async () => {
    await abrirAjustes();
    escribir("Nota mínima para aprobar", "0");
    expect(screen.getByText(/debe ser mayor que la nota mínima de la escala \(0\)/)).toBeTruthy();
    expect(campo("Nota mínima para aprobar").getAttribute("aria-invalid")).toBe("true");
    expect(boton(/Aplicar la escala/).disabled).toBe(true);
    escribir("Nota mínima para aprobar", "9");
    expect(screen.getByText(/no puede superar la nota máxima de la escala \(5\)/)).toBeTruthy();
    escribir("Nota mínima para aprobar", "3");
    escribir("Nota máxima de la escala", "0");
    expect(screen.getByText("La nota máxima debe ser mayor que la mínima.")).toBeTruthy();
    escribir("Nota máxima de la escala", "5");
    escribir("Decimales permitidos", "9");
    expect(screen.getByText(/entre 0 y 4/)).toBeTruthy();
    escribir("Decimales permitidos", "");
    expect(boton(/Aplicar la escala/).disabled).toBe(true);
    escribir("Decimales permitidos", "1");
    expect(boton(/Aplicar la escala/).disabled).toBe(true); // ya es la escala actual
  });

  it("los decimales de la nota para aprobar deben respetar los permitidos", async () => {
    await abrirAjustes();
    escribir("Nota mínima para aprobar", "3.25");
    expect(screen.getByText(/más decimales de los permitidos \(1\)/)).toBeTruthy();
    escribir("Decimales permitidos", "2");
    expect(screen.queryByText(/más decimales de los permitidos/)).toBeNull();
    expect(boton(/Aplicar la escala/).disabled).toBe(false);
  });

  it("las escalas frecuentes rellenan los cuatro campos", async () => {
    await abrirAjustes();
    fireEvent.click(boton(/^0–100$/));
    expect(valores()).toEqual(["0", "100", "60", "0"]);
    fireEvent.click(boton(/^1–7$/));
    expect(valores()).toEqual(["1", "7", "4", "1"]);
    fireEvent.click(boton(/^1\.0–5\.0$/));
    expect(valores()).toEqual(["1", "5", "3", "1"]);
  });

  it("al cambiar el mínimo o el máximo, la nota para aprobar se sugiere proporcional, salvo que la hayas escrito tú", async () => {
    await abrirAjustes();
    escribir("Nota máxima de la escala", "10");
    expect(campo("Nota mínima para aprobar").value).toBe("6");
    escribir("Nota máxima de la escala", "100");
    expect(campo("Nota mínima para aprobar").value).toBe("60");
    escribir("Nota mínima para aprobar", "55");
    escribir("Nota máxima de la escala", "50");
    expect(campo("Nota mínima para aprobar").value).toBe("55"); // la escribiste tú: no se toca
  });

  it("«Descartar cambios» vuelve a la escala actual", async () => {
    await abrirAjustes();
    fireEvent.click(boton(/^0–100$/));
    fireEvent.click(boton(/Descartar cambios/));
    expect(valores()).toEqual(["0", "5", "3", "1"]);
  });

  it("sin notas registradas, el cambio se aplica directo, con copia previa y sin diálogo", async () => {
    localStorage.setItem(CLAVE, datosV2([materia([ev("a", 100, "")])]));
    await abrirAjustes();
    fireEvent.click(boton(/^0–100$/));
    aplicar();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText(/Listo: tu escala ahora es 0–100/)).toBeTruthy();
    await waitFor(() => expect(guardado().configuracion.escala).toEqual(ESCALA_0_100));
    expect(copiaEscala().crudo).toContain('"max":5'); // la copia es la de antes
  });

  it("con notas: abre la vista previa, convierte proporcionalmente y guarda una copia exacta de lo anterior", async () => {
    const antes = datosV2([materia([ev("a", 50, 3.5), ev("b", 50, "")], 4)]);
    localStorage.setItem(CLAVE, antes);
    await abrirAjustes();
    fireEvent.click(boton(/^0–100$/));
    aplicar();
    const d = await dialogo();
    expect(d.textContent).toMatch(/Vas a pasar de 0\.0–5\.0 \(se aprueba con 3\.0\) a 0–100 \(se aprueba con 60\)/);
    expect(d.textContent).toMatch(/Ya tienes 1 nota registrada y 1 nota para aprobar propia/);
    expect(within(d).getByRole("radio", { name: /Convertirlas proporcionalmente/ }).checked).toBe(true); // lo recomendado va por defecto
    // «Si conservas» muestra el valor EXACTO (3.5), no el redondeado a los decimales de la escala nueva (4)
    expect([...within(d).getByText("Física · Pa").closest("tr").querySelectorAll("td")].map((td) => td.textContent)).toEqual(["Física · Pa", "3.5", "70", "3.5"]);
    fireEvent.click(within(d).getByRole("button", { name: "Aplicar el cambio" }));
    await waitFor(() => expect(guardado().configuracion.escala).toEqual(ESCALA_0_100));
    expect(guardado().materias[0].evaluaciones[0].nota).toBe(70);
    expect(guardado().materias[0].notaMinima).toBe(80);
    expect(screen.queryByRole("dialog")).toBeNull();
    // la copia es EXACTAMENTE lo que había antes
    expect(copiaEscala().crudo).toBe(antes.replace(/^/, ""));
    expect(screen.getByText(/Guardé una copia de tus datos de antes/)).toBeTruthy();
  });

  it("cancelar el diálogo no cambia nada ni deja copia", async () => {
    const antes = datosV2([materia([ev("a", 100, 3.5)])]);
    localStorage.setItem(CLAVE, antes);
    await abrirAjustes();
    fireEvent.click(boton(/^0–100$/));
    aplicar();
    fireEvent.click(within(await dialogo()).getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await new Promise((r) => setTimeout(r, 60));
    expect(localStorage.getItem(CLAVE)).toBe(antes);
    expect(localStorage.getItem("cuaderno-academico-copia-escala")).toBeNull();
  });

  it("conservar los valores: si alguno no cabe, hay que decidir cada uno antes de poder aplicar", async () => {
    localStorage.setItem(CLAVE, datosV2([materia([ev("a", 50, 4.5), ev("b", 50, 3)], 4.5)]));
    await abrirAjustes();
    escribir("Nota máxima de la escala", "4");
    aplicar();
    const d = await dialogo();
    fireEvent.click(within(d).getByRole("radio", { name: /Conservar los valores tal cual/ }));
    expect(d.textContent).toMatch(/2 valores no caben en 0\.0–4\.0/);
    const aplicarCambio = within(d).getByRole("button", { name: "Aplicar el cambio" });
    expect(aplicarCambio.disabled).toBe(true);
    fireEvent.change(within(d).getByLabelText("Qué hacer con la nota Pa de Física"), { target: { value: "ajustar" } });
    expect(aplicarCambio.disabled).toBe(true); // falta la nota para aprobar
    fireEvent.change(within(d).getByLabelText("Qué hacer con la nota para aprobar de Física"), { target: { value: "general" } });
    expect(aplicarCambio.disabled).toBe(false);
    fireEvent.click(aplicarCambio);
    await waitFor(() => expect(guardado().configuracion.escala.max).toBe(4));
    expect(guardado().materias[0].evaluaciones.map((e) => e.nota)).toEqual([4, 3]);
    expect(guardado().materias[0].notaMinima).toBeNull();
  });

  it("conservar dejando una nota «pendiente» la deja sin nota, sin tocar las demás", async () => {
    localStorage.setItem(CLAVE, datosV2([materia([ev("a", 50, 4.5), ev("b", 50, 3)])]));
    await abrirAjustes();
    escribir("Nota máxima de la escala", "4");
    aplicar();
    const d = await dialogo();
    fireEvent.click(within(d).getByRole("radio", { name: /Conservar los valores tal cual/ }));
    fireEvent.change(within(d).getByLabelText("Qué hacer con la nota Pa de Física"), { target: { value: "pendiente" } });
    fireEvent.click(within(d).getByRole("button", { name: "Aplicar el cambio" }));
    await waitFor(() => expect(guardado().configuracion.escala.max).toBe(4));
    expect(guardado().materias[0].evaluaciones.map((e) => e.nota)).toEqual(["", 3]);
  });

  it("conservar cuando todo cabe no pide nada y no cambia ninguna nota", async () => {
    localStorage.setItem(CLAVE, datosV2([materia([ev("a", 100, 3.5)])]));
    await abrirAjustes();
    fireEvent.click(boton(/^0–100$/));
    aplicar();
    const d = await dialogo();
    fireEvent.click(within(d).getByRole("radio", { name: /Conservar los valores tal cual/ }));
    expect(d.textContent).toMatch(/Todos los valores caben en la escala nueva/);
    fireEvent.click(within(d).getByRole("button", { name: "Aplicar el cambio" }));
    await waitFor(() => expect(guardado().configuracion.escala).toEqual(ESCALA_0_100));
    expect(guardado().materias[0].evaluaciones[0].nota).toBe(3.5);
  });

  it("de 0.0–5.0 a 1.0–5.0 conservando, el 0.0 se decide a mano (nada se sube en silencio)", async () => {
    localStorage.setItem(CLAVE, datosV2([materia([ev("a", 50, 0), ev("b", 50, 4)])]));
    await abrirAjustes();
    fireEvent.click(boton(/^1\.0–5\.0$/));
    aplicar();
    const d = await dialogo();
    fireEvent.click(within(d).getByRole("radio", { name: /Conservar los valores tal cual/ }));
    expect(within(d).getByRole("button", { name: "Aplicar el cambio" }).disabled).toBe(true);
    expect(d.textContent).toMatch(/1 valor no cabe en 1\.0–5\.0/);
    fireEvent.change(within(d).getByLabelText("Qué hacer con la nota Pa de Física"), { target: { value: "ajustar" } });
    expect(d.textContent).toMatch(/Llevarla al límite de la escala \(1\.0\)/);
    fireEvent.click(within(d).getByRole("button", { name: "Aplicar el cambio" }));
    await waitFor(() => expect(guardado().configuracion.escala.min).toBe(1));
    expect(guardado().materias[0].evaluaciones.map((e) => e.nota)).toEqual([1, 4]);
  });

  it("solo cambiar la nota para aprobar no toca ninguna nota y se aplica directo", async () => {
    localStorage.setItem(CLAVE, datosV2([materia([ev("a", 100, 3.5)])]));
    await abrirAjustes();
    escribir("Nota mínima para aprobar", "3.5");
    aplicar();
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(guardado().configuracion.escala.aprobacion).toBe(3.5));
    expect(guardado().materias[0].evaluaciones[0].nota).toBe(3.5);
  });

  it("bajar los decimales avisa de las notas con más decimales y conserva su valor exacto", async () => {
    localStorage.setItem(CLAVE, datosV2([materia([ev("a", 50, 3.45), ev("b", 50, 4)])], { configuracion: { escala: { min: 0, max: 5, aprobacion: 3, decimales: 2 }, formato: CONFIG_0_5.formato } }));
    await abrirAjustes();
    escribir("Decimales permitidos", "1");
    aplicar();
    expect(screen.getByText(/Una nota tiene más decimales de los que se muestran: se conserva su valor exacto/)).toBeTruthy();
    await waitFor(() => expect(guardado().configuracion.escala.decimales).toBe(1));
    expect(guardado().materias[0].evaluaciones[0].nota).toBe(3.45);
  });

  it("si no se puede guardar la copia previa, NO se cambia nada y se explica", async () => {
    const antes = datosV2([materia([ev("a", 100, "")])]);
    localStorage.setItem(CLAVE, antes);
    await abrirAjustes();
    const original = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (k, v) {
      if (k.includes("copia")) throw new DOMException("quota", "QuotaExceededError");
      return original.call(this, k, v);
    });
    fireEvent.click(boton(/^0–100$/));
    aplicar();
    expect(screen.getByRole("alert").textContent).toMatch(/No pude guardar una copia de tus datos antes del cambio, así que no cambié nada/);
    await new Promise((r) => setTimeout(r, 60));
    expect(localStorage.getItem(CLAVE)).toBe(antes);
    expect(guardado().configuracion.escala.max).toBe(5);
  });

  it("se puede volver a los datos de antes del cambio, y también regresar a lo que había (nada se pierde)", async () => {
    localStorage.setItem(CLAVE, datosV2([materia([ev("a", 100, 3.5)])]));
    await abrirAjustes();
    expect(screen.queryByRole("region", { name: "Volver a la escala anterior" })).toBeNull();
    fireEvent.click(boton(/^0–100$/));
    aplicar();
    fireEvent.click(within(await dialogo()).getByRole("button", { name: "Aplicar el cambio" }));
    await waitFor(() => expect(guardado().materias[0].evaluaciones[0].nota).toBe(70));

    const tarjeta = screen.getByRole("region", { name: "Volver a la escala anterior" });
    expect(tarjeta.textContent).toMatch(/copia de tus datos con la escala 0\.0–5\.0/);
    fireEvent.click(within(tarjeta).getByRole("button", { name: "Volver a esos datos" }));
    expect(guardado().materias[0].evaluaciones[0].nota).toBe(70); // un solo toque no cambia nada
    fireEvent.click(within(tarjeta).getByRole("button", { name: /Toca otra vez/ }));
    await waitFor(() => expect(guardado().materias[0].evaluaciones[0].nota).toBe(3.5));
    expect(guardado().configuracion.escala.max).toBe(5);
    expect(valores()).toEqual(["0", "5", "3", "1"]);

    // ahora la copia es la de 0–100: se puede regresar
    expect(screen.getByRole("region", { name: "Volver a la escala anterior" }).textContent).toMatch(/escala 0–100/);
    fireEvent.click(boton(/Volver a esos datos/));
    fireEvent.click(boton(/Toca otra vez/));
    await waitFor(() => expect(guardado().materias[0].evaluaciones[0].nota).toBe(70));
    expect(guardado().configuracion.escala).toEqual(ESCALA_0_100);
  });

  it("volver atrás no se hace si no se puede guardar una copia de lo actual", async () => {
    localStorage.setItem(CLAVE, datosV2([materia([ev("a", 100, 3.5)])]));
    await abrirAjustes();
    fireEvent.click(boton(/^0–100$/));
    aplicar();
    fireEvent.click(within(await dialogo()).getByRole("button", { name: "Aplicar el cambio" }));
    await waitFor(() => expect(guardado().materias[0].evaluaciones[0].nota).toBe(70));
    const original = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (k, v) {
      if (k.includes("copia")) throw new DOMException("quota", "QuotaExceededError");
      return original.call(this, k, v);
    });
    fireEvent.click(boton(/Volver a esos datos/));
    fireEvent.click(boton(/Toca otra vez/));
    expect(screen.getByRole("alert").textContent).toMatch(/no cambié nada/);
    expect(guardado().materias[0].evaluaciones[0].nota).toBe(70);
  });

  it("el formato cambia lo que se ve, no las notas, y se guarda al instante", async () => {
    localStorage.setItem(CLAVE, datosV2([materia([ev("a", 100, 3.5)])]));
    await abrirAjustes();
    expect(screen.getByText("2.1")).toBeTruthy(); // el ejemplo: 42 % de la escala
    fireEvent.change(screen.getByLabelText("Separador decimal"), { target: { value: "," } });
    fireEvent.click(screen.getByLabelText("Mostrar la escala junto a la nota"));
    expect(screen.getByText("2,1 / 5")).toBeTruthy();
    await waitFor(() => expect(guardado().configuracion.formato).toEqual({ separador: ",", mostrarEscala: true }));
    expect(guardado().materias[0].evaluaciones[0].nota).toBe(3.5);
    expect(localStorage.getItem("cuaderno-academico-copia-escala")).toBeNull(); // no es un cambio de escala
  });

  it("el ejemplo de formato se mantiene dentro del rango en escalas distintas de 0–5 (1–5, 0–100 y 8–10)", async () => {
    await abrirAjustes();
    // 1–5: 1 + 4 * 0.42 = 2.68 → 2.7
    fireEvent.click(boton(/^1\.0–5\.0$/));
    expect(screen.getByText("2.7")).toBeTruthy();
    // 0–100: 0 + 100 * 0.42 = 42
    fireEvent.click(boton(/^0–100$/));
    expect(screen.getByText("42")).toBeTruthy();
    // 8–10: 8 + 2 * 0.42 = 8.84 → 8.8 (antes daba 7.56, fuera de la escala)
    escribir("Decimales permitidos", "1");
    escribir("Nota mínima de la escala", "8");
    escribir("Nota máxima de la escala", "10");
    escribir("Nota mínima para aprobar", "9");
    expect(screen.getByText("8.8")).toBeTruthy();
  });

  it("el texto explicativo de la nota mínima refleja dinámicamente la escala activa (0–5, 1–5 y 0–100)", async () => {
    localStorage.setItem(CLAVE, datosV2([]));
    await abrirAjustes();
    const region = () => screen.getByRole("region", { name: "Escala de calificación" }).textContent;
    expect(region()).toContain("La nota mínima de la escala (0.0) puede ser una nota válida; lo que no puede ser igual a la mínima es la nota para aprobar.");

    cleanup();
    localStorage.setItem(CLAVE, datosV2([], { configuracion: CONFIG_1_5 }));
    await abrirAjustes();
    expect(region()).toContain("La nota mínima de la escala (1.0) puede ser una nota válida; lo que no puede ser igual a la mínima es la nota para aprobar.");

    cleanup();
    localStorage.setItem(CLAVE, datosV2([], { configuracion: { escala: ESCALA_0_100, formato: { separador: ",", mostrarEscala: true } } }));
    await abrirAjustes();
    expect(region()).toContain("La nota mínima de la escala (0) puede ser una nota válida; lo que no puede ser igual a la mínima es la nota para aprobar.");
  });

  it("la vista previa de cambio de escala usa estaEnEscala: marca notas fuera de rango y tolera ruido de coma flotante", async () => {
    localStorage.setItem(CLAVE, datosV2([
      materia([
        ev("a", 50, 0.5),             // fuera de 1.0–5.0
        ev("b", 50, 1 - 1e-10),       // ligeramente bajo 1.0, pero dentro de la tolerancia de estaEnEscala
      ]),
    ]));
    await abrirAjustes();
    fireEvent.click(boton(/^1\.0–5\.0$/));
    aplicar();
    const d = await dialogo();
    const filas = within(d).getAllByRole("row");
    expect(filas[1].textContent).toContain("(no cabe)");
    expect(filas[2].textContent).not.toContain("(no cabe)");
  });

  it("la sugerencia automática de aprobación respeta los decimales permitidos", async () => {
    localStorage.setItem(CLAVE, datosV2([], { configuracion: { escala: { min: 0, max: 7, aprobacion: 4, decimales: 1 }, formato: CONFIG_0_5.formato } }));
    await abrirAjustes();
    escribir("Nota máxima de la escala", "10");
    // 4 de 0–7 → 5.7142857... en 0–10, redondeado a 1 decimal → 5.7 (válido)
    expect(campo("Nota mínima para aprobar").value).toBe("5.7");
    expect(campo("Nota mínima para aprobar").getAttribute("aria-invalid")).toBeNull();
    expect(boton(/Aplicar la escala/).disabled).toBe(false);
  });

  it("actualiza la sugerencia de aprobación al cambiar decimales, salvo si se editó manualmente", async () => {
    localStorage.setItem(CLAVE, datosV2([], { configuracion: { escala: { min: 0, max: 7, aprobacion: 4, decimales: 1 }, formato: CONFIG_0_5.formato } }));
    await abrirAjustes();
    escribir("Nota máxima de la escala", "10");
    expect(campo("Nota mínima para aprobar").value).toBe("5.7");

    escribir("Decimales permitidos", "");
    expect(campo("Nota mínima para aprobar").value).toBe("5.7"); // estado transitorio: no ensucia el campo
    escribir("Decimales permitidos", "2");
    expect(campo("Nota mínima para aprobar").value).toBe("5.71");
    escribir("Decimales permitidos", "0");
    expect(campo("Nota mínima para aprobar").value).toBe("6");

    // Si el estudiante la edita manualmente, cambiar decimales no la sobrescribe
    escribir("Decimales permitidos", "2");
    expect(campo("Nota mínima para aprobar").value).toBe("5.71");
    escribir("Nota mínima para aprobar", "6.25");
    escribir("Decimales permitidos", "0");
    expect(campo("Nota mínima para aprobar").value).toBe("6.25");
    expect(campo("Nota mínima para aprobar").getAttribute("aria-invalid")).toBe("true");
  });

  /* ---------- la escala viaja con el respaldo y con la copia «anterior» ---------- */
  const abrirInicio = async () => { await abrirApp(); };
  const archivoRespaldo = (contenido) => new File([JSON.stringify(contenido)], "respaldo.json", { type: "application/json" });
  const respaldo = (extra = {}) => ({ aplicacion: "cuaderno-academico", version: 1, exportadoEn: new Date().toISOString(), materias: [{ id: "r1", nombre: "Biología", notaMinima: null, evaluaciones: [{ id: "x", nombre: "P1", porcentaje: 100, nota: 72 }] }], eventos: [], ...extra });

  it("el respaldo que se descarga incluye la escala del cuaderno", async () => {
    localStorage.setItem(CLAVE, datosV2([materia([ev("a", 100, 70)])], { configuracion: { escala: ESCALA_0_100, formato: CONFIG_0_5.formato } }));
    await abrirInicio();
    fireEvent.click(boton(/Descargar respaldo/));
    const contenido = JSON.parse(await leerArchivoTexto(descargas[0].blob));
    expect(contenido.configuracion.escala).toEqual(ESCALA_0_100);
  });

  it("importar un respaldo hecho con OTRA escala avisa y, al confirmar, el cuaderno pasa a esa escala", async () => {
    localStorage.setItem(CLAVE, datosV2([materia([ev("a", 100, 3.5)])]));
    await abrirInicio();
    fireEvent.change(screen.getByLabelText("Archivo de respaldo"), { target: { files: [archivoRespaldo(respaldo({ configuracion: { escala: ESCALA_0_100, formato: CONFIG_0_5.formato } }))] } });
    const d = await screen.findByRole("dialog", { name: "Importar respaldo" });
    expect(d.textContent).toMatch(/Este respaldo usa otra escala \(0–100, se aprueba con 60\) y la tuya es 0\.0–5\.0, se aprueba con 3/);
    fireEvent.click(within(d).getByRole("button", { name: "Reemplazar mis datos" }));
    await waitFor(() => expect(guardado().configuracion.escala).toEqual(ESCALA_0_100));
    expect(guardado().materias[0].evaluaciones[0].nota).toBe(72);
    expect(screen.queryByText("Revisa tus notas")).toBeNull();
  });

  it("un respaldo sin escala avisa que se leerá con la tuya, y no cambia tu escala", async () => {
    localStorage.setItem(CLAVE, datosV2([materia([ev("a", 100, 3.5)])]));
    await abrirInicio();
    fireEvent.change(screen.getByLabelText("Archivo de respaldo"), { target: { files: [archivoRespaldo(respaldo())] } });
    const d = await screen.findByRole("dialog", { name: "Importar respaldo" });
    expect(d.textContent).toMatch(/Este respaldo no indica con qué escala se hicieron sus notas: se leerán con la tuya/);
    fireEvent.click(within(d).getByRole("button", { name: "Reemplazar mis datos" }));
    await waitFor(() => expect(guardado().materias[0].nombre).toBe("Biología"));
    expect(guardado().configuracion.escala.max).toBe(5);
    expect(screen.getAllByText("Revisa tus notas").length).toBeGreaterThan(0); // el 72 no cabe en 0–5: se señala, no se recorta
    expect(guardado().materias[0].evaluaciones[0].nota).toBe(72);
  });

  it("«Volver a esos datos» tras importar también devuelve la escala que tenías", async () => {
    localStorage.setItem(CLAVE, datosV2([materia([ev("a", 100, 3.5)])]));
    await abrirInicio();
    fireEvent.change(screen.getByLabelText("Archivo de respaldo"), { target: { files: [archivoRespaldo(respaldo({ configuracion: { escala: ESCALA_0_100, formato: CONFIG_0_5.formato } }))] } });
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Importar respaldo" })).getByRole("button", { name: "Reemplazar mis datos" }));
    await waitFor(() => expect(guardado().configuracion.escala.max).toBe(100));
    fireEvent.click(boton(/Volver a esos datos/));
    fireEvent.click(boton(/Toca de nuevo para restaurar/));
    await waitFor(() => expect(guardado().configuracion.escala.max).toBe(5));
    expect(guardado().materias[0].evaluaciones[0].nota).toBe(3.5);
  });

  it("ModalImportar detecta diferencias solo en decimales y en formato, y calla si todo coincide", async () => {
    localStorage.setItem(CLAVE, datosV2([materia([ev("a", 100, 3.5)])]));
    await abrirInicio();
    const archivo = screen.getByLabelText("Archivo de respaldo");

    // Configuración idéntica (incluidos decimales y formato): sin aviso de escala/formato
    fireEvent.change(archivo, { target: { files: [archivoRespaldo(respaldo({ configuracion: CONFIG_0_5 }))] } });
    let d = await screen.findByRole("dialog", { name: "Importar respaldo" });
    expect(within(d).queryByRole("note")).toBeNull();
    fireEvent.click(within(d).getByRole("button", { name: "Cancelar" }));

    // Difiere solo en decimales (0–5 con 2 decimales vs 1 decimal)
    fireEvent.change(archivo, { target: { files: [archivoRespaldo(respaldo({ configuracion: { escala: { ...CONFIG_0_5.escala, decimales: 2 }, formato: CONFIG_0_5.formato } }))] } });
    d = await screen.findByRole("dialog", { name: "Importar respaldo" });
    expect(within(d).getByRole("note").textContent).toMatch(/distinta cantidad de decimales \(2 decimales en el respaldo; 1 decimal en tu cuaderno\)/);
    fireEvent.click(within(d).getByRole("button", { name: "Cancelar" }));

    // Difiere solo en formato (coma decimal y escala visible)
    fireEvent.change(archivo, { target: { files: [archivoRespaldo(respaldo({ configuracion: { escala: CONFIG_0_5.escala, formato: { separador: ",", mostrarEscala: true } } }))] } });
    d = await screen.findByRole("dialog", { name: "Importar respaldo" });
    expect(within(d).getByRole("note").textContent).toMatch(/otro formato de presentación \(coma decimal, con escala visible\)/);
    fireEvent.click(within(d).getByRole("button", { name: "Cancelar" }));
  });

  it("ModalImportar avisa si se ajustaron valores inválidos al leer el respaldo", async () => {
    localStorage.setItem(CLAVE, datosV2([materia([ev("a", 100, 3.5)])]));
    await abrirInicio();
    const conAjustes = respaldo({
      configuracion: CONFIG_0_5,
      materias: [{ id: "r1", nombre: "Biología", notaMinima: null, evaluaciones: [{ id: "x", nombre: "P1", porcentaje: 150, nota: 3.5 }] }],
    });
    fireEvent.change(screen.getByLabelText("Archivo de respaldo"), { target: { files: [archivoRespaldo(conAjustes)] } });
    const d = await screen.findByRole("dialog", { name: "Importar respaldo" });
    expect(d.textContent).toContain("Se ajustó 1 valor que no era válido.");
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

  it("los porcentajes se limitan al escribir; una nota fuera de la escala NO se recorta: se señala", async () => {
    await abrirApp();
    nav("Notas");
    fireEvent.click(screen.getAllByText("Cálculo Integral")[0]);
    await screen.findByText("Volver a materias");
    const nota = screen.getAllByLabelText("Nota de la evaluación")[0];
    fireEvent.change(nota, { target: { value: "9" } });
    expect(nota.value).toBe("9"); // se conserva lo escrito
    expect(nota.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText(/no cabe en la escala 0\.0–5\.0/)).toBeTruthy();
    await waitFor(() => expect(guardado().materias[0].evaluaciones[0].nota).toBe(9));
    fireEvent.change(nota, { target: { value: "4" } }); // al corregirla, el aviso desaparece
    expect(screen.queryByText(/no cabe en la escala/)).toBeNull();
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

  it("renombrar una materia conserva su id, notas y evaluaciones, actualiza las vistas y persiste al recargar", async () => {
    const original = {
      id: "mat-calc-1",
      nombre: "Cálculo Integral",
      notaMinima: 3.5,
      evaluaciones: [
        { id: "e1", nombre: "Parcial 1", porcentaje: 40, nota: 4.2 },
        { id: "e2", nombre: "Final", porcentaje: 60, nota: "" },
      ],
    };
    localStorage.setItem(CLAVE, datosV2([original]));
    await abrirApp();
    nav("Notas");
    fireEvent.click(screen.getAllByText("Cálculo Integral")[0]);
    await screen.findByText("Volver a materias");

    fireEvent.click(screen.getByRole("button", { name: "Renombrar materia" }));
    const campoNombre = screen.getByLabelText("Nuevo nombre de la materia");
    expect(campoNombre.value).toBe("Cálculo Integral");
    fireEvent.change(campoNombre, { target: { value: "  Cálculo II  " } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByRole("heading", { level: 2, name: "Cálculo II" })).toBeTruthy();
    await waitFor(() => expect(guardado().materias[0]).toEqual({ ...original, nombre: "Cálculo II" }));

    // Se refleja inmediatamente en la tarjeta de Notas y en Inicio
    fireEvent.click(screen.getByText("Volver a materias"));
    expect(screen.getByText("Cálculo II")).toBeTruthy();
    expect(screen.queryByText("Cálculo Integral")).toBeNull();
    nav("Inicio");
    expect(screen.getByText("Cálculo II")).toBeTruthy();

    // Persiste después de recargar
    cleanup();
    await abrirApp();
    expect(screen.getByText("Cálculo II")).toBeTruthy();
    expect(guardado().materias[0].id).toBe("mat-calc-1");
    expect(guardado().materias[0].evaluaciones).toEqual(original.evaluaciones);
  });

  it("renombrar una materia rechaza nombres vacíos, solo espacios y duplicados de otra materia", async () => {
    localStorage.setItem(CLAVE, datosV2([
      { id: "m1", nombre: "Cálculo", notaMinima: null, evaluaciones: [] },
      { id: "m2", nombre: "Física", notaMinima: null, evaluaciones: [] },
    ]));
    await abrirApp();
    nav("Notas");
    fireEvent.click(screen.getAllByText("Cálculo")[0]);
    await screen.findByText("Volver a materias");

    fireEvent.click(screen.getByRole("button", { name: "Renombrar materia" }));
    const campoNombre = screen.getByLabelText("Nuevo nombre de la materia");

    // Vacío
    fireEvent.change(campoNombre, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    expect(screen.getByRole("alert").textContent).toBe("Escribe un nombre para la materia.");

    // Solo espacios
    fireEvent.change(campoNombre, { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    expect(screen.getByRole("alert").textContent).toBe("Escribe un nombre para la materia.");

    // Duplicado respecto a otra materia (sin importar mayúsculas ni espacios)
    fireEvent.change(campoNombre, { target: { value: "  física  " } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    expect(screen.getByRole("alert").textContent).toBe("Ya tienes otra materia con ese nombre.");
    expect(guardado().materias[0].nombre).toBe("Cálculo");

    // Cancelar con Escape conserva el nombre original
    fireEvent.keyDown(campoNombre, { key: "Escape" });
    expect(screen.getByRole("heading", { level: 2, name: "Cálculo" })).toBeTruthy();

    // Se permite ajustar mayúsculas/minúsculas de la propia materia
    fireEvent.click(screen.getByRole("button", { name: "Renombrar materia" }));
    fireEvent.change(screen.getByLabelText("Nuevo nombre de la materia"), { target: { value: "CÁLCULO" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    expect(await screen.findByRole("heading", { level: 2, name: "CÁLCULO" })).toBeTruthy();
    await waitFor(() => expect(guardado().materias[0].nombre).toBe("CÁLCULO"));
    expect(guardado().materias[0].id).toBe("m1");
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
  const abrirMateria = async () => {
    await abrirApp();
    nav("Notas");
    fireEvent.click(screen.getAllByText("Cálculo Integral")[0]);
    await screen.findByText("Volver a materias");
    return screen.getByLabelText("Nota mínima para aprobar");
  };

  it("sin valor propio muestra la general del cuaderno y no guarda nada propio", async () => {
    const campo = await abrirMateria();
    expect(campo.value).toBe("3");
    expect(screen.getByText("Es la general del cuaderno")).toBeTruthy();
    expect(guardado().materias[0].notaMinima).toBeNull();
  });

  it("al vaciar el campo no se guarda 0 y al salir vuelve al último valor válido", async () => {
    const campo = await abrirMateria();
    fireEvent.change(campo, { target: { value: "" } });
    expect(campo.value).toBe("");
    expect(guardado().materias[0].notaMinima).toBeNull();
    fireEvent.blur(campo);
    expect(campo.value).toBe("3");
  });

  it("guarda un valor propio, NO recorta uno fuera de la escala (lo señala) y se puede volver a la general", async () => {
    const campo = await abrirMateria();
    fireEvent.change(campo, { target: { value: "3.5" } });
    await waitFor(() => expect(guardado().materias[0].notaMinima).toBe(3.5));
    expect(screen.getByRole("button", { name: /Usar la general \(3\.0\)/ })).toBeTruthy();

    fireEvent.change(campo, { target: { value: "9" } });
    expect(campo.value).toBe("9"); // no se recorta
    await waitFor(() => expect(guardado().materias[0].notaMinima).toBe(9));
    expect(screen.getByText(/Fuera de la escala 0\.0–5\.0/)).toBeTruthy();
    expect(screen.getAllByText("Revisa tus notas").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: /Usar la general/ }));
    await waitFor(() => expect(guardado().materias[0].notaMinima).toBeNull());
    expect(campo.value).toBe("3");
    expect(screen.getByText("Es la general del cuaderno")).toBeTruthy();
    expect(screen.queryByText(/Fuera de la escala/)).toBeNull();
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
    expect(screen.getByText(/alcanzarías como máximo 2\.75/)).toBeTruthy();
    expect(screen.getByRole("slider", { name: /Nota que sacarías/ }).value).toBe("5");
  });

  it("muestra sin ruido porcentajes decimales pequeños en «Sin repartir» y en el panel de estado", async () => {
    guardarMateria([ev("a", "Parcial", 33.33, 3.5), ev("b", "Taller", 66.27, "")]);
    await abrirMateria();
    expect(screen.getByText("0.4%")).toBeTruthy(); // sin repartir: 100 - (33.33 + 66.27) = 0.4
    expect(screen.getByText(/33\.33% · 3\.5/)).toBeTruthy();
    expect(screen.getByText(/66\.27% · —/)).toBeTruthy();
    expect(within(screen.getByText("Evaluado").parentElement).getByText("33.33%")).toBeTruthy(); // resumen: Evaluado
    expect(within(screen.getByText("Pendiente").parentElement).getByText("66.67%")).toBeTruthy(); // resumen: Pendiente
    expect(screen.getAllByText(/en el 66\.67% que falta/).length).toBeGreaterThan(0);
  });

  it("muestra porcentajes decimales consistentes en tarjetas de Notas e Inicio", async () => {
    localStorage.setItem(CLAVE, datosV2([{ id: "m1", nombre: "Física", notaMinima: null, evaluaciones: [ev("a", "P1", 33.33, 3.5), ev("b", "P2", 66.67, "")] }]));
    await abrirApp();
    expect(screen.getByText("Evaluado 33.33%")).toBeTruthy();
    nav("Notas");
    expect(screen.getByText("Evaluado 33.33%")).toBeTruthy();
    expect(screen.getByText(/en el 66\.67% restante/)).toBeTruthy();
  });

  it("distribución > 100%: oculta simulador y proyecciones engañosas, y se recupera al corregir porcentajes", async () => {
    guardarMateria([ev("a", "Parcial 1", 60, 4.0), ev("b", "Parcial 2", 60, "")]);
    await abrirMateria();

    expect(screen.getAllByText("Revisa los porcentajes").length).toBeGreaterThan(0);
    expect(screen.getByText("La distribución supera el 100% (lleva 120%). Corrige los porcentajes para consultar una proyección confiable.")).toBeTruthy();
    expect(screen.queryByRole("slider", { name: /Nota que sacarías/ })).toBeNull();
    expect(screen.queryByText("1.50")).toBeNull();
    expect(within(screen.getByText("Nota acumulada").parentElement).getByText("—")).toBeTruthy();
    expect(within(screen.getByText("Máximo posible").parentElement).getByText("—")).toBeTruthy();

    // En tarjetas de Notas e Inicio tampoco muestra proyecciones engañosas
    fireEvent.click(screen.getByText("Volver a materias"));
    expect(screen.getByText("Revisa los porcentajes")).toBeTruthy();
    expect(screen.getByText("Porcentajes: 120%")).toBeTruthy();
    expect(screen.queryByText(/Necesitas aprox\./)).toBeNull();

    nav("Inicio");
    expect(screen.getByText("Revisa los porcentajes")).toBeTruthy();
    expect(screen.getByText("120%")).toBeTruthy();

    // Recuperación automática al corregir el porcentaje de 60 a 40 (total = 100%)
    nav("Notas");
    fireEvent.click(screen.getAllByText("Estadística")[0]);
    await screen.findByText("Volver a materias");
    const porcentajes = screen.getAllByLabelText("Porcentaje de la evaluación");
    fireEvent.change(porcentajes[1], { target: { value: "40" } });

    expect(screen.queryByText("Revisa los porcentajes")).toBeNull();
    expect(screen.getByText("Distribución completa.")).toBeTruthy();
    expect(screen.getByRole("slider", { name: /Nota que sacarías/ })).toBeTruthy();
    expect(screen.getByText("1.50")).toBeTruthy();
    expect(within(screen.getByText("Nota acumulada").parentElement).getByText("2.40")).toBeTruthy();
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

  it("el ejemplo del simulador en la guía se adapta a la escala, decimales y separador configurados", async () => {
    localStorage.setItem(CLAVE, datosV2([], { configuracion: CONFIG_0_5 }));
    await abrirApp();
    expect(screen.getByText(/¿qué pasa si saco 4\.0\?/)).toBeTruthy();

    cleanup();
    localStorage.setItem(CLAVE, datosV2([], {
      configuracion: {
        escala: { min: 0, max: 10, aprobacion: 6, decimales: 2 },
        formato: { separador: ",", mostrarEscala: true },
      },
    }));
    await abrirApp();
    expect(screen.getByText(/¿qué pasa si saco 8,00 \/ 10\?/)).toBeTruthy();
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

  it("los tres diálogos reales (EventoModal, ModalImportar y DialogoCambioEscala) atrapan y restauran el foco", async () => {
    localStorage.setItem(CLAVE, datosV2([{ id: "m1", nombre: "Física", notaMinima: null, evaluaciones: [{ id: "e1", nombre: "P1", porcentaje: 100, nota: 3.5 }] }]));
    await abrirApp();

    // 1. EventoModal
    nav("Calendario");
    const btnEvento = boton(/Nuevo evento/);
    btnEvento.focus();
    fireEvent.click(btnEvento);
    let d = await screen.findByRole("dialog", { name: "Nuevo evento" });
    expect(d.contains(document.activeElement)).toBe(true);
    const cerrarEv = within(d).getByRole("button", { name: "Cerrar" });
    const guardarEv = within(d).getByRole("button", { name: "Guardar" });
    guardarEv.focus();
    fireEvent.keyDown(guardarEv, { key: "Tab" });
    expect(document.activeElement).toBe(cerrarEv);
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.activeElement).toBe(btnEvento);

    // 2. ModalImportar
    nav("Inicio");
    const btnImportar = boton(/Importar desde archivo/);
    btnImportar.focus();
    const archivo = new File([JSON.stringify({ aplicacion: "cuaderno-academico", version: 1, materias: [], eventos: [] })], "r.json", { type: "application/json" });
    fireEvent.change(screen.getByLabelText("Archivo de respaldo"), { target: { files: [archivo] } });
    d = await screen.findByRole("dialog", { name: "Importar respaldo" });
    expect(d.contains(document.activeElement)).toBe(true);
    const reemplazarBtn = within(d).getByRole("button", { name: "Reemplazar mis datos" });
    reemplazarBtn.focus();
    fireEvent.keyDown(reemplazarBtn, { key: "Tab" });
    expect(document.activeElement).toBe(within(d).getByRole("button", { name: "Cerrar" }));
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.activeElement).toBe(btnImportar);

    // 3. DialogoCambioEscala
    fireEvent.click(screen.getByRole("button", { name: "Ajustes" }));
    await screen.findByRole("heading", { level: 2, name: "Ajustes" });
    fireEvent.click(boton(/^0–100$/));
    const btnAplicar = boton(/Aplicar la escala/);
    btnAplicar.focus();
    fireEvent.click(btnAplicar);
    d = await screen.findByRole("dialog", { name: "Cambiar la escala de calificación" });
    expect(d.contains(document.activeElement)).toBe(true);
    const aplicarBtn = within(d).getByRole("button", { name: "Aplicar el cambio" });
    aplicarBtn.focus();
    fireEvent.keyDown(aplicarBtn, { key: "Tab" });
    expect(document.activeElement).toBe(within(d).getByRole("button", { name: "Cerrar" }));
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.activeElement).toBe(btnAplicar);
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

describe("sincronización segura entre pestañas", () => {
  const hoyIso = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const emitirStorage = (key, newValue, storageArea = localStorage) => {
    const ev = new StorageEvent("storage", { key, newValue, storageArea });
    window.dispatchEvent(ev);
  };
  const materia = (id, nombre, evals = []) => ({ id, nombre, notaMinima: null, evaluaciones: evals });
  const evento = (id, titulo, fecha = hoyIso()) => ({
    id, titulo, fecha, hora: "", tipo: "Examen", prioridad: "Alta", descripcion: "", completado: false,
  });

  it("detecta un cambio externo válido y actualiza materias, eventos y configuración sin recargar", async () => {
    localStorage.setItem(CLAVE, datosV2([materia("m1", "Cálculo")]));
    await abrirApp();
    expect(screen.getByText("Cálculo")).toBeTruthy();

    const nuevaConfig = { escala: { min: 0, max: 100, aprobacion: 60, decimales: 0 }, formato: { separador: ",", mostrarEscala: true } };
    const externo = datosV2(
      [materia("m2", "Álgebra", [{ id: "e1", nombre: "P1", porcentaje: 50, nota: 70 }, { id: "e2", nombre: "P2", porcentaje: 50, nota: "" }])],
      { eventos: [evento("ev1", "Parcial de Álgebra")], configuracion: nuevaConfig },
    );
    localStorage.setItem(CLAVE, externo);
    emitirStorage(CLAVE, externo);

    expect(await screen.findByText("Álgebra")).toBeTruthy();
    expect(screen.getByText("Parcial de Álgebra")).toBeTruthy();
    // Configuración/escala actualizada en la interfaz (formato con coma y "/ 100")
    expect(screen.getByText("50,00 / 100")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    // No sobrescribe ni altera los datos externos
    expect(localStorage.getItem(CLAVE)).toBe(externo);
  });

  it("ignora eventos storage de otras claves y de sessionStorage", async () => {
    localStorage.setItem(CLAVE, datosV2([materia("m1", "Cálculo")]));
    await abrirApp();

    const otra = datosV2([materia("m9", "Invasora")]);
    emitirStorage("otra-clave", otra, localStorage);
    emitirStorage("cuaderno-academico-respaldo", JSON.stringify({ fecha: hoyIso() }), localStorage);
    emitirStorage(CLAVE, otra, sessionStorage);

    expect(screen.getByText("Cálculo")).toBeTruthy();
    expect(screen.queryByText("Invasora")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("datos externos inválidos o eliminados no reemplazan el estado actual y pausan el guardado automático", async () => {
    localStorage.setItem(CLAVE, datosV2([materia("m1", "Cálculo")]));
    await abrirApp();

    localStorage.setItem(CLAVE, "{{{ corrupto");
    emitirStorage(CLAVE, "{{{ corrupto");

    const aviso = await screen.findByRole("alert");
    expect(aviso.textContent).toMatch(/Otra pestaña dejó datos inválidos o incompatibles/);
    expect(screen.getByText("Cálculo")).toBeTruthy();

    // Editar localmente mientras hay conflicto NO sobrescribe el contenido guardado
    nav("Notas");
    fireEvent.click(boton(/Nueva materia/));
    fireEvent.change(screen.getByPlaceholderText(/Nombre de la materia/), { target: { value: "Química" } });
    fireEvent.click(screen.getByRole("button", { name: "Crear" }));
    expect(await screen.findByRole("heading", { name: "Química" })).toBeTruthy();
    expect(localStorage.getItem(CLAVE)).toBe("{{{ corrupto");

    // También detecta si otra pestaña borró la clave principal
    localStorage.removeItem(CLAVE);
    emitirStorage(CLAVE, null);
    expect((await screen.findByRole("alert")).textContent).toMatch(/Otra pestaña borró los datos guardados/);
  });

  it("protege cambios locales pendientes ante un cambio externo y permite resolverlo explícitamente (usar externo o mantener local)", async () => {
    const inicial = datosV2([materia("m1", "Cálculo")]);
    localStorage.setItem(CLAVE, inicial);
    await abrirApp();

    // Provoca un cambio local pendiente (falla el guardado de la clave principal)
    const originalSetItem = Storage.prototype.setItem;
    const espia = vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (k, v) {
      if (k === CLAVE) throw new DOMException("quota", "QuotaExceededError");
      return originalSetItem.call(this, k, v);
    });
    nav("Notas");
    fireEvent.click(boton(/Nueva materia/));
    fireEvent.change(screen.getByPlaceholderText(/Nombre de la materia/), { target: { value: "LocalPendiente" } });
    fireEvent.click(screen.getByRole("button", { name: "Crear" }));
    await screen.findByRole("heading", { name: "LocalPendiente" });
    espia.mockRestore();

    // Otra pestaña guarda datos distintos mientras esta tiene un cambio pendiente sin guardar
    const externo = datosV2([materia("m2", "DesdeOtraPestaña")]);
    localStorage.setItem(CLAVE, externo);
    emitirStorage(CLAVE, externo);

    expect((await screen.findByText(/Se detectaron cambios en otra pestaña/)).closest('[role="alert"]')).toBeTruthy();
    // Conserva los datos locales en pantalla y no sobrescribe el externo
    expect(screen.getByRole("heading", { name: "LocalPendiente" })).toBeTruthy();
    expect(localStorage.getItem(CLAVE)).toBe(externo);

    // Resolución explícita A: mantener datos locales (requiere doble confirmación y guarda copia del externo)
    fireEvent.click(boton(/Mantener mis datos/));
    expect(screen.getByText(/Advertencia:/)).toBeTruthy();
    expect(localStorage.getItem(CLAVE)).toBe(externo); // un solo clic aún no sobrescribe
    fireEvent.click(boton(/Confirmar: sobrescribir lo guardado/));
    await waitFor(() => expect(guardado().materias.map((m) => m.nombre)).toEqual(["Cálculo", "LocalPendiente"]));
    expect(JSON.parse(localStorage.getItem("cuaderno-academico-copia-reemplazo")).crudo).toBe(externo);
    expect(screen.queryByText(/Se detectaron cambios en otra pestaña/)).toBeNull();
  });

  it("resolución explícita: usar datos de la otra pestaña reemplaza el estado local y limpia el conflicto", async () => {
    const inicial = datosV2([materia("m1", "Cálculo")]);
    localStorage.setItem(CLAVE, inicial);
    await abrirApp();

    // Fuerza conflicto al escribir cuando localStorage ya cambió sin evento previo
    const externo = datosV2([materia("m2", "Biología")]);
    localStorage.setItem(CLAVE, externo);

    nav("Notas");
    fireEvent.click(boton(/Nueva materia/));
    fireEvent.change(screen.getByPlaceholderText(/Nombre de la materia/), { target: { value: "LocalEnRiesgo" } });
    fireEvent.click(screen.getByRole("button", { name: "Crear" }));

    expect(await screen.findByText(/Se detectaron cambios en otra pestaña/)).toBeTruthy();
    expect(localStorage.getItem(CLAVE)).toBe(externo); // el guardado automático NO sobrescribió Biología

    fireEvent.click(boton(/Usar datos de la otra pestaña/));
    await waitFor(() => expect(screen.queryByText(/Se detectaron cambios en otra pestaña/)).toBeNull());
    nav("Inicio");
    expect(screen.getByText("Biología")).toBeTruthy();
    expect(screen.queryByText("LocalEnRiesgo")).toBeNull();
  });

  it("un dato externo que requiere migración o saneamiento se marca para revisión y no se reescribe en silencio", async () => {
    localStorage.setItem(CLAVE, datosV2([materia("m1", "Cálculo")]));
    await abrirApp();

    const antiguo = JSON.stringify({ materias: [materia("m2", "Historia")], eventos: [] });
    localStorage.setItem(CLAVE, antiguo);
    emitirStorage(CLAVE, antiguo);

    expect(await screen.findByText(/necesitan migración o saneamiento/)).toBeTruthy();
    expect(screen.getByText("Cálculo")).toBeTruthy();
    expect(localStorage.getItem(CLAVE)).toBe(antiguo);
  });

  it("el listener storage se elimina correctamente al desmontar la aplicación", async () => {
    const addSpy = vi.spyOn(window, "addEventListener");
    const removeSpy = vi.spyOn(window, "removeEventListener");
    localStorage.setItem(CLAVE, datosV2([materia("m1", "Cálculo")]));

    const { unmount } = render(<App />);
    await screen.findByRole("heading", { level: 2, name: /^(Buenos días|Buenas tardes|Buenas noches)$/ });
    const registrado = addSpy.mock.calls.find(([tipo]) => tipo === "storage")?.[1];
    expect(typeof registrado).toBe("function");

    unmount();
    expect(removeSpy).toHaveBeenCalledWith("storage", registrado);
    addSpy.mockRestore();
    removeSpy.mockRestore();
  });

  it("en modo protegido, un evento storage externo no saca silenciosamente de la pantalla de recuperación", async () => {
    const danado = "{{{ roto";
    localStorage.setItem(CLAVE, danado);
    render(<App />);
    await screen.findByRole("heading", { level: 2, name: "Protegimos tus datos" });

    const valido = datosV2([materia("m2", "Química")]);
    localStorage.setItem(CLAVE, valido);
    emitirStorage(CLAVE, valido);

    expect(screen.getByRole("heading", { level: 2, name: "Protegimos tus datos" })).toBeTruthy();
    expect(screen.queryByText("Química")).toBeNull();
  });

  it("detecta StorageEvent con key null (clear) cuando la clave principal fue eliminada y lo ignora si sigue presente", async () => {
    const inicial = datosV2([materia("m1", "Cálculo")]);
    localStorage.setItem(CLAVE, inicial);
    await abrirApp();

    // Si la clave principal sigue intacta, key === null se ignora
    emitirStorage(null, null, localStorage);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText("Cálculo")).toBeTruthy();

    // Si localStorage.clear() eliminó la clave principal, avisa y pausa el guardado automático
    localStorage.clear();
    emitirStorage(null, null, localStorage);
    expect((await screen.findByRole("alert")).textContent).toMatch(/Otra pestaña borró los datos guardados/);
    expect(screen.getByText("Cálculo")).toBeTruthy();
    expect(localStorage.getItem(CLAVE)).toBeNull();
  });

  it("bloquea aplicarCambioDeEscala y deshacerCambioDeEscala mientras exista un conflicto abierto", async () => {
    const inicial = datosV2([materia("m1", "Cálculo", [{ id: "e1", nombre: "P1", porcentaje: 100, nota: 3.5 }])]);
    localStorage.setItem(CLAVE, inicial);
    await abrirApp();

    // Genera una copia de escala previa cambiando 0–5 → 0–100 antes del conflicto
    fireEvent.click(screen.getByRole("button", { name: "Ajustes" }));
    await screen.findByRole("heading", { level: 2, name: "Ajustes" });
    fireEvent.click(boton(/^0–100$/));
    fireEvent.click(boton(/Aplicar la escala/));
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Cambiar la escala de calificación" })).getByRole("button", { name: "Aplicar el cambio" }));
    await waitFor(() => expect(guardado().configuracion.escala.max).toBe(100));
    const copiaAntes = localStorage.getItem("cuaderno-academico-copia-escala");

    // Ahora otra pestaña deja datos corruptos -> conflicto activo
    localStorage.setItem(CLAVE, "{{{ roto");
    emitirStorage(CLAVE, "{{{ roto");
    await screen.findByText(/Otra pestaña dejó datos inválidos o incompatibles/);

    // 1. Intentar aplicar otro cambio de escala: bloqueado, no toca copia-escala ni estado
    fireEvent.click(boton(/^0–10$/));
    fireEvent.click(boton(/Aplicar la escala/));
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Cambiar la escala de calificación" })).getByRole("button", { name: "Aplicar el cambio" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(localStorage.getItem("cuaderno-academico-copia-escala")).toBe(copiaAntes);
    expect(localStorage.getItem(CLAVE)).toBe("{{{ roto");
    expect(screen.getByRole("region", { name: "Escala de calificación" }).textContent).toMatch(/0–100/);

    // 2. Intentar deshacer el cambio de escala: bloqueado, no toca copia-escala ni estado
    fireEvent.click(boton(/Volver a esos datos/));
    fireEvent.click(boton(/Toca otra vez para volver a esos datos/));
    expect(localStorage.getItem("cuaderno-academico-copia-escala")).toBe(copiaAntes);
    expect(localStorage.getItem(CLAVE)).toBe("{{{ roto");
    expect(screen.getByRole("region", { name: "Escala de calificación" }).textContent).toMatch(/0–100/);
  });

  it("en Ajustes conserva el borrador de escala ante una actualización externa, y solo lo reemplaza al descartar o si no había cambios", async () => {
    localStorage.setItem(CLAVE, datosV2([materia("m1", "Cálculo")]));
    await abrirApp();
    fireEvent.click(screen.getByRole("button", { name: "Ajustes" }));
    await screen.findByRole("heading", { level: 2, name: "Ajustes" });

    // Sin borrador local: una actualización externa limpia sí actualiza los campos del formulario
    const escala010 = { escala: { min: 0, max: 10, aprobacion: 6, decimales: 1 }, formato: CONFIG_0_5.formato };
    const externo1 = datosV2([materia("m1", "Cálculo")], { configuracion: escala010 });
    localStorage.setItem(CLAVE, externo1);
    emitirStorage(CLAVE, externo1);
    await waitFor(() => expect(screen.getByLabelText("Nota máxima de la escala").value).toBe("10"));
    expect(screen.getByLabelText("Nota mínima para aprobar").value).toBe("6");

    // Con borrador local pendiente: una actualización externa NO sobrescribe los campos que está editando
    fireEvent.change(screen.getByLabelText("Nota mínima de la escala"), { target: { value: "1" } });
    fireEvent.change(screen.getByLabelText("Nota máxima de la escala"), { target: { value: "7" } });
    fireEvent.change(screen.getByLabelText("Nota mínima para aprobar"), { target: { value: "4" } });

    const escala0100 = { escala: { min: 0, max: 100, aprobacion: 60, decimales: 0 }, formato: CONFIG_0_5.formato };
    const externo2 = datosV2([materia("m1", "Cálculo")], { configuracion: escala0100 });
    localStorage.setItem(CLAVE, externo2);
    emitirStorage(CLAVE, externo2);

    expect(await screen.findByText(/La escala activa cambió en otra pestaña/)).toBeTruthy();
    expect(screen.getByLabelText("Nota mínima de la escala").value).toBe("1");
    expect(screen.getByLabelText("Nota máxima de la escala").value).toBe("7");
    expect(screen.getByLabelText("Nota mínima para aprobar").value).toBe("4");
    expect(screen.getByRole("region", { name: "Escala de calificación" }).textContent).toMatch(/Ahora: 0–100/);

    // Al descartar el borrador, adopta la escala vigente actual
    fireEvent.click(boton(/Descartar cambios/));
    expect(screen.getByLabelText("Nota mínima de la escala").value).toBe("0");
    expect(screen.getByLabelText("Nota máxima de la escala").value).toBe("100");
    expect(screen.getByLabelText("Nota mínima para aprobar").value).toBe("60");
    expect(screen.queryByText(/La escala activa cambió en otra pestaña/)).toBeNull();
  });

  it("en Ajustes permite aplicar el borrador conservado tras una actualización externa", async () => {
    localStorage.setItem(CLAVE, datosV2([materia("m1", "Cálculo")]));
    await abrirApp();
    fireEvent.click(screen.getByRole("button", { name: "Ajustes" }));
    await screen.findByRole("heading", { level: 2, name: "Ajustes" });

    fireEvent.click(boton(/^1–7$/));
    const escala0100 = { escala: { min: 0, max: 100, aprobacion: 60, decimales: 0 }, formato: CONFIG_0_5.formato };
    const externo = datosV2([materia("m1", "Cálculo")], { configuracion: escala0100 });
    localStorage.setItem(CLAVE, externo);
    emitirStorage(CLAVE, externo);

    expect(await screen.findByText(/La escala activa cambió en otra pestaña/)).toBeTruthy();
    expect(screen.getByLabelText("Nota máxima de la escala").value).toBe("7");

    fireEvent.click(boton(/Aplicar la escala/));
    await waitFor(() => expect(guardado().configuracion.escala).toEqual({ min: 1, max: 7, aprobacion: 4, decimales: 1 }));
    expect(screen.queryByText(/La escala activa cambió en otra pestaña/)).toBeNull();
  });
});
