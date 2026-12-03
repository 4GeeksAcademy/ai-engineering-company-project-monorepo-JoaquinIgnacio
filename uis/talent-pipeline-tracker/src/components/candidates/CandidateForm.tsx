"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { ApiError, createCandidate } from "@/lib/api/client";
import {
  EMPTY_CANDIDATE_FORM,
  candidateToFormValues,
  toCandidateCreate,
  validateCandidateForm,
  type CandidateFormErrors,
  type CandidateFormValues,
} from "@/lib/candidates/validation";
import type { CandidateRecord } from "@/types/models";

const inputClassName = "min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 outline-none placeholder:text-slate-500 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100";

function apiErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return error instanceof Error ? error.message : "No se pudo guardar la candidatura. Inténtalo de nuevo.";
  }
  if (error.status === 422 && Array.isArray(error.payload?.detail)) {
    const messages = error.payload.detail.map((item) => item.msg).filter(Boolean);
    if (messages.length) return `La API rechazó algunos datos: ${messages.join("; ")}`;
  }
  if (typeof error.payload?.detail === "string") return error.payload.detail;
  return `No se pudo guardar la candidatura (error ${error.status}). Inténtalo de nuevo.`;
}

export default function CandidateForm({ candidate }: { candidate?: CandidateRecord }) {
  const isDraftEdit = Boolean(candidate);
  const [values, setValues] = useState<CandidateFormValues>(() =>
    candidate ? candidateToFormValues(candidate) : { ...EMPTY_CANDIDATE_FORM },
  );
  const [errors, setErrors] = useState<CandidateFormErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdRecord, setCreatedRecord] = useState<CandidateRecord | null>(null);
  const submissionLock = useRef(false);

  function updateField(field: keyof CandidateFormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setApiError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // PUT replacement behavior is not verified; never issue a real write from edit mode.
    if (isDraftEdit) return;
    if (submissionLock.current) return;

    const validationErrors = validateCandidateForm(values);
    setErrors(validationErrors);
    setApiError(null);
    if (Object.keys(validationErrors).length > 0) {
      document.getElementById(Object.keys(validationErrors)[0])?.focus();
      return;
    }

    submissionLock.current = true;
    setIsSubmitting(true);
    try {
      const payload = toCandidateCreate(values);
      const savedRecord = await createCandidate(payload);
      setCreatedRecord(savedRecord);
    } catch (error: unknown) {
      setApiError(apiErrorMessage(error));
    } finally {
      submissionLock.current = false;
      setIsSubmitting(false);
    }
  }

  if (createdRecord) {
    return (
      <section role="status" aria-live="polite" className="mt-7 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 sm:p-8">
        <h1 className="text-2xl font-semibold text-emerald-950">Candidatura registrada</h1>
        <p className="mt-2 text-sm leading-6 text-emerald-900">El registro se creó correctamente. Puedes abrir el detalle o volver al listado.</p>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <Link href={`/candidates/${encodeURIComponent(createdRecord.id)}`} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-900">
            Ver candidatura
          </Link>
          <Link href="/" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-emerald-800 px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-900">
            Volver al listado
          </Link>
        </div>
      </section>
    );
  }

  const requiredProps = { required: true, "aria-required": true } as const;

  return (
    <section className="mt-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-950">{isDraftEdit ? "Editar datos generales" : "Registrar candidatura"}</h1>
        <p className="mt-2 text-sm leading-6 text-slate-700">
          {isDraftEdit
            ? "Puedes preparar cambios en los datos generales. Este borrador no se envía ni modifica la candidatura."
            : "Completa los datos de la candidatura. Los campos marcados como obligatorios se validan antes de enviarse."}
        </p>
      </div>

      {isDraftEdit && (
        <div role="status" className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
          <strong>Guardado deshabilitado por seguridad.</strong> La API documenta PUT como reemplazo, pero no confirma que conserve el estado, la etapa ni las notas. No se enviará ninguna solicitud de escritura desde esta pantalla.
        </div>
      )}

      <form noValidate onSubmit={handleSubmit} aria-busy={isSubmitting}>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="full_name" label="Nombre completo" error={errors.full_name}>
            <input id="full_name" name="full_name" type="text" autoComplete="name" value={values.full_name} onChange={(event) => updateField("full_name", event.target.value)} {...requiredProps} aria-invalid={Boolean(errors.full_name)} aria-describedby={errors.full_name ? "full_name-error" : undefined} className={inputClassName} />
          </Field>
          <Field id="email" label="Correo electrónico" error={errors.email}>
            <input id="email" name="email" type="email" inputMode="email" autoComplete="email" value={values.email} onChange={(event) => updateField("email", event.target.value)} {...requiredProps} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "email-error" : undefined} className={inputClassName} />
          </Field>
          <Field id="phone" label="Teléfono" error={errors.phone}>
            <input id="phone" name="phone" type="tel" autoComplete="tel" value={values.phone} onChange={(event) => updateField("phone", event.target.value)} {...requiredProps} aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? "phone-error" : undefined} className={inputClassName} />
          </Field>
          <Field id="position" label="Puesto" error={errors.position}>
            <input id="position" name="position" type="text" value={values.position} onChange={(event) => updateField("position", event.target.value)} {...requiredProps} aria-invalid={Boolean(errors.position)} aria-describedby={errors.position ? "position-error" : undefined} className={inputClassName} />
          </Field>
          <Field id="experience_years" label="Años de experiencia" error={errors.experience_years}>
            <input id="experience_years" name="experience_years" type="number" step="any" inputMode="decimal" value={values.experience_years} onChange={(event) => updateField("experience_years", event.target.value)} {...requiredProps} aria-invalid={Boolean(errors.experience_years)} aria-describedby={errors.experience_years ? "experience_years-error" : undefined} className={inputClassName} />
          </Field>
          <Field id="linkedin_url" label="URL de LinkedIn (opcional)" error={errors.linkedin_url}>
            <input id="linkedin_url" name="linkedin_url" type="url" inputMode="url" autoComplete="url" value={values.linkedin_url} onChange={(event) => updateField("linkedin_url", event.target.value)} aria-invalid={Boolean(errors.linkedin_url)} aria-describedby={errors.linkedin_url ? "linkedin_url-error" : undefined} className={inputClassName} />
          </Field>
          <Field id="cv_url" label="URL del currículum (opcional)" error={errors.cv_url}>
            <input id="cv_url" name="cv_url" type="url" inputMode="url" value={values.cv_url} onChange={(event) => updateField("cv_url", event.target.value)} aria-invalid={Boolean(errors.cv_url)} aria-describedby={errors.cv_url ? "cv_url-error" : undefined} className={inputClassName} />
          </Field>
        </div>

        {apiError && <p role="alert" className="mt-5 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm leading-6 text-rose-950">{apiError}</p>}

        <div className="mt-7 flex flex-col-reverse gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:justify-end">
          <Link href={candidate ? `/candidates/${encodeURIComponent(candidate.id)}` : "/"} className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50">{candidate ? "Cancelar y volver al detalle" : "Volver al listado"}</Link>
          {isDraftEdit ? (
            <button type="button" disabled aria-describedby="edit-save-blocked" className="min-h-11 rounded-lg bg-slate-400 px-5 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed">
              Guardado no disponible
            </button>
          ) : (
            <button type="submit" disabled={isSubmitting} className="min-h-11 rounded-lg bg-emerald-800 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-900 disabled:cursor-not-allowed disabled:opacity-60">
              {isSubmitting ? "Registrando…" : "Registrar candidatura"}
            </button>
          )}
        </div>
        {isDraftEdit && <p id="edit-save-blocked" className="mt-3 text-right text-sm text-slate-600">Los cambios son solo un borrador local y se perderán al salir.</p>}
      </form>
    </section>
  );
}

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-900">{label}</label>
      {children}
      {error && <p id={`${id}-error`} className="mt-1.5 text-sm font-medium text-rose-800">{error}</p>}
    </div>
  );
}
