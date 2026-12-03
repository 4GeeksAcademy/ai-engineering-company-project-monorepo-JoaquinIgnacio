export const CANDIDATE_STATUSES = [
  "received",
  "in_progress",
  "selected",
  "discarded",
] as const;

export type CandidateStatus = (typeof CANDIDATE_STATUSES)[number];

export const CANDIDATE_STAGES = [
  "pending",
  "review",
  "personal_interview",
  "technical_interview",
  "offer_presented",
] as const;

export type CandidateStage = (typeof CANDIDATE_STAGES)[number];

/** API representation. Render the supplied Spanish labels in the UI instead. */
export const CANDIDATE_STATUS_LABELS: Record<CandidateStatus, string> = {
  received: "Recibida",
  in_progress: "En proceso",
  selected: "Seleccionada",
  discarded: "Descartada",
};

/** API representation. Render the supplied Spanish labels in the UI instead. */
export const CANDIDATE_STAGE_LABELS: Record<CandidateStage, string> = {
  pending: "Pendiente de revisión",
  review: "En revisión",
  personal_interview: "Entrevista personal",
  technical_interview: "Entrevista técnica",
  offer_presented: "Oferta presentada",
};

export interface CandidateInput {
  full_name: string;
  email: string;
  phone: string;
  position: string;
  linkedin_url?: string | null;
  cv_url?: string | null;
  experience_years: number;
}

/** POST /records requires CandidateCreate; PUT /records/:id replaces it. */
export type CandidateCreate = CandidateInput;
export type CandidateReplace = CandidateInput;

/** PATCH accepts either of the two mutable fields; null is shown by OpenAPI. */
export interface CandidatePatch {
  status?: CandidateStatus | null;
  stage?: CandidateStage | null;
}

export interface CandidateNote {
  id: string;
  record_id: string;
  content: string;
  created_at: string;
}

export interface CandidateRecord {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  position: string;
  linkedin_url: string | null;
  cv_url: string | null;
  status: CandidateStatus;
  stage: CandidateStage;
  experience_years: number;
  notes_count: number;
  applied_at: string;
  updated_at: string;
  /** Present in the observed list response, but absent from the detail response. */
  notes?: CandidateNote[];
}

export interface PaginatedRecords {
  total: number;
  page: number;
  limit: number;
  data: CandidateRecord[];
}

export interface NotesResponse {
  data: CandidateNote[];
  meta: {
    total: number;
  };
}

export interface NoteCreate {
  content: string;
}

export interface ValidationErrorDetail {
  loc: Array<string | number>;
  msg: string;
  type: string;
}

export interface HttpValidationError {
  detail: ValidationErrorDetail[];
}

export interface ApiErrorPayload {
  detail?: string | ValidationErrorDetail[];
  [key: string]: unknown;
}

export interface CandidateQuery {
  status?: CandidateStatus;
  stage?: CandidateStage;
  search?: string;
  page?: number;
  limit?: number;
}
