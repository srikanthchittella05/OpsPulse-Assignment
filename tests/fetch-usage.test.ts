import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchUsage } from "../lib/fetch-usage";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function waitForAbort<T>(signal: AbortSignal, error: Error): Promise<T> {
  return new Promise((_, reject) => {
    signal.addEventListener("abort", () => reject(error), { once: true });
  });
}

describe("usage requests", () => {
  it("cancels an in-flight request when its selection is superseded", async () => {
    vi.useFakeTimers();
    const abortError = new DOMException("Request cancelled", "AbortError");
    const fetchMock = vi.fn((_: string, { signal }: { signal: AbortSignal }) =>
      waitForAbort<Response>(signal, abortError));
    vi.stubGlobal("fetch", fetchMock);
    const controller = new AbortController();

    const rejected = expect(fetchUsage("service=search", controller)).rejects.toBe(abortError);
    controller.abort();

    await rejected;
    expect(fetchMock).toHaveBeenCalledWith("/api/usage?service=search", { signal: controller.signal });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("aborts a stalled response body and reports a timeout", async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const response = new Response();
    vi.spyOn(response, "json").mockImplementation(() =>
      waitForAbort(controller.signal, new DOMException("Body cancelled", "AbortError")));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));

    const rejected = expect(fetchUsage("", controller)).rejects.toThrow("The request timed out.");
    await vi.advanceTimersByTimeAsync(15_000);

    await rejected;
    expect(response.json).toHaveBeenCalledOnce();
    expect(controller.signal.aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });
});
