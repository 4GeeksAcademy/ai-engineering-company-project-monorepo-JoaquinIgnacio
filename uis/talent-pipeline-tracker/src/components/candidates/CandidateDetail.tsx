"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { ApiError, getRecord, getRecordNotes } from "@/lib/api/client";
import WorkflowControls from "@/components/candidates/WorkflowControls";
import {
  CANDIDATE_STAGES,
  CANDIDATE_STAGE_LABELS,
  CANDIDATE_STATUSES,
  CANDIDATE_STATUS_LABELS,
  type CandidateNote,
  type CandidateRecord,
  type CandidateStage,
  type CandidateStatus,
  type NotesResponse,
} from "@/types/models";

function isCandidateStatus(value: string): value is CandidateStatus {
  return CANDIDATE_STATUSES.some((status) => status === value);
}

function isCandidateStage(value: string): value is CandidateStage {
  return CANDIDATE_STAGES.some((stage) => stage === value);
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "No se pudo cargar la información. Inténtalo de nuevo.";
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Fecha no disponible";
  return new Intl.DateTimeFormat("es-ES", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(date);
}

function DetailField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 border-b border-slate-100 py-4 last:border-b-0">
      <dt className="text-sm font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 break-words text-sm font-semibold leading-6 text-slate-900">{children}</dd>
    </div>
  );
}

function getStatusLabel(status: string): string {
  return isCandidateStatus(status) ? CANDIDATE_STATUS_LABELS[status] : "Estado no reconocido";
}

function getStageLabel(stage: string): string {
  return isCandidateStage(stage) ? CANDIDATE_STAGE_LABELS[stage] : "Etapa no reconocida";
}

