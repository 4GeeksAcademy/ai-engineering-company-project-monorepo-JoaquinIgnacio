import CandidateDetail from "@/components/candidates/CandidateDetail";
import { Suspense } from "react";

type CandidatePageProps = {
  params: Promise<{ id: string }>;
};

export default function CandidatePage({ params }: CandidatePageProps) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto min-h-screen w-full max-w-5xl px-5 py-8 sm:px-8 sm:py-12">
          <div role="status" aria-live="polite" className="mt-8 rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-600 shadow-sm">
            <span className="mx-auto mb-3 block h-7 w-7 animate-spin rounded-full border-2 border-emerald-700 border-t-transparent" aria-hidden="true" />
            Cargando candidatura…
          </div>
        </main>
      }
    >
      <CandidateDetail params={params} />
    </Suspense>
  );
}