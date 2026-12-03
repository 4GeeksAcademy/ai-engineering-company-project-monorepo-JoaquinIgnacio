import CandidateList from "@/components/candidates/CandidateList";

export default function Home() {
  return (
    <main className="mx-auto min-h-screen w-full max-w-7xl px-5 py-10 sm:px-8 sm:py-14">
      <header className="rounded-3xl bg-slate-950 px-6 py-8 text-white shadow-lg sm:px-10 sm:py-10">
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-sm font-medium text-emerald-100">
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-400" />
          Nexova Solutions · Operaciones de Selección
        </div>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">Talent Pipeline Tracker</h1>
        <p className="mt-4 max-w-3xl text-base leading-7 text-slate-300 sm:text-lg">
          Vista de consulta de candidaturas conectada a Talent Tracker API. La API es compartida entre contextos; se muestran todos los puestos devueltos, sin asignar una vacante artificial.
        </p>
      </header>

      <CandidateList />

      <footer className="mt-12 border-t border-slate-200 pt-5 text-xs leading-5 text-slate-500">
        Etapa 2 · Listado, búsqueda, filtros y paginación. Esta interfaz es de solo lectura.
      </footer>
    </main>
  );
}
