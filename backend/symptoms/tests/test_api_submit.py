from unittest.mock import patch

from django.core.cache import cache
from rest_framework.test import APITestCase

from symptoms.models import SymptomLog


class SubmitSymptomTests(APITestCase):
    url = "/api/symptoms/"

    def setUp(self):
        cache.clear()  # throttle counters live in the cache

    def payload(self, **overrides):
        data = {"patient_id": "patient-1", "description": "Headache", "severity": 6}
        data.update(overrides)
        return data

    def post(self, **overrides):
        return self.client.post(self.url, self.payload(**overrides), format="json")

    def test_valid_entry_is_created(self):
        response = self.post()
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["description"], "Headache")
        self.assertIn("timestamp", response.data)
        self.assertEqual(SymptomLog.objects.count(), 1)

    def test_description_is_trimmed(self):
        response = self.post(description="  Sore throat  ")
        self.assertEqual(response.data["description"], "Sore throat")

    def test_empty_or_blank_description_is_rejected(self):
        for bad in ("", "   ", "\n\t"):
            with self.subTest(description=bad):
                response = self.post(description=bad)
                self.assertEqual(response.status_code, 400)
                self.assertIn("description", response.data["error"]["fields"])
        self.assertEqual(SymptomLog.objects.count(), 0)

    def test_missing_or_null_fields_are_rejected(self):
        for field in ("patient_id", "description", "severity"):
            with self.subTest(missing=field):
                data = self.payload()
                del data[field]
                response = self.client.post(self.url, data, format="json")
                self.assertEqual(response.status_code, 400)
                self.assertIn(field, response.data["error"]["fields"])
        response = self.post(severity=None)
        self.assertEqual(response.status_code, 400)

    def test_severity_outside_1_to_10_is_rejected(self):
        for bad in (0, 11, -3, 100):
            with self.subTest(severity=bad):
                response = self.post(severity=bad)
                self.assertEqual(response.status_code, 400)
                self.assertIn("severity", response.data["error"]["fields"])

    def test_severity_boundaries_are_accepted(self):
        self.assertEqual(self.post(severity=1).status_code, 201)
        self.assertEqual(self.post(severity=10).status_code, 201)

    def test_severity_must_be_a_whole_number(self):
        for bad in ("5", 5.5, True, "high", [5]):
            with self.subTest(severity=bad):
                self.assertEqual(self.post(severity=bad).status_code, 400)

    def test_overlong_description_is_rejected(self):
        self.assertEqual(self.post(description="x" * 501).status_code, 400)

    def test_invalid_patient_id_is_rejected(self):
        for bad in ("", "has space", "a/b", "<script>", "x" * 65):
            with self.subTest(patient_id=bad):
                self.assertEqual(self.post(patient_id=bad).status_code, 400)

    def test_client_cannot_set_timestamp(self):
        response = self.post(timestamp="2001-01-01T00:00:00Z")
        self.assertEqual(response.status_code, 201)
        self.assertFalse(response.data["timestamp"].startswith("2001"))

    def test_malformed_json_returns_json_error(self):
        response = self.client.post(self.url, data="{nope", content_type="application/json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("message", response.data["error"])

    def test_get_on_submit_endpoint_is_not_allowed(self):
        self.assertEqual(self.client.get(self.url).status_code, 405)

    def test_html_in_description_is_stored_verbatim_not_executed(self):
        # Stored as plain text; the UI is responsible for escaping on render.
        response = self.post(description="<b>pain</b>")
        self.assertEqual(response.data["description"], "<b>pain</b>")


class SubmitThrottleTests(APITestCase):
    def setUp(self):
        cache.clear()

    def test_rapid_submissions_are_rate_limited(self):
        from symptoms.views import SubmitThrottle

        body = {"patient_id": "p", "description": "x", "severity": 1}
        with patch.object(SubmitThrottle, "THROTTLE_RATES", {"submit": "3/min"}):
            codes = [
                self.client.post("/api/symptoms/", body, format="json").status_code
                for _ in range(5)
            ]
        self.assertEqual(codes, [201, 201, 201, 429, 429])
        self.assertEqual(SymptomLog.objects.count(), 3)

    def test_reads_are_not_throttled_by_the_submit_limit(self):
        for _ in range(5):
            self.assertEqual(self.client.get("/api/patients/p/symptoms/").status_code, 200)
