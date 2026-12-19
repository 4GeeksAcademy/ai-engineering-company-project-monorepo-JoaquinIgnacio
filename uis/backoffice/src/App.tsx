import { useState } from "react";
import { ApiError, analyzeCsv, downloadResultsCsv } from "./services/api";
import type { AnalysisResponse } from "./types/analysis";
import { ResultsDashboard } from "./components/ResultsDashboard";
import { UploadPanel } from "./components/UploadPanel";

const NAV_ITEMS = [
  { label: "Análisis de incidencias", icon: "▦" },
  { label: "Informes", icon: "▤", disabled: true },
  { label: "Configuración", icon: "⚙", disabled: true },
];

function errorMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 413) return "El archivo supera el límite permitido de 5 MiB.";
    if (error.status === 415) return "Formato no compatible. Selecciona un archivo CSV válido.";
    if (error.status === 422) return `No se pudo procesar el archivo. ${error.message}`;
    return error.message;
  }
  return "Ocurrió un error inesperado. Puedes volver a intentarlo.";
}

function saveBlob(blob: Blob) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "results.csv";
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function App() {
  const [result, setResult] = useState<AnalysisResponse | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [activeNav, setActiveNav] = useState(NAV_ITEMS[0].label);

  async function handleAnalyze(file: File) {
    setAnalyzing(true);
    setResult(null);
    setError("");
    setNotice("");
    try {
      setResult(await analyzeCsv(file));
      setNotice("El archivo se analizó correctamente. Solo se muestran métricas agregadas.");
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleExport() {
    setExporting(true);
    setError("");
    try {
      saveBlob(await downloadResultsCsv());
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#inicio" aria-label="Nexova, ir al inicio" onClick={() => setActiveNav(NAV_ITEMS[0].label)}>
          <span className="brand-mark" aria-hidden="true"><span /><span /><span /><span /></span>
          <span className="brand-word">nexova<span>.</span></span>
        </a>
        <div className="workspace-label">WORKSPACE</div>
        <div className="workspace-switcher"><span className="workspace-avatar">N</span><span className="workspace-copy"><strong>Nexova Solutions</strong><small>Espacio de trabajo</small></span><span className="switch-chevron" aria-hidden="true">⌄</span></div>
        <div className="nav-label">MENÚ PRINCIPAL</div>
        <nav aria-label="Navegación principal">
          {NAV_ITEMS.map((item) => (
            <button key={item.label} className={`nav-item${activeNav === item.label ? " nav-item-active" : ""}`} type="button" disabled={item.disabled} onClick={() => setActiveNav(item.label)}>
              <span className="nav-icon" aria-hidden="true">{item.icon}</span><span>{item.label}</span>{item.disabled && <span className="coming-soon">Próximamente</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom"><div className="sidebar-help"><span className="help-mark">?</span><div><strong>¿Necesitas ayuda?</strong><small>Consulta la guía de análisis</small></div><span className="help-arrow" aria-hidden="true">↗</span></div><div className="sidebar-footer"><span>© 2026 Nexova Solutions</span><span className="footer-version">BACKOFFICE · V1.0</span></div></div>
      </aside>
      <div className="main-column">
        <header className="topbar"><div className="breadcrumb"><span>Operaciones</span><span className="breadcrumb-separator">/</span><strong>{activeNav}</strong></div><div className="topbar-actions"><span className="status-indicator">Servicio de análisis</span><span className="topbar-divider" /><div className="user-avatar" aria-label="Usuario de Nexova">N</div></div></header>
        <main className="main-content">
          <div className="page-heading"><div className="heading-icon" aria-hidden="true">▦</div><div><p className="eyebrow">OPERACIONES <span>/</span> ANALÍTICA</p><h1>Análisis de incidencias</h1><p className="page-subtitle">Carga, valida y explora las métricas de tus tickets de soporte.</p></div></div>
          <div className="content-layout">
            <UploadPanel busy={analyzing} onAnalyze={handleAnalyze} />
            <section className="results-area" aria-live="polite" aria-busy={analyzing || exporting}>
              {analyzing && <div className="state-card loading-state"><span className="large-spinner" aria-hidden="true" /><h2>Analizando archivo</h2><p>Estamos validando y agregando tus datos de forma segura.</p></div>}
              {!analyzing && error && <div className="state-card error-state" role="alert"><span className="state-icon" aria-hidden="true">!</span><div><h2>No se pudo completar la solicitud</h2><p>{error}</p><span className="state-hint">Puedes seleccionar otro archivo o volver a intentarlo.</span></div></div>}
              {!analyzing && notice && !error && <div className="success-notice" role="status"><span aria-hidden="true">✓</span>{notice}</div>}
              {!analyzing && result && <ResultsDashboard result={result} onExport={handleExport} exporting={exporting} />}
              {!analyzing && !result && !error && <div className="state-card empty-state"><span className="empty-illustration" aria-hidden="true"><span>▤</span><i>↗</i></span><h2>Tus resultados aparecerán aquí</h2><p>Selecciona un CSV con el formato de Nexova para ver el resumen de incidencias, estados y satisfacción.</p><div className="empty-steps"><span><b>1</b> Carga el archivo</span><span><b>2</b> Analiza los datos</span><span><b>3</b> Explora las métricas</span></div></div>}
            </section>
          </div>
          <footer className="page-footer"><span>Datos procesados de forma segura · No se guardan registros individuales</span><span>Ayuda <b>·</b> Privacidad <b>·</b> Estado del servicio</span></footer>
        </main>
      </div>
    </div>
  );
}
