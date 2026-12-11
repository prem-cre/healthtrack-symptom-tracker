import csv
from datetime import timedelta
from pathlib import Path

from django.core.management.base import BaseCommand
from django.utils import timezone

from symptoms.models import SymptomLog

DATASET = Path(__file__).resolve().parents[2] / "data" / "ml_demo_dataset.csv"


class Command(BaseCommand):
    help = (
        "Load the 28-day dummy dataset used to demo the ML forecast and spike detection. "
        "It shows a slow upward drift with three planted spikes."
    )

    def add_arguments(self, parser):
        parser.add_argument("--patient", default="ml-demo")

    def handle(self, *args, **options):
        patient = options["patient"]
        now = timezone.now().replace(hour=9, minute=0, second=0, microsecond=0)

        SymptomLog.objects.filter(patient_id=patient).delete()
        with DATASET.open(newline="") as handle:
            rows = list(csv.DictReader(handle))
        SymptomLog.objects.bulk_create(
            SymptomLog(
                patient_id=patient,
                description=row["description"],
                severity=int(row["severity"]),
                timestamp=now - timedelta(days=int(row["days_ago"])),
            )
            for row in rows
        )
        self.stdout.write(self.style.SUCCESS(f"Loaded {len(rows)} dummy logs for '{patient}'."))
