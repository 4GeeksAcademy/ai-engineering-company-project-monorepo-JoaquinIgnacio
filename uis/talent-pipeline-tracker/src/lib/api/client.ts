import type {
  ApiErrorPayload,
  CandidateQuery,
  CandidateRecord,
  NotesResponse,
  PaginatedRecords,
} from "@/types/models";

const configuredBaseUrl = process.env.NEXT_PUBLIC_API_URL;

if (!configuredBaseUrl) {
  throw new Error("NEXT_PUBLIC_API_URL is required to use the Talent Tracker API.");
}

const API_BASE_URL = configuredBaseUrl.replace(/\/$/, "");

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
  const response = await fetch(`${API_BASE_URL}${path}`, {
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

export function getRecord(id: string): Promise<CandidateRecord> {
  return request<CandidateRecord>(`/records/${encodeURIComponent(id)}`);
}

export function getRecordNotes(id: string): Promise<NotesResponse> {
  return request<NotesResponse>(`/records/${encodeURIComponent(id)}/notes`);
}
