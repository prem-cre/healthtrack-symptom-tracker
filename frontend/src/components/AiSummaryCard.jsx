import { useState } from "react";
import { ApiError, generateAiSummary } from "../api/client.js";
import Banner from "./Banner.jsx";

/** "Generate summary for my doctor": calls the AI endpoint on demand. */
export default function AiSummaryCard({ patientId, hasLogs }) {
  const [state, setState] = useState({ status: "idle" }); // idle | loading | done | error

  async function generate() {
    setState({ status: "loading" });
    try {
      const result = await generateAiSummary(patientId);
      setState({ status: "done", result });
    } catch (err) {
      setState({
        status: "error",
        message: err instanceof ApiError ? err.message : "Couldn't generate a summary.",
      });
    }
  }

  const loading = state.status === "loading";

  return (
    <section className="card" aria-label="Summary for my doctor">
      <h2 className="card__title">
        <span>Summary for my doctor</span>
        <span className="tag">AI</span>
      </h2>

      {state.status === "error" && (
        <Banner kind="error" actionLabel="Retry" onAction={generate}>{state.message}</Banner>
      )}

      {state.status === "done" && (
        <div className="ai-summary">
          <p>{state.result.summary}</p>
          <p className="hint">
            {state.result.source === "gemini"
              ? "Written by Google Gemini."
              : "Basic summary (AI unavailable right now)."}{" "}
            {state.result.disclaimer}
          </p>
        </div>
      )}

      {state.status === "idle" && (
        <p className="hint">
          Turns your log into a short paragraph you can share. Only your symptom entries are sent –
          never your patient ID.
        </p>
      )}

      <button
        type="button"
        className="btn"
        style={{ marginTop: "0.8rem" }}
        onClick={generate}
        disabled={!hasLogs || loading}
      >
        {loading ? "Writing summary…" : state.status === "done" ? "Regenerate" : "Generate summary for my doctor"}
      </button>
      {!hasLogs && <p className="hint">Log a symptom first.</p>}
    </section>
  );
}
