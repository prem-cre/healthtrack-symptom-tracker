from django.test import SimpleTestCase
from rest_framework.test import APITestCase

from symptoms.insights import compute_trend, summarize
from symptoms.models import SymptomLog


class ComputeTrendTests(SimpleTestCase):
    def test_not_enough_data(self):
        self.assertEqual(compute_trend([5, 6, 7]), "insufficient_data")

    def test_improving_when_newer_half_is_lower(self):
        self.assertEqual(compute_trend([8, 8, 4, 3]), "improving")

    def test_worsening_when_newer_half_is_higher(self):
        self.assertEqual(compute_trend([2, 3, 7, 8]), "worsening")

    def test_stable_when_change_is_small(self):
        self.assertEqual(compute_trend([5, 5, 5, 5]), "stable")
        self.assertEqual(compute_trend([5, 6, 6, 5]), "stable")

    def test_threshold_is_inclusive(self):
        # newer half averages exactly 0.5 higher/lower -> counts as a shift
        self.assertEqual(compute_trend([5, 5, 5, 6]), "worsening")
        self.assertEqual(compute_trend([5, 6, 5, 5]), "improving")


class SummarizeTests(SimpleTestCase):
    def test_empty_history(self):
        result = summarize([])
        self.assertEqual(result["count"], 0)
        self.assertIsNone(result["average_severity"])
        self.assertEqual(result["top_symptoms"], [])

    def test_statistics(self):
        result = summarize([("Headache", 4), ("headache ", 8), ("Nausea", 6)])
        self.assertEqual(result["count"], 3)
        self.assertEqual(result["average_severity"], 6.0)
        self.assertEqual((result["min_severity"], result["max_severity"]), (4, 8))
        self.assertEqual(result["latest_severity"], 6)
        self.assertEqual(result["top_symptoms"][0], {"description": "headache", "count": 2})


class SummaryEndpointTests(APITestCase):
    def test_summary_for_patient(self):
        for severity in (3, 4, 8, 9):
            SymptomLog.objects.create(patient_id="p1", description="Pain", severity=severity)
        SymptomLog.objects.create(patient_id="other", description="Pain", severity=1)
        response = self.client.get("/api/patients/p1/summary/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 4)
        self.assertEqual(response.data["trend"], "worsening")

    def test_summary_for_unknown_patient_is_empty_not_error(self):
        response = self.client.get("/api/patients/ghost/summary/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 0)

    def test_summary_rejects_invalid_patient_id(self):
        self.assertEqual(self.client.get("/api/patients/bad%20id/summary/").status_code, 400)
