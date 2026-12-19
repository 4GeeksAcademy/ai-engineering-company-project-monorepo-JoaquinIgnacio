import type { AnalysisResponse } from "../types/analysis";

const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
export const API_BASE_URL = (configuredBaseUrl || "").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function isAnalysisResponse(value: unknown): value is AnalysisResponse {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  const numeric = (entry: unknown) => typeof entry === "number" && Number.isFinite(entry);
  if (
    !numeric(candidate.total_records) ||
    !numeric(candidate.valid_records) ||
    !numeric(candidate.invalid_records) ||
    typeof candidate.invalid_breakdown !== "object" ||
    candidate.invalid_breakdown === null ||
    typeof candidate.category_breakdown !== "object" ||
    candidate.category_breakdown === null ||
    typeof candidate.status_breakdown !== "object" ||
    candidate.status_breakdown === null ||
    typeof candidate.satisfaction !== "object" ||
    candidate.satisfaction === null
  ) return false;

  const satisfaction = candidate.satisfaction as Record<string, unknown>;
  return numeric(satisfaction.scored_closed_tickets) &&
    (satisfaction.average === null || numeric(satisfaction.average)) &&
    typeof satisfaction.score_distribution === "object" &&
    satisfaction.score_distribution !== null;
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (typeof body === "object" && body !== null && "detail" in body) {
      const detail = (body as { detail?: unknown }).detail;
      if (typeof detail === "string") return detail;
    }
  } catch {
    // Ignore non-JSON error bodies; never reflect CSV contents.
  }
  return `La solicitud falló (HTTP ${response.status}).`;
}

export async function analyzeCsv(file: File): Promise<AnalysisResponse> {
  const body = new FormData();
  body.append("file", file);
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/incidents/analyze`, {
      method: "POST",
      body,
    });
  } catch {
    throw new ApiError("No se pudo conectar con el servicio de análisis. Comprueba la URL y la conexión.");
  }
  if (!response.ok) throw new ApiError(await readErrorMessage(response), response.status);

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ApiError("El servicio devolvió una respuesta que no es JSON válido.", response.status);
  }
  if (!isAnalysisResponse(payload)) {
    throw new ApiError("La respuesta del servicio no coincide con el formato de análisis esperado.", response.status);
  }
  return payload;
}

export async function downloadResultsCsv(): Promise<Blob> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/incidents/results/export`);
  } catch {
    throw new ApiError("No se pudo conectar con el servicio para descargar el CSV.");
  }
  if (!response.ok) throw new ApiError(await readErrorMessage(response), response.status);
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("text/csv")) {
    throw new ApiError("El servicio no devolvió un archivo CSV válido.", response.status);
  }
  return response.blob();
}
