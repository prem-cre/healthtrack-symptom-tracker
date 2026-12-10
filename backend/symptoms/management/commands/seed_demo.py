import random
from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from symptoms.models import SymptomLog

SYMPTOMS = ["Headache", "Nausea", "Fatigue", "Joint pain", "Cough"]


class Command(BaseCommand):
    help = "Create two weeks of sample symptom logs for a demo patient."

    def add_arguments(self, parser):
        parser.add_argument("--patient", default="demo-patient")
        parser.add_argument("--days", type=int, default=14)

    def handle(self, *args, **options):
        patient, days = options["patient"], options["days"]
        rng = random.Random(42)  # deterministic so demos look the same every time
        now = timezone.now()

        SymptomLog.objects.filter(patient_id=patient).delete()
        for day in range(days, 0, -1):
            # Severity drifts down over time so the chart shows a clear trend.
            base = 8 - (days - day) * 0.35
            severity = max(1, min(10, round(base + rng.uniform(-1.2, 1.2))))
            SymptomLog.objects.create(
                patient_id=patient,
                description=rng.choice(SYMPTOMS),
                severity=severity,
                timestamp=now - timedelta(days=day, hours=rng.randint(0, 6)),
            )
        self.stdout.write(self.style.SUCCESS(f"Seeded {days} logs for '{patient}'."))
