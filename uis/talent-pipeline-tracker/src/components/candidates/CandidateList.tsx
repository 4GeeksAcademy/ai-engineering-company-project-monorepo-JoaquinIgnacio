"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  CANDIDATE_STAGES,
  CANDIDATE_STAGE_LABELS,
  CANDIDATE_STATUSES,
  CANDIDATE_STATUS_LABELS,
  type CandidateRecord,
  type CandidateStage,
  type CandidateStatus,
} from "@/types/models";
import { getRecords } from "@/lib/api/client";

const PAGE_SIZE = 10;

function isCandidateStatus(value: string): value is CandidateStatus {
  return CANDIDATE_STATUSES.some((status) => status === value);
}

function isCandidateStage(value: string): value is CandidateStage {
  return CANDIDATE_STAGES.some((stage) => stage === value);
}

function getStatusLabel(status: string): string {
  return isCandidateStatus(status) ? CANDIDATE_STATUS_LABELS[status] : "Estado no reconocido";
}

function getStageLabel(stage: string): string {
  return isCandidateStage(stage) ? CANDIDATE_STAGE_LABELS[stage] : "Etapa no reconocida";
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "No se pudo cargar el listado. Inténtalo de nuevo.";
}

function StatusBadge({ status }: { status: string }) {
  const badgeStyles: Record<CandidateStatus, string> = {
    received: "border-sky-200 bg-sky-50 text-sky-800",
    in_progress: "border-amber-200 bg-amber-50 text-amber-800",
    selected: "border-emerald-200 bg-emerald-50 text-emerald-800",
    discarded: "border-slate-200 bg-slate-100 text-slate-700",
  };

  const style = isCandidateStatus(status)
    ? badgeStyles[status]
    : "border-rose-200 bg-rose-50 text-rose-800";

  return (
    <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${style}`}>
      {getStatusLabel(status)}
    </span>
  );
}

function StageBadge({ stage }: { stage: string }) {
  return (
    <span className="inline-flex rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-800">
      {getStageLabel(stage)}
    </span>
  );
}

export default function CandidateList() {
  const [records, setRecords] = useState<CandidateRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const rawSearch = searchParams.get("search") ?? "";
  const search = rawSearch;
  const rawStatus = searchParams.get("status") ?? "";
  const rawStage = searchParams.get("stage") ?? "";
  const status = isCandidateStatus(rawStatus) ? rawStatus : "";
  const stage = isCandidateStage(rawStage) ? rawStage : "";
  const requestedPage = Number.parseInt(searchParams.get("page") ?? "1", 10);
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const requestedLimit = Number.parseInt(searchParams.get("limit") ?? String(PAGE_SIZE), 10);
  const limit = Number.isInteger(requestedLimit) && requestedLimit > 0 ? Math.min(requestedLimit, 100) : PAGE_SIZE;

  const updateQuery = useCallback((changes: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === "") params.delete(key);
      else params.set(key, value);
    }
    if (!params.has("page")) params.set("page", "1");
    if (!params.has("limit")) params.set("limit", String(PAGE_SIZE));
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [pathname, router, searchParams]);

  useEffect(() => {
    if (!searchParams.has("page") || !searchParams.has("limit")) {
      updateQuery({ page: String(page), limit: String(limit) });
    }
  }, [limit, page, searchParams, updateQuery]);

  function retryLoad() {
    setIsLoading(true);
    setError(null);
    setReloadKey((key) => key + 1);
  }

  useEffect(() => {
    const controller = new AbortController();
    getRecords({ status: status || undefined, stage: stage || undefined, search: search.trim() || undefined, page, limit })
      .then((result) => {
        if (!controller.signal.aborted) {
          setRecords(result.data);
          setTotal(result.total);
          setError(null);
          setIsLoading(false);
        }
      })
      .catch((loadError: unknown) => {
        if (!controller.signal.aborted) {
          setError(getErrorMessage(loadError));
          setIsLoading(false);
        }
      });
    return () => controller.abort();
  }, [limit, page, reloadKey, search, stage, status]);

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const currentPage = Math.min(page, totalPages);
  const firstResult = total === 0 ? 0 : (currentPage - 1) * limit + 1;
  const lastResult = Math.min(currentPage * limit, total);

  return (
    <section aria-labelledby="candidates-heading" className="mt-10">
      <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-emerald-700">
            Operaciones de Selección
          </p>
          <h2 id="candidates-heading" className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">
            Candidaturas
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Consulta todos los registros disponibles en la API compartida.
          </p>
        </div>
        <button
          type="button"
          onClick={retryLoad}
          disabled={isLoading}
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoading ? "Cargando…" : "Actualizar listado"}
        </button>
        <Link href="/candidates/new" className="inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-900">
          Registrar candidatura
        </Link>
      </div>

      <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-[minmax(16rem,2fr)_1fr_1fr_auto] lg:items-end">
        <div>
          <label htmlFor="candidate-search" className="mb-1.5 block text-sm font-medium text-slate-800">
            Buscar por nombre o email
          </label>
          <input
            id="candidate-search"
            type="search"
            value={search}
            onChange={(event) => {
              updateQuery({ search: event.target.value || null, page: "1" });
            }}
            placeholder="Escribe un nombre o email"
            className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
          />
        </div>
        <div>
          <label htmlFor="candidate-status" className="mb-1.5 block text-sm font-medium text-slate-800">
            Estado
          </label>
          <select
            id="candidate-status"
            value={status}
            onChange={(event) => {
              updateQuery({ status: event.target.value || null, page: "1" });
            }}
            className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-950 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
          >
            <option value="">Todos los estados</option>
            {CANDIDATE_STATUSES.map((item) => (
              <option key={item} value={item}>{CANDIDATE_STATUS_LABELS[item]}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="candidate-stage" className="mb-1.5 block text-sm font-medium text-slate-800">
            Etapa
          </label>
          <select
            id="candidate-stage"
            value={stage}
            onChange={(event) => {
              updateQuery({ stage: event.target.value || null, page: "1" });
            }}
            className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-950 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
          >
            <option value="">Todas las etapas</option>
            {CANDIDATE_STAGES.map((item) => (
              <option key={item} value={item}>{CANDIDATE_STAGE_LABELS[item]}</option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => {
            updateQuery({ search: null, status: null, stage: null, page: "1", limit: String(PAGE_SIZE) });
          }}
          disabled={!search && !status && !stage}
          className="min-h-11 rounded-lg px-3 text-sm font-semibold text-slate-700 underline decoration-slate-300 underline-offset-4 transition hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-40 disabled:no-underline"
        >
          Limpiar filtros
        </button>
      </div>

      {error ? (
        <div role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-5 text-rose-950">
          <h3 className="font-semibold">No se pudo cargar el listado</h3>
          <p className="mt-1 text-sm leading-6">{error}</p>
          <button
            type="button"
            onClick={retryLoad}
            className="mt-3 rounded-lg bg-rose-800 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-900"
          >
            Reintentar
          </button>
        </div>
      ) : isLoading ? (
        <div role="status" aria-live="polite" className="mt-5 rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-600">
          <span className="mx-auto mb-3 block h-7 w-7 animate-spin rounded-full border-2 border-emerald-700 border-t-transparent" aria-hidden="true" />
          Cargando candidaturas…
        </div>
      ) : records.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <h3 className="font-semibold text-slate-900">No hay candidaturas para mostrar</h3>
          <p className="mt-2 text-sm text-slate-600">
            {total === 0
              ? "La API no ha devuelto registros."
              : "Prueba con otra búsqueda o cambia los filtros seleccionados."}
          </p>
        </div>
      ) : (
        <>
          <div className="mt-5 flex flex-col gap-2 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between">
            <p aria-live="polite">
              Mostrando <span className="font-semibold text-slate-900">{firstResult}–{lastResult}</span> de{" "}
              <span className="font-semibold text-slate-900">{total}</span> candidaturas
            </p>
            <p>La lista incluye candidaturas de todos los puestos devueltos.</p>
          </div>

          <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[48rem] border-collapse text-left text-sm">
                <caption className="sr-only">Candidaturas con puesto, estado y etapa</caption>
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                  <tr>
                    <th scope="col" className="px-5 py-4 font-semibold">Candidatura</th>
                    <th scope="col" className="px-5 py-4 font-semibold">Puesto</th>
                    <th scope="col" className="px-5 py-4 font-semibold">Estado</th>
                    <th scope="col" className="px-5 py-4 font-semibold">Etapa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {records.map((record) => (
                    <tr key={record.id} className="transition hover:bg-slate-50/80">
                      <td className="px-5 py-4">
                        <Link
                          href={`/candidates/${encodeURIComponent(record.id)}`}
                          className="font-semibold text-emerald-800 underline decoration-emerald-300 underline-offset-4 hover:text-emerald-950 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                        >
                          {record.full_name}
                        </Link>
                        <p className="mt-1 text-slate-600">{record.email}</p>
                      </td>
                      <td className="px-5 py-4 font-medium text-slate-700">{record.position}</td>
                      <td className="px-5 py-4"><StatusBadge status={record.status} /></td>
                      <td className="px-5 py-4"><StageBadge stage={record.stage} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <nav aria-label="Paginación de candidaturas" className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-600">Página {currentPage} de {totalPages}</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => updateQuery({ page: String(Math.max(1, currentPage - 1)), limit: String(limit) })}
                disabled={currentPage <= 1}
                className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Anterior
              </button>
              <button
                type="button"
                onClick={() => updateQuery({ page: String(Math.min(totalPages, currentPage + 1)), limit: String(limit) })}
                disabled={currentPage >= totalPages}
                className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Siguiente
              </button>
            </div>
          </nav>
        </>
      )}
    </section>
  );
}
