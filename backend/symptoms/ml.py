"""Classical ML over a patient's severity history (scikit-learn, no external services).

Pure functions over plain data - callers pass (timestamp, severity) pairs ordered
oldest -> newest - so they are easy to test and need no database.

* Forecast: ordinary least-squares line through severity vs. time, extended a few
  days ahead. Deliberately simple: with a handful of self-reported points per
  patient, a transparent linear trend beats a model that can't be justified.
* Spike detection: an IsolationForest over [severity, jump vs. recent average]
  flags entries that are unusual for *this* patient. Only upward outliers are kept,
  since a sudden improvement is not something to warn about.

This is a decision-support aid for a conversation with a clinician, not a diagnosis.
"""
from datetime import timedelta

import numpy as np
from sklearn.ensemble import IsolationForest
from sklearn.linear_model import LinearRegression

from .models import MAX_SEVERITY, MIN_SEVERITY

MIN_FORECAST_ENTRIES = 5
MIN_ANOMALY_ENTRIES = 8
HORIZON_DAYS = 3
ANOMALY_CONTAMINATION = 0.15  # tuned on synthetic patterns: 0.1 missed real spikes
MIN_SPIKE_MARGIN = 2.0  # must exceed the patient's average by this much to matter
RECENT_WINDOW = 3
SECONDS_PER_DAY = 86400


def _clip(value):
    return float(min(MAX_SEVERITY, max(MIN_SEVERITY, value)))


def forecast_severity(points, horizon=HORIZON_DAYS):
    """Fit a linear trend and predict the next ``horizon`` calendar days.

    Returns (slope_per_day, [{"date", "predicted_severity"}]). Caller must ensure
    there are at least MIN_FORECAST_ENTRIES points.
    """
    start = points[0][0]
    days = np.array([[(t - start).total_seconds() / SECONDS_PER_DAY] for t, _ in points])
    severities = np.array([s for _, s in points], dtype=float)

    model = LinearRegression().fit(days, severities)

    last_day = points[-1][0].date()
    forecast = []
    for step in range(1, horizon + 1):
        target = last_day + timedelta(days=step)
        offset = (target - start.date()).days
        predicted = model.predict([[offset]])[0]
        forecast.append(
            {"date": target.isoformat(), "predicted_severity": round(_clip(predicted), 1)}
        )
    return round(float(model.coef_[0]), 3), forecast


def detect_spikes(points):
    """Return indices (into ``points``) of unusually high entries for this patient."""
    severities = np.array([s for _, s in points], dtype=float)

    jumps = np.zeros_like(severities)
    for i in range(1, len(severities)):
        window = severities[max(0, i - RECENT_WINDOW) : i]
        jumps[i] = severities[i] - window.mean()

    features = np.column_stack([severities, jumps])
    forest = IsolationForest(
        n_estimators=100, contamination=ANOMALY_CONTAMINATION, random_state=42
    )
    labels = forest.fit_predict(features)  # -1 = outlier

    baseline = severities.mean()
    return [i for i, label in enumerate(labels) if label == -1 and severities[i] >= baseline + MIN_SPIKE_MARGIN]


def analyze(points):
    """Forecast + spikes with explicit 'not enough data' states instead of guessing."""
    count = len(points)
    result = {
        "entries_used": count,
        "min_entries_for_forecast": MIN_FORECAST_ENTRIES,
        "min_entries_for_spikes": MIN_ANOMALY_ENTRIES,
        "slope_per_day": None,
        "forecast": [],
        "spike_indices": [],
    }
    if count >= MIN_FORECAST_ENTRIES:
        result["slope_per_day"], result["forecast"] = forecast_severity(points)
    if count >= MIN_ANOMALY_ENTRIES:
        result["spike_indices"] = detect_spikes(points)
    return result
