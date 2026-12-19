export interface BreakdownItem {
  count: number;
  percentage: number;
}

export interface SatisfactionSummary {
  scored_closed_tickets: number;
  average: number | null;
  score_distribution: Record<string, number>;
}

/** Exact response contract from services/api/app/incidents/schemas.py. */
export interface AnalysisResponse {
  total_records: number;
  valid_records: number;
  invalid_records: number;
  invalid_breakdown: Record<string, number>;
  category_breakdown: Record<string, BreakdownItem>;
  status_breakdown: Record<string, BreakdownItem>;
  satisfaction: SatisfactionSummary;
}

export const CATEGORY_ORDER = [
  "TECHNICAL",
  "BILLING",
  "ACCESS",
  "HR_QUERY",
  "COMPLAINT",
] as const;

export const STATUS_ORDER = ["OPEN", "CLOSED", "DISCARDED"] as const;
export const SCORE_ORDER = ["1", "2", "3", "4", "5"] as const;

export const CATEGORY_LABELS: Record<(typeof CATEGORY_ORDER)[number], string> = {
  TECHNICAL: "Técnica",
  BILLING: "Facturación",
  ACCESS: "Acceso",
  HR_QUERY: "Consulta de RR. HH.",
  COMPLAINT: "Reclamación",
};

export const STATUS_LABELS: Record<(typeof STATUS_ORDER)[number], string> = {
  OPEN: "Abierta",
  CLOSED: "Cerrada",
  DISCARDED: "Descartada",
};

export const INVALID_REASON_LABELS: Record<string, string> = {
  client_company_missing: "Falta empresa cliente",
  category_invalid: "Categoría faltante o inválida",
  description_invalid: "Descripción vacía o demasiado breve",
  agent_id_invalid: "Identificador de agente faltante o inválido",
  customer_email_invalid: "Email faltante o inválido",
  closed_score_missing: "Ticket cerrado sin puntuación",
  score_out_of_range: "Puntuación fuera del rango permitido",
  ticket_id_invalid: "Identificador de ticket faltante o inválido",
  ticket_id_duplicate: "Identificador de ticket duplicado",
  date_invalid: "Fecha faltante o inválida",
  status_invalid: "Estado faltante o inválido",
  score_not_integer: "Puntuación no entera",
};
