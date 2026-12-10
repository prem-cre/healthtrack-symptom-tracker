from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.test import TestCase

from symptoms.models import SymptomLog


class SymptomLogModelTests(TestCase):
    def test_timestamp_defaults_to_now(self):
        log = SymptomLog.objects.create(patient_id="p1", description="Cough", severity=3)
        self.assertIsNotNone(log.timestamp)

    def test_default_ordering_is_oldest_first(self):
        first = SymptomLog.objects.create(patient_id="p1", description="a", severity=1)
        second = SymptomLog.objects.create(patient_id="p1", description="b", severity=2)
        self.assertEqual(list(SymptomLog.objects.all()), [first, second])

    def test_full_clean_rejects_out_of_range_severity(self):
        for bad in (0, 11, -1):
            with self.subTest(severity=bad):
                log = SymptomLog(patient_id="p1", description="x", severity=bad)
                with self.assertRaises(ValidationError):
                    log.full_clean()

    def test_database_constraint_rejects_out_of_range_severity(self):
        # Bypasses model validation on purpose: the DB must still say no.
        for bad in (0, 11):
            with self.subTest(severity=bad):
                with self.assertRaises(IntegrityError), transaction.atomic():
                    SymptomLog.objects.create(patient_id="p1", description="x", severity=bad)

    def test_boundary_severities_are_allowed(self):
        for ok in (1, 10):
            SymptomLog(patient_id="p1", description="x", severity=ok).full_clean()
