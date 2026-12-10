export const MIN_SEVERITY = 1;
export const MAX_SEVERITY = 10;
export const MAX_DESCRIPTION = 500;

/** Green for mild (1-3), amber for moderate (4-6), red for severe (7-10). */
export function severityColor(severity) {
  if (severity <= 3) return "#1a7f4b";
  if (severity <= 6) return "#c77d00";
  return "#b42318";
}

export function formatTimestamp(iso) {
  return new Date(iso).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatShortDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
