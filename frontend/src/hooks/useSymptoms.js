import { useCallback, useEffect, useRef, useState } from "react";
import { createSymptom, fetchSummary, fetchSymptoms } from "../api/client.js";

/** Loads a patient's logs + summary and exposes `addEntry`. Handles load errors and patient switches. */
export default function useSymptoms(patientId) {
  const [logs, setLogs] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const latestRequest = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++latestRequest.current;
    setLoading(true);
    setLoadError(null);
    try {
      const [nextLogs, nextSummary] = await Promise.all([
        fetchSymptoms(patientId),
        fetchSummary(patientId),
      ]);
      // Ignore stale responses (user switched patient while this was in flight).
      if (requestId !== latestRequest.current) return;
      setLogs(nextLogs);
      setSummary(nextSummary);
    } catch (err) {
      if (requestId !== latestRequest.current) return;
      setLoadError(err);
    } finally {
      if (requestId === latestRequest.current) setLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    setLogs([]);
    setSummary(null);
    load();
  }, [load]);

  /** Submit a new entry, then refresh. Rejects with ApiError so the form can react. */
  const addEntry = useCallback(
    async ({ description, severity }) => {
      await createSymptom({ patientId, description, severity });
      await load();
    },
    [patientId, load],
  );

  return { logs, summary, loading, loadError, reload: load, addEntry };
}
