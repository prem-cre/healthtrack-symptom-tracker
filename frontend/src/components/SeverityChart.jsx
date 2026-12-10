import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatShortDate, formatTimestamp, MAX_SEVERITY, MIN_SEVERITY } from "../utils/format.js";

/** Line chart of severity over time. Needs at least two points to show a trend. */
export default function SeverityChart({ logs }) {
  const data = logs.map((log) => ({
    id: log.id,
    time: new Date(log.timestamp).getTime(),
    severity: log.severity,
    description: log.description,
  }));

  return (
    <section className="card" aria-label="Severity trend">
      <h2 className="card__title">Severity trend</h2>
      {data.length < 2 ? (
        <div className="empty">
          <div className="empty__icon" aria-hidden="true">📈</div>
          <p>Log at least two symptoms to see your trend over time.</p>
        </div>
      ) : (
        <div style={{ width: "100%", height: 260 }}>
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
                formatter={(value, _name, item) => [`${value}/10 – ${item.payload.description}`, "Severity"]}
              />
              <Line
                type="monotone"
                dataKey="severity"
                stroke="#0f766e"
                strokeWidth={2.5}
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
