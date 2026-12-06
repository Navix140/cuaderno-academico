import { describe, it, expect, afterEach, vi } from "vitest";
import { renderHook, act, cleanup } from "@testing-library/react";
import { useConfirmar } from "./useConfirmar.js";

afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("useConfirmar", () => {
  it("se desarma solo pasado el tiempo", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useConfirmar(4000));
    expect(result.current[0]).toBe(false);
    act(() => result.current[1](true));
    expect(result.current[0]).toBe(true);
    act(() => { vi.advanceTimersByTime(3900); });
    expect(result.current[0]).toBe(true);
    act(() => { vi.advanceTimersByTime(200); });
    expect(result.current[0]).toBe(false);
  });

  it("si se confirma o se desarma antes, no deja temporizadores pendientes", () => {
    vi.useFakeTimers();
    const { result, unmount } = renderHook(() => useConfirmar(4000));
    act(() => result.current[1](true));
    act(() => result.current[1](false));
    expect(vi.getTimerCount()).toBe(0);
    act(() => result.current[1](true));
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
