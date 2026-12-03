import CandidateEdit from "@/components/candidates/CandidateEdit";
import { Suspense } from "react";

export default function CandidateEditPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<main className="mx-auto min-h-screen w-full max-w-5xl px-5 py-8 sm:px-8 sm:py-12"><p role="status">Cargando candidatura…</p></main>}>
      <CandidateEdit params={params} />
    </Suspense>
  );
}