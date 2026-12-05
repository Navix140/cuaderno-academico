import { describe, it, expect } from "vitest";
import { C, ESTADOS, PRIORIDAD_CHIP, PRIORIDAD_COLOR } from "./tema.js";

const luminancia = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a, b) => {
  const [alto, bajo] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (alto + 0.05) / (bajo + 0.05);
};

describe("paleta: accesibilidad", () => {
  it("cada estado tiene texto legible sobre su fondo (≥ 4.5:1)", () => {
    for (const [clave, e] of Object.entries(ESTADOS)) {
      expect(contraste(e.fg, e.bg), clave).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("el texto de apoyo y de color es legible sobre todas las superficies (≥ 4.5:1)", () => {
    const textos = ["ink", "inkSoft", "slate", "green", "red", "highlightText", "pine"];
    const superficies = ["white", "paper", "paperDark", "pineMist"]; // pineMist: panel de materia aprobada
    for (const t of textos) for (const s of superficies) {
      expect(contraste(C[t], C[s]), `${t} sobre ${s}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("las etiquetas de prioridad del calendario son legibles (≥ 4.5:1)", () => {
    for (const [prioridad, { fg, bg }] of Object.entries(PRIORIDAD_CHIP)) {
      expect(contraste(fg, bg), prioridad).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("el texto blanco sobre el verde de marca es legible", () => {
    expect(contraste(C.white, C.pine)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(C.white, C.pineDeep)).toBeGreaterThanOrEqual(4.5);
  });

  it("los marcadores gráficos (prioridades) se distinguen del fondo (≥ 3:1)", () => {
    for (const [prioridad, color] of Object.entries(PRIORIDAD_COLOR)) {
      expect(contraste(color, C.white), prioridad).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("paleta: identidad", () => {
  it("«Aprobada» usa el verde de la marca y se muestra como píldora sólida", () => {
    expect(ESTADOS.aprobada.bg).toBe(C.pineDeep);
    expect(ESTADOS.aprobada.solid).toBe(true);
  });

  it("ya no queda ningún azul en la paleta", () => {
    expect(Object.keys(C).some((k) => /blue/i.test(k))).toBe(false);
  });
});
