import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatShortDate, formatTimestamp, MAX_SEVERITY, MIN_SEVERITY } from "../utils/format.js";

/** Builds chart rows: actual entries, then forecast points joined to the last real one. */
export function buildChartData(logs, forecast) {
  const spikeIds = new Set((forecast?.spikes ?? []).map((s) => s.id));
  const rows = logs.map((log) => ({
    time: new Date(log.timestamp).getTime(),
    severity: log.severity,
    description: log.description,
    isSpike: spikeIds.has(log.id),
  }));

  const predictions = forecast?.forecast ?? [];
  if (rows.length && predictions.length) {
    // Repeat the last real value on the forecast line so the dashed line starts there.
    rows[rows.length - 1].predicted = rows[rows.length - 1].severity;
    predictions.forEach((p) =>
      rows.push({
        time: new Date(`${p.date}T09:00:00`).getTime(),
        predicted: p.predicted_severity,
      }),
    );
  }
  return rows;
}

function SeverityDot({ cx, cy, payload }) {
  if (cx == null || cy == null || payload.severity == null) return null;
  return payload.isSpike ? (
    <circle cx={cx} cy={cy} r={7} fill="#b42318" stroke="#fff" strokeWidth={2} />
  ) : (
    <circle cx={cx} cy={cy} r={4} fill="#fff" stroke="#0f766e" strokeWidth={2} />
  );
}

/** Line chart of severity over time, with the ML forecast (dashed) and flagged spikes (red). */
export default function SeverityChart({ logs, forecast }) {
  const data = buildChartData(logs, forecast);

  return (
    <section className="card" aria-label="Severity trend">
      <h2 className="card__title">Severity trend</h2>
      {logs.length < 2 ? (
        <div className="empty">
          <div className="empty__icon" aria-hidden="true">📈</div>
          <p>Log at least two symptoms to see your trend over time.</p>
        </div>
      ) : (
        <div style={{ width: "100%", height: 280 }}>
          <ResponsiveContainer>
            <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: -16 }}>
              <CartesianGrid stroke="#e6ecef" strokeDasharray="3 3" />
              <XAxis
                dataKey="time"
                type="number"
                scale="time"
                domain={["dataMin", "dataMax"]}
                tickFormatter={(t) => formatShortDate(t)}
                tick={{ fontSize: 12 }}
              />
              <YAxis
                domain={[MIN_SEVERITY, MAX_SEVERITY]}
                allowDecimals={false}
                ticks={[1, 3, 5, 7, 10]}
                tick={{ fontSize: 12 }}
              />
              <Tooltip
                labelFormatter={(t) => formatTimestamp(t)}
                formatter={(value, name, item) => [
                  name === "Forecast" ? `${value}/10 (predicted)` : `${value}/10 – ${item.payload.description}`,
                  name,
                ]}
              />
              <Legend verticalAlign="bottom" height={28} />
              <Line
                name="Severity"
                type="monotone"
                dataKey="severity"
                stroke="#0f766e"
                strokeWidth={2.5}
                dot={<SeverityDot />}
                activeDot={{ r: 6 }}
                isAnimationActive={false}
                connectNulls
              />
              {data.some((d) => d.predicted != null) && (
                <Line
                  name="Forecast"
                  type="linear"
                  dataKey="predicted"
                  stroke="#7c5cbf"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                  dot={{ r: 3, fill: "#7c5cbf" }}
                  isAnimationActive={false}
                  connectNulls
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
