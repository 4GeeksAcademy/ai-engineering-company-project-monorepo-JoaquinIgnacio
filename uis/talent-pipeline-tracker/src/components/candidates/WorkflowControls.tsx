"use client";

import { useState } from "react";
import { ApiError } from "@/lib/api/client";
import { createCandidateUpdateActions } from "@/lib/candidates/updates";
import { updateCandidateStage, updateCandidateStatus } from "@/lib/api/client";
import {
  CANDIDATE_STAGES,
  CANDIDATE_STAGE_LABELS,
  CANDIDATE_STATUSES,
  CANDIDATE_STATUS_LABELS,
  type CandidateRecord,
} from "@/types/models";

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.status === 422
      ? `La API rechazó el valor seleccionado. ${error.message}`
      : `La API no pudo guardar el cambio (${error.status}). ${error.message}`;
  }
  return "No se pudo conectar con la API. Comprueba tu conexión e inténtalo de nuevo.";
}

export default function WorkflowControls({
  record,
  onConfirmed,
}: {
  record: CandidateRecord;
  onConfirmed: (record: CandidateRecord) => void;
}) {
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actions] = useState(() =>
    createCandidateUpdateActions(onConfirmed, setIsSaving, updateCandidateStatus, updateCandidateStage),
  );

  async function changeStatus(next: (typeof CANDIDATE_STATUSES)[number]) {
    setMessage(null);
    setError(null);
    try {
      const updated = await actions.updateStatus(record.id, record.status, next);
      if (updated) setMessage("Estado actualizado correctamente.");
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  async function changeStage(next: (typeof CANDIDATE_STAGES)[number]) {
    setMessage(null);
    setError(null);
    try {
      const updated = await actions.updateStage(record.id, record.stage, next);
      if (updated) setMessage("Etapa actualizada correctamente.");
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  const selectClassName = "mt-2 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-wait disabled:bg-slate-100 sm:max-w-md";

  return (
    <section aria-labelledby="workflow-controls-heading" className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <h2 id="workflow-controls-heading" className="text-xl font-semibold text-slate-950">Estado del proceso</h2>
      <p className="mt-1 text-sm leading-6 text-slate-600">Actualiza el estado o la etapa de esta candidatura.</p>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="candidate-status" className="text-sm font-semibold text-slate-900">Estado actual: {CANDIDATE_STATUS_LABELS[record.status]}</label>
          <select id="candidate-status" value={record.status} disabled={isSaving} onChange={(event) => void changeStatus(event.target.value as (typeof CANDIDATE_STATUSES)[number])} className={selectClassName}>
            {CANDIDATE_STATUSES.map((status) => <option key={status} value={status}>{CANDIDATE_STATUS_LABELS[status]}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="candidate-stage" className="text-sm font-semibold text-slate-900">Etapa actual: {CANDIDATE_STAGE_LABELS[record.stage]}</label>
          <select id="candidate-stage" value={record.stage} disabled={isSaving} onChange={(event) => void changeStage(event.target.value as (typeof CANDIDATE_STAGES)[number])} className={selectClassName}>
            {CANDIDATE_STAGES.map((stage) => <option key={stage} value={stage}>{CANDIDATE_STAGE_LABELS[stage]}</option>)}
          </select>
        </div>
      </div>

      {isSaving ? <p role="status" aria-live="polite" className="mt-4 text-sm font-medium text-slate-700">Guardando cambio…</p> : null}
      {message ? <p role="status" aria-live="polite" className="mt-4 text-sm font-semibold text-emerald-800">{message}</p> : null}
      {error ? <p role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">No se guardó el cambio. {error}</p> : null}
    </section>
  );
}
