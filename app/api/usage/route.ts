import source from "../../../data/service-usage.json";
import { normalizeUsage, type Dataset } from "../../../lib/normalize";
import { createReport, parseSelection, type ApiResponse } from "../../../lib/report";

let dataset: Dataset | undefined;

export function GET(request: Request) {
  const selection = parseSelection(new URL(request.url).searchParams);
  if (typeof selection === "string") {
    const body: ApiResponse = { data: null, error: { code: "INVALID_FILTER", message: selection } };
    return Response.json(body, { status: 400 });
  }

  try {
    dataset ??= normalizeUsage(source);
    const body: ApiResponse = { data: createReport(dataset, selection), error: null };
    return Response.json(body);
  } catch (error) {
    console.error("Unable to load the usage snapshot", error);
    const body: ApiResponse = {
      data: null,
      error: { code: "USAGE_UNAVAILABLE", message: "Unable to load the usage report." },
    };
    return Response.json(body, { status: 500 });
  }
}
