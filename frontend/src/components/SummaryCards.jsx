const TREND_LABELS = {
  improving: "Improving ↘",
  worsening: "Worsening ↗",
  stable: "Stable →",
  insufficient_data: "Not enough data",
};

/** Provider-facing snapshot from GET /summary/. */
export default function SummaryCards({ summary }) {
  if (!summary || summary.count === 0) return null;

  return (
    <section className="card" aria-label="Summary for your provider">
      <h2 className="card__title">Summary for your provider</h2>
      <div className="stats">
        <Stat label="Entries" value={summary.count} />
        <Stat label="Average" value={`${summary.average_severity}/10`} />
        <Stat label="Peak" value={`${summary.max_severity}/10`} />
        <Stat label="Latest" value={`${summary.latest_severity}/10`} />
        <Stat
          label="Trend"
          value={TREND_LABELS[summary.trend]}
          className={`trend--${summary.trend}`}
        />
      </div>
      {summary.top_symptoms.length > 0 && (
        <p className="hint" style={{ marginTop: "0.9rem", color: "var(--muted)" }}>
          Most reported:{" "}
          {summary.top_symptoms.map((s) => `${s.description} (${s.count})`).join(", ")}
        </p>
      )}
    </section>
  );
}

function Stat({ label, value, className = "" }) {
  return (
    <div className="stat">
      <div className="stat__label">{label}</div>
      <div className={`stat__value ${className}`} style={{ fontSize: className ? "1rem" : undefined }}>
        {value}
      </div>
    </div>
  );
}
