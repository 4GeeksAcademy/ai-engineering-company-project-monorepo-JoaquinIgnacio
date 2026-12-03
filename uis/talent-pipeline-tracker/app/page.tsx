export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col justify-center px-6 py-16 sm:px-10">
      <div className="mb-10 inline-flex w-fit items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-800">
        <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-600" />
        Nexova Solutions · Operaciones de Selección
      </div>
      <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-slate-950 sm:text-6xl">
        Talent Pipeline Tracker
      </h1>
      <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-600">
        Base técnica del seguimiento de candidaturas para el proceso de
        Asistente de Dirección. La estructura de dominio y el cliente de lectura
        de la API están preparados; el listado operativo todavía no está
        implementado.
      </p>
      <section
        aria-labelledby="status-heading"
        className="mt-10 max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <h2 id="status-heading" className="text-lg font-semibold text-slate-900">
          Estado de esta etapa
        </h2>
        <ul className="mt-4 space-y-3 text-sm leading-6 text-slate-600">
          <li>API oficial verificada mediante OpenAPI y operaciones GET.</li>
          <li>Modelos TypeScript alineados con el contrato observado.</li>
          <li>Sin escrituras ni cambios en registros remotos.</li>
        </ul>
      </section>
    </main>
  );
}
