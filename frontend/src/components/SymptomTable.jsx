import { useState } from "react";
import { formatTimestamp, severityColor } from "../utils/format.js";

/** Table of logged symptoms with a newest/oldest toggle. Expects logs oldest-first (API order). */
export default function SymptomTable({ logs, loading }) {
  const [newestFirst, setNewestFirst] = useState(true);
  const rows = newestFirst ? [...logs].reverse() : logs;

  return (
    <section className="card" aria-label="Symptom history">
      <h2 className="card__title">
        <span>Symptom history</span>
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() => setNewestFirst((v) => !v)}
          disabled={logs.length < 2}
        >
          {newestFirst ? "Newest first ↓" : "Oldest first ↑"}
        </button>
      </h2>

      {loading ? (
        <div aria-busy="true" aria-label="Loading symptoms">
          {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton" />)}
        </div>
      ) : logs.length === 0 ? (
        <div className="empty">
          <div className="empty__icon" aria-hidden="true">🩺</div>
          <p>No symptoms logged yet.<br />Add your first entry to start tracking.</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">When</th>
                <th scope="col">Symptom</th>
                <th scope="col">Severity</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((log) => (
                <tr key={log.id}>
                  <td>{formatTimestamp(log.timestamp)}</td>
                  {/* Rendered as text by React, so HTML in a description is never executed. */}
                  <td className="desc">{log.description}</td>
                  <td>
                    <span className="badge" style={{ background: severityColor(log.severity) }}>
                      {log.severity}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
