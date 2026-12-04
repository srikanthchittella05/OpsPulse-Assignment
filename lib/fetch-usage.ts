import type { ApiResponse, UsageReport } from "./report";

export async function fetchUsage(query: string, controller: AbortController): Promise<UsageReport> {
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, 15_000);

  try {
    const response = await fetch(query ? `/api/usage?${query}` : "/api/usage", { signal: controller.signal });
    const payload: ApiResponse | null = await response.json().catch(() => null);
    if (timedOut || !response.ok || !payload?.data) {
      throw new Error(payload?.error?.message ?? "The report could not be loaded.");
    }
    return payload.data;
  } catch (error) {
    if (timedOut) throw new Error("The request timed out.");
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
