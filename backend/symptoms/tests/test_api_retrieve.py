from datetime import timedelta

from django.utils import timezone
from rest_framework.test import APITestCase

from symptoms.models import SymptomLog


class RetrieveSymptomsTests(APITestCase):
    def setUp(self):
        self.now = timezone.now()

    def log(self, patient, days_ago, severity=5, description="Symptom"):
        return SymptomLog.objects.create(
            patient_id=patient,
            description=description,
            severity=severity,
            timestamp=self.now - timedelta(days=days_ago),
        )

    def url(self, patient, query=""):
        return f"/api/patients/{patient}/symptoms/{query}"

    def test_returns_only_that_patients_logs(self):
        self.log("alice", 1)
        self.log("bob", 1)
        response = self.client.get(self.url("alice"))
        self.assertEqual(response.status_code, 200)
        self.assertEqual({row["patient_id"] for row in response.data}, {"alice"})

    def test_sorted_by_timestamp_ascending_regardless_of_insert_order(self):
        newest = self.log("alice", 1, description="newest")
        oldest = self.log("alice", 9, description="oldest")
        middle = self.log("alice", 4, description="middle")
        response = self.client.get(self.url("alice"))
        self.assertEqual(
            [row["id"] for row in response.data], [oldest.id, middle.id, newest.id]
        )

    def test_order_desc_returns_newest_first(self):
        oldest = self.log("alice", 9)
        newest = self.log("alice", 1)
        response = self.client.get(self.url("alice", "?order=desc"))
        self.assertEqual([row["id"] for row in response.data], [newest.id, oldest.id])

    def test_invalid_order_is_rejected(self):
        response = self.client.get(self.url("alice", "?order=sideways"))
        self.assertEqual(response.status_code, 400)
        self.assertIn("order", response.data["error"]["fields"])

    def test_patient_with_no_logs_gets_empty_list(self):
        response = self.client.get(self.url("nobody"))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, [])

    def test_invalid_patient_id_is_rejected(self):
        response = self.client.get(self.url("bad%20id"))
        self.assertEqual(response.status_code, 400)

    def test_same_timestamp_ties_are_ordered_by_id(self):
        stamp = self.now
        a = SymptomLog.objects.create(patient_id="p", description="a", severity=1, timestamp=stamp)
        b = SymptomLog.objects.create(patient_id="p", description="b", severity=2, timestamp=stamp)
        response = self.client.get(self.url("p"))
        self.assertEqual([row["id"] for row in response.data], [a.id, b.id])

    def test_post_on_list_endpoint_is_not_allowed(self):
        self.assertEqual(self.client.post(self.url("alice"), {}, format="json").status_code, 405)
