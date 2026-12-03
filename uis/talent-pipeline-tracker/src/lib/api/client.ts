import type {
  ApiErrorPayload,
  CandidateStage,
  CandidateStatus,
  CandidateQuery,
  CandidateCreate,
  CandidateRecord,
  NotesResponse,
  PaginatedRecords,
} from "@/types/models";

function getApiBaseUrl(): string {
  const configuredBaseUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!configuredBaseUrl) {
    throw new Error("Falta configurar NEXT_PUBLIC_API_URL. Revisa el README de la aplicación.");
  }
  return configuredBaseUrl.replace(/\/$/, "");
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly payload: ApiErrorPayload | null,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      ...init?.headers,
    },
  });

  if (!response.ok) {
    let payload: ApiErrorPayload | null = null;
    try {
      payload = (await response.json()) as ApiErrorPayload;
    } catch {
      // Some HTTP errors can have no JSON body.
    }

    const detail = payload?.detail;
    const message =
      typeof detail === "string"
        ? detail
        : `Talent Tracker API request failed (${response.status} ${response.statusText}).`;
    throw new ApiError(message, response.status, payload);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

function queryString(query: CandidateQuery = {}): string {
  const params = new URLSearchParams();
  if (query.status) params.set("status", query.status);
  if (query.stage) params.set("stage", query.stage);
  if (query.search) params.set("search", query.search);
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  const encoded = params.toString();
  return encoded ? `?${encoded}` : "";
}

export function getRecords(query?: CandidateQuery): Promise<PaginatedRecords> {
  return request<PaginatedRecords>(`/records${queryString(query)}`);
}

/**
 * Reads every page from the shared API dataset. The API has no vacancy filter,
 * so the UI intentionally presents all records rather than guessing by position.
 */
export async function getAllRecords(): Promise<CandidateRecord[]> {
  const pageSize = 100;
  const records: CandidateRecord[] = [];
  const seenIds = new Set<string>();
  let expectedTotal: number | undefined;
  let expectedLimit: number | undefined;

  for (let page = 1; expectedTotal === undefined || records.length < expectedTotal; page += 1) {
    const result = await getRecords({ page, limit: pageSize });

    if (
      !Number.isInteger(result.total) ||
      result.total < 0 ||
      !Number.isInteger(result.page) ||
      !Number.isInteger(result.limit) ||
      result.limit < 1 ||
      !Array.isArray(result.data)
    ) {
      throw new Error("La API devolvió metadatos de paginación no válidos.");
    }

    if (result.page !== page) {
      throw new Error("La API devolvió una página inesperada. Inténtalo de nuevo.");
    }

    if (expectedTotal === undefined) {
      expectedTotal = result.total;
      expectedLimit = result.limit;
    } else if (result.total !== expectedTotal || result.limit !== expectedLimit) {
      throw new Error(
        "El conjunto de candidaturas cambió durante la carga. Actualiza para volver a intentarlo.",
      );
    }

    if (result.data.length === 0 && records.length < expectedTotal) {
      throw new Error("La API no devolvió todos los registros esperados.");
    }

    for (const record of result.data) {
      if (seenIds.has(record.id)) {
        throw new Error("La paginación devolvió candidaturas repetidas. Inténtalo de nuevo.");
      }
      seenIds.add(record.id);
      records.push(record);
    }

    if (records.length > expectedTotal) {
      throw new Error("La API devolvió más registros de los indicados en la paginación.");
    }
  }

  return records;
}

export function getRecord(id: string): Promise<CandidateRecord> {
  return request<CandidateRecord>(`/records/${encodeURIComponent(id)}`);
}

export function getRecordNotes(id: string): Promise<NotesResponse> {
  return request<NotesResponse>(`/records/${encodeURIComponent(id)}/notes`);
}

export function createCandidate(candidate: CandidateCreate): Promise<CandidateRecord> {
  return request<CandidateRecord>("/records", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(candidate),
  });
}

export function updateCandidateStatus(id: string, status: CandidateStatus): Promise<CandidateRecord> {
  return request<CandidateRecord>(`/records/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
}

export function updateCandidateStage(id: string, stage: CandidateStage): Promise<CandidateRecord> {
  return request<CandidateRecord>(`/records/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ stage }),
  });
}
