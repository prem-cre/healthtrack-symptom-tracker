import { useState } from "react";
import Banner from "./components/Banner.jsx";
import PatientPicker from "./components/PatientPicker.jsx";
import SeverityChart from "./components/SeverityChart.jsx";
import SummaryCards from "./components/SummaryCards.jsx";
import SymptomForm from "./components/SymptomForm.jsx";
import SymptomTable from "./components/SymptomTable.jsx";
import useSymptoms from "./hooks/useSymptoms.js";

const STORAGE_KEY = "healthtrack.patientId";
const DEFAULT_PATIENT = "demo-patient";

export default function App() {
  const [patientId, setPatientId] = useState(
    () => localStorage.getItem(STORAGE_KEY) || DEFAULT_PATIENT,
  );
  const { logs, summary, loading, loadError, reload, addEntry } = useSymptoms(patientId);

  function changePatient(next) {
    localStorage.setItem(STORAGE_KEY, next);
    setPatientId(next);
  }

  return (
    <>
      <header className="app-header">
        <div className="app-header__inner">
          <div className="brand">
            <div className="brand__logo" aria-hidden="true">♥</div>
            <div>
              <h1>HealthTrack</h1>
              <p>Track symptoms. Share clearly with your doctor.</p>
            </div>
          </div>
          <PatientPicker key={patientId} patientId={patientId} onChange={changePatient} />
        </div>
      </header>

      <main className="container">
        <SymptomForm onSubmit={addEntry} />

        <div className="stack">
          {loadError && (
            <Banner kind="error" actionLabel="Try again" onAction={reload}>
              Couldn't load symptoms for “{patientId}”. {loadError.message}
            </Banner>
          )}
          <SummaryCards summary={summary} />
          <SeverityChart logs={logs} />
          <SymptomTable logs={logs} loading={loading} />
        </div>
      </main>
    </>
  );
}
