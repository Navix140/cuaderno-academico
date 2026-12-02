import { describe, it, expect } from "vitest";
import { isoLocal, parseIsoLocal, fmtFechaLarga, MESES } from "./fechas.js";

describe("fechas", () => {
  it("isoLocal rellena mes y día con ceros", () => {
    expect(isoLocal(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(isoLocal(new Date(2026, 11, 31))).toBe("2026-12-31");
  });

  it("parseIsoLocal e isoLocal son inversas (sin desfase por zona horaria)", () => {
    for (const iso of ["2026-03-01", "2026-10-25", "2028-02-29"]) {
      expect(isoLocal(parseIsoLocal(iso))).toBe(iso);
    }
  });

  it("fmtFechaLarga escribe el mes en minúscula", () => {
    expect(fmtFechaLarga("2026-11-09")).toBe("9 de noviembre");
    expect(fmtFechaLarga("2026-01-31")).toBe("31 de enero");
  });

  it("hay 12 meses", () => {
    expect(MESES).toHaveLength(12);
  });
});

import { msHastaMedianoche, diasEntre, etiquetaDia } from "./fechas.js";

describe("fechas: medianoche y etiquetas", () => {
  it("msHastaMedianoche cuenta hasta el inicio del día siguiente", () => {
    const ms = msHastaMedianoche(new Date(2026, 11, 1, 23, 59, 0));
    expect(ms).toBe(61 * 1000);
  });

  it("diasEntre cuenta días de calendario, también cruzando meses y años", () => {
    expect(diasEntre("2026-12-01", "2026-12-01")).toBe(0);
    expect(diasEntre("2026-12-31", "2027-01-01")).toBe(1);
    expect(diasEntre("2026-12-10", "2026-12-01")).toBe(-9);
  });

  it("etiquetaDia usa Hoy / Mañana / día de la semana", () => {
    expect(etiquetaDia("2026-12-01", "2026-12-01")).toBe("Hoy");
    expect(etiquetaDia("2026-12-02", "2026-12-01")).toBe("Mañana");
    expect(etiquetaDia("2026-12-09", "2026-12-01")).toBe("miércoles, 9 de diciembre");
  });
});
