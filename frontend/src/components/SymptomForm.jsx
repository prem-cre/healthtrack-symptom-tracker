import { useState } from "react";
import { ApiError } from "../api/client.js";
import { MAX_DESCRIPTION, MAX_SEVERITY, MIN_SEVERITY, severityColor } from "../utils/format.js";
import { validateEntry } from "../utils/validation.js";
import Banner from "./Banner.jsx";

const firstMessage = (value) => (Array.isArray(value) ? value[0] : value);

/**
 * Form for logging one symptom.
 * `onSubmit({description, severity})` must return a promise; rejecting with an
 * ApiError drives the error feedback (field errors vs. a retryable banner).
 */
export default function SymptomForm({ onSubmit, disabled = false }) {
  const [description, setDescription] = useState("");
  const [severity, setSeverity] = useState(5);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null); // {kind, message}

  async function handleSubmit(event) {
    event?.preventDefault();
    if (submitting) return;

    const clientErrors = validateEntry({ description, severity });
    setErrors(clientErrors);
    setFeedback(null);
    if (Object.keys(clientErrors).length > 0) return;

    setSubmitting(true);
    try {
      await onSubmit({ description: description.trim(), severity: Number(severity) });
      setDescription("");
      setSeverity(5);
      setFeedback({ kind: "success", message: "Symptom logged." });
    } catch (err) {
      if (err instanceof ApiError && err.kind === "validation") {
        setErrors(
          Object.fromEntries(
            Object.entries(err.fields).map(([field, msgs]) => [field, firstMessage(msgs)]),
          ),
        );
        setFeedback({ kind: "error", message: err.message });
      } else {
        // Inputs are kept so the user can simply retry.
        setFeedback({
          kind: "error",
          message: err instanceof ApiError ? err.message : "Unexpected error. Please try again.",
          retry: true,
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="card" onSubmit={handleSubmit} noValidate aria-label="Log a symptom">
      <h2 className="card__title">Log a symptom</h2>

      {feedback && (
        <Banner
          kind={feedback.kind}
          actionLabel={feedback.retry ? "Retry" : undefined}
          onAction={feedback.retry ? handleSubmit : undefined}
        >
          {feedback.message}
        </Banner>
      )}

      <div className={`field ${errors.description ? "field--error" : ""}`}>
        <label htmlFor="description">What are you feeling?</label>
        <textarea
          id="description"
          value={description}
          maxLength={MAX_DESCRIPTION + 50}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="e.g. Throbbing headache behind the eyes"
          aria-invalid={Boolean(errors.description)}
          aria-describedby={errors.description ? "description-error" : undefined}
        />
        {errors.description ? (
          <span id="description-error" className="field__error">{errors.description}</span>
        ) : (
          <span className="hint">{description.trim().length}/{MAX_DESCRIPTION}</span>
        )}
      </div>

      <div className={`field ${errors.severity ? "field--error" : ""}`}>
        <label htmlFor="severity">Severity ({MIN_SEVERITY} mild – {MAX_SEVERITY} severe)</label>
        <div className="severity">
          <input
            id="severity"
            type="range"
            min={MIN_SEVERITY}
            max={MAX_SEVERITY}
            step="1"
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
          />
          <span className="severity__value" style={{ background: severityColor(Number(severity)) }}>
            {severity}
          </span>
        </div>
        {errors.severity && <span className="field__error">{errors.severity}</span>}
      </div>

      <button className="btn" type="submit" disabled={submitting || disabled}>
        {submitting ? "Saving…" : "Add to my log"}
      </button>
    </form>
  );
}
