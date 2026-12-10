"""Summary statistics for a patient's symptom history.

Pure functions over plain data (no ORM, no HTTP) so they are trivial to test
and reuse. Callers pass (description, severity) pairs ordered oldest -> newest.
"""
from collections import Counter

MIN_ENTRIES_FOR_TREND = 4
TREND_THRESHOLD = 0.5  # average severity change that counts as a real shift


def compute_trend(severities):
    """Compare the average of the older half with the newer half.

    Returns 'improving', 'worsening', 'stable' or 'insufficient_data'.
    """
    if len(severities) < MIN_ENTRIES_FOR_TREND:
        return "insufficient_data"
    mid = len(severities) // 2
    older, newer = severities[:mid], severities[mid:]
    delta = sum(newer) / len(newer) - sum(older) / len(older)
    if delta <= -TREND_THRESHOLD:
        return "improving"
    if delta >= TREND_THRESHOLD:
        return "worsening"
    return "stable"


def summarize(entries, top_n=3):
    """Build the provider summary from ordered (description, severity) pairs."""
    if not entries:
        return {
            "count": 0,
            "average_severity": None,
            "min_severity": None,
            "max_severity": None,
            "latest_severity": None,
            "trend": "insufficient_data",
            "top_symptoms": [],
        }

    severities = [severity for _, severity in entries]
    counts = Counter(description.strip().lower() for description, _ in entries)
    return {
        "count": len(entries),
        "average_severity": round(sum(severities) / len(severities), 1),
        "min_severity": min(severities),
        "max_severity": max(severities),
        "latest_severity": severities[-1],
        "trend": compute_trend(severities),
        "top_symptoms": [
            {"description": text, "count": n} for text, n in counts.most_common(top_n)
        ],
    }
