import { formatShortDate, severityColor } from "../utils/format.js";

function trendSentence(slope) {
  const perWeek = Math.abs(slope * 7).toFixed(1);
  if (Math.abs(slope * 7) < 0.3) return "Severity is holding roughly steady.";
  return slope > 0
    ? `Severity is drifting up by about ${perWeek} points a week.`
    : `Severity is drifting down by about ${perWeek} points a week.`;
}

/** Output of the scikit-learn model: next-days forecast and unusually high entries. */
export default function InsightsCard({ forecast }) {
  if (!forecast) return null;
  const { status, entries_used: used, min_entries_for_forecast: need } = forecast;

  return (
    <section className="card" aria-label="Trend forecast">
      <h2 className="card__title">
        <span>Forecast &amp; unusual spikes</span>
        <span className="tag">ML</span>
      </h2>

      {status === "insufficient_data" ? (
        <p className="hint">
          Log at least {need} symptoms to unlock a forecast ({used} so far). With fewer entries any
          prediction would be a guess.
        </p>
      ) : (
        <>
          <p style={{ margin: "0 0 0.8rem" }}>{trendSentence(forecast.slope_per_day)}</p>
          <div className="stats">
            {forecast.forecast.map((p) => (
              <div className="stat" key={p.date}>
                <div className="stat__label">{formatShortDate(`${p.date}T09:00:00`)}</div>
                <div className="stat__value" style={{ color: severityColor(p.predicted_severity) }}>
                  {p.predicted_severity}
                  <span style={{ fontSize: "0.8rem", color: "var(--muted)" }}>/10</span>
                </div>
              </div>
            ))}
          </div>

          <h3 className="subhead">Unusual spikes</h3>
          {forecast.spikes.length > 0 ? (
            <ul className="spike-list">
              {forecast.spikes.map((s) => (
                <li key={s.id}>
                  <strong>{formatShortDate(s.timestamp)}</strong> – {s.description}{" "}
                  <span className="badge" style={{ background: severityColor(s.severity) }}>{s.severity}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="hint">
              {used < forecast.min_entries_for_spikes
                ? `Spike detection needs ${forecast.min_entries_for_spikes} entries.`
                : "No unusual spikes found."}
            </p>
          )}
        </>
      )}
      <p className="hint" style={{ marginTop: "0.8rem" }}>
        Statistical estimate from your own entries (linear trend + isolation forest). Not a diagnosis.
      </p>
    </section>
  );
}
