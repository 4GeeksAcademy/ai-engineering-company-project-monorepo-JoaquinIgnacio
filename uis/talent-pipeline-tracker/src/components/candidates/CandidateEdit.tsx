"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { ApiError, getRecord } from "@/lib/api/client";
import CandidateForm from "@/components/candidates/CandidateForm";
import type { CandidateRecord } from "@/types/models";

export default function CandidateEdit({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [record, setRecord] = useState<CandidateRecord | null>(null);
  const [loadError, setLoadError] = useState<{ id: string; message: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    getRecord(id)
      .then((loaded) => {
        if (!controller.signal.aborted) {
          setRecord(loaded);
          setLoadError(null);
        }
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setRecord(null);
        setLoadError({
          id,
          message: cause instanceof ApiError && cause.status === 404
            ? "No se encontró la candidatura solicitada."
            : cause instanceof Error ? cause.message : "No se pudo cargar la candidatura.",
        });
      });
    return () => controller.abort();
  }, [id]);

  const error = loadError?.id === id ? loadError.message : null;
  const isLoading = record?.id !== id && !error;

  return (
    <main className="mx-auto min-h-screen w-full max-w-5xl px-5 py-8 sm:px-8 sm:py-12">
      {isLoading ? (
        <div role="status" className="mt-8 rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-600 shadow-sm">Cargando candidatura…</div>
      ) : error ? (
        <section role="alert" className="mt-8 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-950">
          <h1 className="text-xl font-semibold">No se pudo abrir la edición</h1>
          <p className="mt-2 text-sm">{error}</p>
          <Link href={`/candidates/${encodeURIComponent(id)}`} className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-emerald-800 underline">Volver al detalle</Link>
        </section>
      ) : record ? <CandidateForm candidate={record} /> : null}
    </main>
  );
}