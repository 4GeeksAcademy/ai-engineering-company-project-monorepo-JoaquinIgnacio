interface BreakdownCardProps {
  title: string;
  subtitle: string;
  rows: Array<{ key: string; label: string; count: number; percentage: number }>;
  color: "blue" | "green" | "amber";
}

const percent = (value: number) => `${new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 }).format(value)}%`;

export function BreakdownCard({ title, subtitle, rows, color }: BreakdownCardProps) {
  return (
    <section className="panel breakdown-card">
      <div className="section-heading compact-heading">
        <div><h2>{title}</h2><p>{subtitle}</p></div>
      </div>
      <div className="breakdown-list">
        {rows.map((row) => (
          <div className="breakdown-row" key={row.key}>
            <div className="breakdown-row-heading">
              <span>{row.label}</span>
              <span className="breakdown-count">{row.count.toLocaleString("es-ES")} <small>· {percent(row.percentage)}</small></span>
            </div>
            <div className="progress-track" role="progressbar" aria-label={`${row.label}: ${percent(row.percentage)}`} aria-valuenow={Math.min(row.percentage, 100)} aria-valuemin={0} aria-valuemax={100}>
              <span className={`progress-fill fill-${color}`} style={{ width: `${Math.min(Math.max(row.percentage, 0), 100)}%` }} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
