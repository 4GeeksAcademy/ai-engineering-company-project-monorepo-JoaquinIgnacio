import CandidateList from "@/components/candidates/CandidateList";
import { Suspense } from "react";

export default function Home() {
  return (
    <main className="mx-auto min-h-screen w-full max-w-7xl px-5 py-10 sm:px-8 sm:py-14">
      <header className="rounded-3xl bg-slate-950 px-6 py-8 text-white shadow-lg sm:px-10 sm:py-10">
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-sm font-medium text-emerald-100">
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-400" />
          Nexova Solutions · Operaciones de Selección
        </div>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">Talent Pipeline Tracker</h1>
        <p className="mt-4 max-w-3xl text-base leading-7 text-slate-200 sm:text-lg">
          Acompañamos cada proceso de selección con información clara y actualizada para que el equipo de Nexova pueda centrarse en encontrar el mejor talento.
        </p>
      </header>

      <Suspense fallback={<div role="status" className="mt-10 rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-600">Preparando filtros…</div>}>
        <CandidateList />
      </Suspense>

      <footer className="mt-12 border-t border-slate-200 pt-5 text-xs leading-5 text-slate-500">
        Talent Pipeline Tracker · Listado, búsqueda, filtros y edición de datos generales.
      </footer>
    </main>
  );
}