export default function CandidateDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [record, setRecord] = useState<CandidateRecord | null>(null);
  const [notes, setNotes] = useState<CandidateNote[]>([]);
  const [isLoadingRecord, setIsLoadingRecord] = useState(true);
  const [isLoadingNotes, setIsLoadingNotes] = useState(true);
  const [recordError, setRecordError] = useState<string | null>(null);
  const [notesError, setNotesError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  function retryLoad() {
    setIsLoadingRecord(true);
    setIsLoadingNotes(true);
    setRecordError(null);
    setNotesError(null);
    setReloadKey((key) => key + 1);
  }

  useEffect(() => {
    const controller = new AbortController();

    getRecord(id)
      .then((loadedRecord) => {
        if (!controller.signal.aborted) {
          setRecord(loadedRecord);
          setRecordError(null);
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setRecord(null);
          setRecordError(
            error instanceof ApiError && error.status === 404
              ? "No se encontró la candidatura solicitada. Puede que ya no esté disponible."
              : getErrorMessage(error),
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoadingRecord(false);
      });

    getRecordNotes(id)
      .then((response: NotesResponse) => {
        if (!controller.signal.aborted) {
          setNotes(response.data);
          setNotesError(null);
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setNotes([]);
          setNotesError(
            error instanceof ApiError && error.status === 404
              ? "No se pudieron consultar las notas de esta candidatura."
              : getErrorMessage(error),
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoadingNotes(false);
      });

    return () => controller.abort();
  }, [id, reloadKey]);

  return (
    <main className="mx-auto min-h-screen w-full max-w-5xl px-5 py-8 sm:px-8 sm:py-12">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center rounded-lg text-sm font-semibold text-emerald-800 underline decoration-emerald-300 underline-offset-4 hover:text-emerald-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700"
      >
        <span aria-hidden="true" className="mr-2">←</span>
        Volver al listado de candidaturas
      </Link>

      {isLoadingRecord ? (
        <div role="status" aria-live="polite" className="mt-8 rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-600 shadow-sm">
          <span className="mx-auto mb-3 block h-7 w-7 animate-spin rounded-full border-2 border-emerald-700 border-t-transparent" aria-hidden="true" />
          Cargando candidatura…
        </div>
      ) : recordError ? (
        <section role="alert" className="mt-8 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-950">
          <h1 className="text-xl font-semibold">{recordError.includes("No se encontró") ? "Candidatura no encontrada" : "No se pudo cargar la candidatura"}</h1>
          <p className="mt-2 text-sm leading-6">{recordError}</p>
          <button
            type="button"
            onClick={retryLoad}
            className="mt-4 min-h-11 rounded-lg bg-rose-800 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-900"
          >
            Reintentar
          </button>
        </section>
      ) : record ? (
        <>
          <header className="mt-7 rounded-3xl bg-slate-950 px-6 py-7 text-white shadow-lg sm:px-9 sm:py-9">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-emerald-300">Detalle de candidatura</p>
            <h1 className="mt-3 break-words text-3xl font-semibold tracking-tight sm:text-4xl">{record.full_name}</h1>
            <p className="mt-2 text-base text-slate-200">{record.position}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <span className="inline-flex rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-sm font-semibold text-white">
                {getStatusLabel(record.status)}
              </span>
              <span className="inline-flex rounded-full border border-violet-200/30 bg-violet-300/10 px-3 py-1.5 text-sm font-semibold text-violet-100">
                {getStageLabel(record.stage)}
              </span>
            </div>
          </header>

          <WorkflowControls record={record} onConfirmed={setRecord} />

          <section aria-labelledby="candidate-data-heading" className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <h2 id="candidate-data-heading" className="text-xl font-semibold text-slate-950">Información de la candidatura</h2>
            <dl className="mt-3 grid gap-x-8 sm:grid-cols-2">
              <DetailField label="Email"><a className="text-emerald-800 underline underline-offset-4" href={`mailto:${record.email}`}>{record.email}</a></DetailField>
              <DetailField label="Teléfono"><a className="text-emerald-800 underline underline-offset-4" href={`tel:${record.phone}`}>{record.phone}</a></DetailField>
              <DetailField label="Puesto">{record.position}</DetailField>
              <DetailField label="Experiencia">{record.experience_years} {record.experience_years === 1 ? "año" : "años"}</DetailField>
              <DetailField label="Estado">{getStatusLabel(record.status)}</DetailField>
              <DetailField label="Etapa">{getStageLabel(record.stage)}</DetailField>
              <DetailField label="Fecha de candidatura">{formatDate(record.applied_at)}</DetailField>
              <DetailField label="Última actualización">{formatDate(record.updated_at)}</DetailField>
              <DetailField label="Notas registradas">{record.notes_count}</DetailField>
              <DetailField label="Perfil de LinkedIn">
                {record.linkedin_url ? <a className="text-emerald-800 underline underline-offset-4" href={record.linkedin_url} target="_blank" rel="noreferrer">Abrir perfil <span className="sr-only">(se abre en una pestaña nueva)</span></a> : "No disponible"}
              </DetailField>
              <DetailField label="Currículum">
                {record.cv_url ? <a className="text-emerald-800 underline underline-offset-4" href={record.cv_url} target="_blank" rel="noreferrer">Abrir currículum <span className="sr-only">(se abre en una pestaña nueva)</span></a> : "No disponible"}
              </DetailField>
            </dl>
          </section>

          <section aria-labelledby="candidate-notes-heading" className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 id="candidate-notes-heading" className="text-xl font-semibold text-slate-950">Notas internas</h2>
                <p className="mt-1 text-sm text-slate-600">Consulta de solo lectura de las notas asociadas a esta candidatura.</p>
              </div>
              <button
                type="button"
                onClick={retryLoad}
                disabled={isLoadingRecord || isLoadingNotes}
                className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Actualizar información
              </button>
            </div>

            {notesError ? (
              <div role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-5 text-rose-950">
                <h3 className="font-semibold">No se pudieron cargar las notas</h3>
                <p className="mt-1 text-sm leading-6">{notesError}</p>
                <button type="button" onClick={retryLoad} className="mt-3 min-h-11 rounded-lg bg-rose-800 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-900">Reintentar</button>
              </div>
            ) : isLoadingNotes ? (
              <p role="status" aria-live="polite" className="mt-5 rounded-xl bg-slate-50 p-5 text-sm text-slate-600">Cargando notas…</p>
            ) : notes.length === 0 ? (
              <p className="mt-5 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-600">Esta candidatura todavía no tiene notas.</p>
            ) : (
              <ol className="mt-5 space-y-3">
                {notes.map((note) => (
                  <li key={note.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
                    <p className="whitespace-pre-wrap break-words text-sm leading-6 text-slate-800">{note.content}</p>
                    <p className="mt-3 text-xs font-medium text-slate-500">Registrada el {formatDate(note.created_at)}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </>
      ) : null}
    </main>
  );
}
