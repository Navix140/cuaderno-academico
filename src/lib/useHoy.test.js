import { describe, it, expect, afterEach, vi } from "vitest";
import { renderHook, act, cleanup } from "@testing-library/react";
import { useHoy } from "./useHoy.js";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("useHoy", () => {
  it("cambia solo al pasar la medianoche", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    vi.setSystemTime(new Date(2026, 11, 1, 23, 59, 30));
    const { result } = renderHook(() => useHoy());
    expect(result.current).toBe("2026-12-01");

    act(() => { vi.advanceTimersByTime(20_000); });
    expect(result.current).toBe("2026-12-01"); // todavía no es medianoche

    act(() => { vi.advanceTimersByTime(12_000); });
    expect(result.current).toBe("2026-12-02");
  });

  it("se corrige al volver a la pestaña si el temporizador se pausó", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    vi.setSystemTime(new Date(2026, 11, 1, 22, 0, 0));
    const { result } = renderHook(() => useHoy());
    expect(result.current).toBe("2026-12-01");

    vi.setSystemTime(new Date(2026, 11, 3, 8, 0, 0)); // el reloj avanzó sin que corriera el temporizador
    act(() => { document.dispatchEvent(new Event("visibilitychange")); });
    expect(result.current).toBe("2026-12-03");
  });

  it("limpia sus temporizadores al desmontarse", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    const { unmount } = renderHook(() => useHoy());
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
