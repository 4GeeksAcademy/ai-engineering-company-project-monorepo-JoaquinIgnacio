import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  INVALID_REASON_LABELS,
  SCORE_ORDER,
  STATUS_LABELS,
  STATUS_ORDER,
  type AnalysisResponse,
} from "../types/analysis";
import { BreakdownCard } from "./BreakdownCard";
import { MetricCard } from "./MetricCard";

interface ResultsDashboardProps {
  result: AnalysisResponse;
  onExport: () => void;
  exporting: boolean;
}

const number = (value: number) => value.toLocaleString("es-ES");
const percent = (value: number) => `${new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 }).format(value)}%`;

export function ResultsDashboard({ result, onExport, exporting }: ResultsDashboardProps) {
  const categoryRows = CATEGORY_ORDER.map((key) => ({
    key,
    label: CATEGORY_LABELS[key],
    count: result.category_breakdown[key]?.count ?? 0,
    percentage: result.category_breakdown[key]?.percentage ?? 0,
  }));
  const statusRows = STATUS_ORDER.map((key) => ({
    key,
    label: STATUS_LABELS[key],
    count: result.status_breakdown[key]?.count ?? 0,
    percentage: result.status_breakdown[key]?.percentage ?? 0,
  }));
  const scoreRows = SCORE_ORDER.map((score) => ({ score, count: result.satisfaction.score_distribution[score] ?? 0 }));
  const maxScore = Math.max(1, ...scoreRows.map((row) => row.count));
  const invalidReasons = Object.entries(result.invalid_breakdown)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);

  return (
    <div className="results-stack" aria-label="Resultados del análisis">
      <div className="results-title-row">
        <div><p className="eyebrow">VISTA GENERAL</p><h2>Resultados del análisis</h2><p>Resumen agregado del último archivo procesado correctamente.</p></div>
        <button className="button button-export" type="button" onClick={onExport} disabled={exporting}>
          <span aria-hidden="true">↓</span> {exporting ? "Preparando…" : "Exportar resultados"}
        </button>
      </div>
      <div className="metrics-grid">
        <MetricCard label="Registros totales" value={number(result.total_records)} note="Filas procesadas" icon="▤" tone="blue" />
        <MetricCard label="Registros válidos" value={number(result.valid_records)} note={`${percent(result.total_records ? result.valid_records / result.total_records * 100 : 0)} del total`} icon="✓" tone="green" />
        <MetricCard label="Registros inválidos" value={number(result.invalid_records)} note={result.total_records ? `${percent(result.invalid_records / result.total_records * 100)} del total` : "Sin registros inválidos"} icon="!" tone="amber" />
        <MetricCard label="Satisfacción media" value={result.satisfaction.average === null ? "—" : `${new Intl.NumberFormat("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(result.satisfaction.average)} / 5`} note={`${number(result.satisfaction.scored_closed_tickets)} tickets cerrados puntuados`} icon="☆" tone="violet" />
      </div>
      <div className="analysis-grid">
        <BreakdownCard title="Incidencias por categoría" subtitle="Distribución de registros válidos" rows={categoryRows} color="blue" />
        <BreakdownCard title="Incidencias por estado" subtitle="Distribución de registros válidos" rows={statusRows} color="green" />
      </div>
      <div className="analysis-grid lower-grid">
        <section className="panel satisfaction-card">
          <div className="section-heading compact-heading"><div><h2>Satisfacción del cliente</h2><p>Puntuaciones de tickets cerrados válidos</p></div><span className="score-average">{result.satisfaction.average === null ? "—" : `${new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2 }).format(result.satisfaction.average)} / 5`}</span></div>
          <div className="score-chart" role="img" aria-label="Distribución de puntuaciones de satisfacción del 1 al 5">
            {scoreRows.map(({ score, count }) => (
              <div className="score-column" key={score}>
                <span className="score-count">{count}</span>
                <div className="score-track"><span className="score-bar" style={{ height: `${count / maxScore * 100}%` }} /></div>
                <span className="score-label">{score} <span aria-hidden="true">★</span></span>
              </div>
            ))}
          </div>
          <p className="chart-caption">{number(result.satisfaction.scored_closed_tickets)} puntuaciones incluidas en el promedio</p>
        </section>
        <section className="panel quality-card">
          <div className="section-heading compact-heading"><div><h2>Calidad de los datos</h2><p>Motivos encontrados en el archivo</p></div><span className="quality-total">{number(result.invalid_records)} inválidos</span></div>
          {invalidReasons.length === 0 ? (
            <div className="empty-quality"><span aria-hidden="true">✓</span><p>No se encontraron registros inválidos.</p></div>
          ) : (
            <ul className="reason-list">
              {invalidReasons.map(([code, count]) => <li key={code}><span className="reason-dot" aria-hidden="true" /><span>{INVALID_REASON_LABELS[code] ?? code.replaceAll("_", " ")}</span><strong>{number(count)}</strong></li>)}
            </ul>
          )}
          <p className="overlap-note">Los motivos pueden superponerse: un registro puede incumplir más de una regla.</p>
        </section>
      </div>
      <div className="data-note"><span aria-hidden="true">i</span><span>Los porcentajes por categoría y estado se calculan sobre los registros válidos.</span></div>
    </div>
  );
}
