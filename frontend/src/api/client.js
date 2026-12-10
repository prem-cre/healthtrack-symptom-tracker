const BASE_URL = import.meta.env.VITE_API_URL ?? "";
const TIMEOUT_MS = 10_000;

/** Error with a `kind` the UI can branch on: network | timeout | validation | server. */
export class ApiError extends Error {
  constructor(kind, message, { fields = {}, status = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.fields = fields;
    this.status = status;
  }
}

async function request(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...options,
      headers: { "Content-Type": "application/json", ...options.headers },
      signal: controller.signal,
    });
  } catch (err) {
    if (err.name === "AbortError") {
      throw new ApiError("timeout", "The server took too long to respond. Please try again.");
    }
    throw new ApiError(
      "network",
      "Can't reach the server. Check your connection and try again.",
    );
  } finally {
    clearTimeout(timer);
  }

  let body = null;
  try {
    body = await response.json();
  } catch {
    // non-JSON body (e.g. proxy error page) - handled below
  }

  if (response.ok) return body;

  const apiError = body?.error;
  if (response.status === 400 && apiError?.fields) {
    throw new ApiError("validation", apiError.message, {
      fields: apiError.fields,
      status: 400,
    });
  }
  throw new ApiError(
    "server",
    apiError?.message ?? "Something went wrong on our side. Please try again.",
    { status: response.status },
  );
}

export function createSymptom({ patientId, description, severity }) {
  return request("/api/symptoms/", {
    method: "POST",
    body: JSON.stringify({ patient_id: patientId, description, severity }),
  });
}

export function fetchSymptoms(patientId) {
  return request(`/api/patients/${encodeURIComponent(patientId)}/symptoms/`);
}

export function fetchSummary(patientId) {
  return request(`/api/patients/${encodeURIComponent(patientId)}/summary/`);
}
