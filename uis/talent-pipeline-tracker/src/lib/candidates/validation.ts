import type { CandidateCreate, CandidateRecord } from "@/types/models";

export type CandidateFormValues = {
  full_name: string;
  email: string;
  phone: string;
  position: string;
  experience_years: string;
  linkedin_url: string;
  cv_url: string;
};

export type CandidateFormErrors = Partial<Record<keyof CandidateFormValues, string>>;

export const EMPTY_CANDIDATE_FORM: CandidateFormValues = {
  full_name: "",
  email: "",
  phone: "",
  position: "",
  experience_years: "",
  linkedin_url: "",
  cv_url: "",
};

export function candidateToFormValues(candidate: CandidateRecord): CandidateFormValues {
  return {
    full_name: candidate.full_name,
    email: candidate.email,
    phone: candidate.phone,
    position: candidate.position,
    experience_years: String(candidate.experience_years),
    linkedin_url: candidate.linkedin_url ?? "",
    cv_url: candidate.cv_url ?? "",
  };
}

function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function validateCandidateForm(values: CandidateFormValues): CandidateFormErrors {
  const errors: CandidateFormErrors = {};
  const requiredFields: Array<keyof Pick<CandidateFormValues, "full_name" | "email" | "phone" | "position">> = [
    "full_name",
    "email",
    "phone",
    "position",
  ];

  for (const field of requiredFields) {
    if (!values[field].trim()) errors[field] = "Este campo es obligatorio.";
  }

  const email = values.email.trim();
  if (email && !isEmail(email)) errors.email = "Introduce un correo electrónico válido.";

  const experience = values.experience_years.trim();
  if (!experience) {
    errors.experience_years = "Indica los años de experiencia.";
  } else if (!Number.isFinite(Number(experience))) {
    errors.experience_years = "La experiencia debe ser un número válido.";
  }

  for (const field of ["linkedin_url", "cv_url"] as const) {
    const value = values[field].trim();
    if (value && !isHttpUrl(value)) {
      errors[field] = "Introduce una URL válida que comience por http:// o https://.";
    }
  }

  return errors;
}

export function toCandidateCreate(values: CandidateFormValues): CandidateCreate {
  const linkedinUrl = values.linkedin_url.trim();
  const cvUrl = values.cv_url.trim();
  return {
    full_name: values.full_name.trim(),
    email: values.email.trim(),
    phone: values.phone.trim(),
    position: values.position.trim(),
    experience_years: Number(values.experience_years.trim()),
    linkedin_url: linkedinUrl || null,
    cv_url: cvUrl || null,
  };
}
