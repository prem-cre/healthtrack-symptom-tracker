from datetime import datetime, timedelta, timezone

from django.test import SimpleTestCase
from rest_framework.test import APITestCase

from symptoms import ml
from symptoms.models import SymptomLog

T0 = datetime(2026, 12, 1, 9, 0, tzinfo=timezone.utc)


def points(severities):
    return [(T0 + timedelta(days=i), s) for i, s in enumerate(severities)]


class ForecastTests(SimpleTestCase):
    def test_rising_series_forecasts_higher_values(self):
        slope, forecast = ml.forecast_severity(points([2, 3, 4, 5, 6, 7]))
        self.assertAlmostEqual(slope, 1.0, places=2)
        self.assertEqual([f["predicted_severity"] for f in forecast], [8.0, 9.0, 10.0])

    def test_forecast_is_clipped_to_valid_severity_range(self):
        _, rising = ml.forecast_severity(points([5, 6, 7, 8, 9, 10]), horizon=5)
        _, falling = ml.forecast_severity(points([6, 5, 4, 3, 2, 1]), horizon=5)
        self.assertTrue(all(1 <= f["predicted_severity"] <= 10 for f in rising + falling))
        self.assertEqual(rising[-1]["predicted_severity"], 10.0)
        self.assertEqual(falling[-1]["predicted_severity"], 1.0)

    def test_forecast_dates_follow_the_last_entry(self):
        _, forecast = ml.forecast_severity(points([4, 4, 4, 4, 4]))
        self.assertEqual(forecast[0]["date"], "2026-12-06")
        self.assertEqual(len(forecast), ml.HORIZON_DAYS)

    def test_flat_series_has_zero_slope(self):
        slope, forecast = ml.forecast_severity(points([5, 5, 5, 5, 5]))
        self.assertEqual(slope, 0.0)
        self.assertEqual({f["predicted_severity"] for f in forecast}, {5.0})


class SpikeTests(SimpleTestCase):
    def test_flags_planted_spikes(self):
        severities = [4, 4, 5, 4, 4, 9, 4, 5, 4, 4, 10, 5, 4, 4, 5, 4, 9, 4]
        flagged = ml.detect_spikes(points(severities))
        self.assertEqual(flagged, [5, 10, 16])

    def test_ignores_normal_wobble(self):
        self.assertEqual(ml.detect_spikes(points([4, 5] * 7)), [])

    def test_is_deterministic(self):
        series = points([3, 4, 3, 9, 4, 3, 4, 3, 4, 10, 3])
        self.assertEqual(ml.detect_spikes(series), ml.detect_spikes(series))

    def test_never_flags_sudden_improvement(self):
        flagged = ml.detect_spikes(points([8, 8, 9, 8, 8, 1, 8, 9, 8, 8]))
        self.assertNotIn(5, flagged)


class AnalyzeTests(SimpleTestCase):
    def test_too_little_data_returns_empty_results(self):
        result = ml.analyze(points([5, 6, 7]))
        self.assertEqual(result["forecast"], [])
        self.assertEqual(result["spike_indices"], [])
        self.assertIsNone(result["slope_per_day"])

    def test_forecast_available_before_spikes(self):
        result = ml.analyze(points([3, 4, 5, 6, 7]))
        self.assertEqual(len(result["forecast"]), ml.HORIZON_DAYS)
        self.assertEqual(result["spike_indices"], [])


class ForecastEndpointTests(APITestCase):
    def seed(self, patient, severities):
        for i, severity in enumerate(severities):
            SymptomLog.objects.create(
                patient_id=patient, description=f"entry {i}", severity=severity,
                timestamp=T0 + timedelta(days=i),
            )

    def test_unknown_patient_is_insufficient_data_not_error(self):
        response = self.client.get("/api/patients/ghost/forecast/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["status"], "insufficient_data")
        self.assertEqual(response.data["forecast"], [])

    def test_returns_forecast_and_spike_details(self):
        self.seed("p1", [4, 4, 5, 4, 4, 9, 4, 5, 4, 4, 10, 5])
        response = self.client.get("/api/patients/p1/forecast/")
        self.assertEqual(response.data["status"], "ok")
        self.assertEqual(len(response.data["forecast"]), ml.HORIZON_DAYS)
        self.assertEqual({s["severity"] for s in response.data["spikes"]}, {9, 10})
        self.assertIn("description", response.data["spikes"][0])

    def test_only_uses_that_patients_data(self):
        self.seed("p1", [4, 4, 4, 4, 4, 4, 4, 4])
        self.seed("p2", [10, 10, 10, 10, 10, 10, 10, 10])
        response = self.client.get("/api/patients/p1/forecast/")
        self.assertEqual({f["predicted_severity"] for f in response.data["forecast"]}, {4.0})

    def test_rejects_invalid_patient_id(self):
        self.assertEqual(self.client.get("/api/patients/bad%20id/forecast/").status_code, 400)
