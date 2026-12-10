import { useState } from "react";
import { validatePatientId } from "../utils/validation.js";

/** Lets the user switch which patient's log is shown (stands in for login; auth is out of scope). */
export default function PatientPicker({ patientId, onChange }) {
  const [draft, setDraft] = useState(patientId);
  const [error, setError] = useState(null);

  function submit(event) {
    event.preventDefault();
    const message = validatePatientId(draft);
    setError(message);
    if (!message) onChange(draft.trim());
  }

  return (
    <form className="patient-picker" onSubmit={submit} noValidate>
      <label htmlFor="patient-id">Patient ID</label>
      <input
        id="patient-id"
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        aria-invalid={Boolean(error)}
      />
      <button className="btn btn--ghost" style={{ color: "#fff", borderColor: "rgba(255,255,255,.5)" }}>
        Switch
      </button>
      {error && <span role="alert" style={{ fontSize: "0.8rem" }}>{error}</span>}
    </form>
  );
}
