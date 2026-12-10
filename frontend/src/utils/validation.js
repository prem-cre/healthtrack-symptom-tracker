import { MAX_DESCRIPTION, MAX_SEVERITY, MIN_SEVERITY } from "./format.js";

/**
 * Client-side mirror of the API rules, so users get instant feedback.
 * The server still validates everything - this is purely for UX.
 * Returns an object of { field: message }; empty means valid.
 */
export function validateEntry({ description, severity }) {
  const errors = {};
  const text = (description ?? "").trim();

  if (!text) errors.description = "Please describe your symptom.";
  else if (text.length > MAX_DESCRIPTION)
    errors.description = `Keep it under ${MAX_DESCRIPTION} characters.`;

  const level = Number(severity);
  if (!Number.isInteger(level) || level < MIN_SEVERITY || level > MAX_SEVERITY)
    errors.severity = `Severity must be a whole number from ${MIN_SEVERITY} to ${MAX_SEVERITY}.`;

  return errors;
}

const PATIENT_ID = /^[A-Za-z0-9_-]{1,64}$/;

export function validatePatientId(value) {
  return PATIENT_ID.test((value ?? "").trim())
    ? null
    : "Use letters, numbers, - or _ (max 64).";
}
