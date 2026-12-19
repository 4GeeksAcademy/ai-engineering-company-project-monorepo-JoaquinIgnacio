import { useRef, useState, type ChangeEvent, type DragEvent } from "react";

interface UploadPanelProps {
  busy: boolean;
  onAnalyze: (file: File) => Promise<void>;
}

const MAX_BYTES = 5 * 1024 * 1024;
const formatSize = (size: number) => size < 1024 * 1024
  ? `${Math.max(1, Math.round(size / 1024))} KB`
  : `${(size / (1024 * 1024)).toFixed(2)} MB`;

export function UploadPanel({ busy, onAnalyze }: UploadPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");

  function acceptFile(candidate?: File) {
    setError("");
    if (!candidate) return;
    if (!candidate.name.toLowerCase().endsWith(".csv")) {
      setFile(null);
      setError("Selecciona un archivo con extensión .csv.");
      return;
    }
    if (candidate.size > MAX_BYTES) {
      setFile(null);
      setError("El archivo supera el límite de 5 MiB.");
      return;
    }
    setFile(candidate);
  }

  function onInputChange(event: ChangeEvent<HTMLInputElement>) {
    acceptFile(event.target.files?.[0]);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    acceptFile(event.dataTransfer.files?.[0]);
  }

  async function submit() {
    if (!file || busy) return;
    await onAnalyze(file);
  }

  return (
    <section className="upload-card" aria-labelledby="upload-title">
      <div className="section-heading">
        <div>
          <p className="eyebrow">IMPORTAR DATOS</p>
          <h2 id="upload-title">Carga un archivo CSV</h2>
        </div>
        <span className="file-limit">Máximo 5 MiB</span>
      </div>
      <div
        className={`dropzone${dragging ? " dropzone-active" : ""}`}
        onDragEnter={(event) => { event.preventDefault(); setDragging(true); }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
        }}
        onDrop={onDrop}
      >
        <div className="upload-icon" aria-hidden="true">↑</div>
        <p className="drop-title">Arrastra y suelta tu archivo aquí</p>
        <p className="drop-subtitle">o selecciónalo desde tu dispositivo</p>
        <button className="button button-secondary" type="button" onClick={() => inputRef.current?.click()} disabled={busy}>
          Seleccionar CSV
        </button>
        <input
          ref={inputRef}
          className="visually-hidden"
          type="file"
          accept=".csv,text/csv"
          aria-label="Seleccionar archivo CSV"
          onChange={onInputChange}
          disabled={busy}
        />
      </div>
      {file && (
        <div className="selected-file" aria-live="polite">
          <span className="csv-file-icon" aria-hidden="true">CSV</span>
          <div className="selected-file-copy">
            <strong>{file.name}</strong>
            <span>{formatSize(file.size)}</span>
          </div>
          <button className="remove-file" type="button" aria-label="Quitar archivo seleccionado" onClick={() => { setFile(null); setError(""); if (inputRef.current) inputRef.current.value = ""; }} disabled={busy}>×</button>
        </div>
      )}
      {error && <p className="inline-error" role="alert">{error}</p>}
      <button className="button button-primary analyze-button" type="button" onClick={submit} disabled={!file || busy}>
        {busy ? <><span className="spinner" aria-hidden="true" /> Analizando archivo…</> : "Analizar incidencias"}
      </button>
      <p className="privacy-note"><span aria-hidden="true">⌑</span> El archivo se procesa en el backend. La interfaz solo recibe métricas agregadas.</p>
    </section>
  );
}
