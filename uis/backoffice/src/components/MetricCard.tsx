interface MetricCardProps {
  label: string;
  value: string | number;
  note: string;
  icon: string;
  tone: "blue" | "green" | "amber" | "violet";
}

export function MetricCard({ label, value, note, icon, tone }: MetricCardProps) {
  return (
    <article className="metric-card">
      <div className="metric-topline">
        <span className="metric-label">{label}</span>
        <span className={`metric-icon tone-${tone}`} aria-hidden="true">{icon}</span>
      </div>
      <strong className="metric-value">{value}</strong>
      <span className="metric-note">{note}</span>
    </article>
  );
}
