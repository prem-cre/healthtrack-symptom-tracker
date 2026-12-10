from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone

MIN_SEVERITY = 1
MAX_SEVERITY = 10


class SymptomLog(models.Model):
    """One symptom entry reported by a patient at a point in time."""

    patient_id = models.CharField(max_length=64, db_index=True)
    description = models.TextField(max_length=500)
    severity = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(MIN_SEVERITY), MaxValueValidator(MAX_SEVERITY)]
    )
    timestamp = models.DateTimeField(default=timezone.now, db_index=True)

    class Meta:
        ordering = ["timestamp", "id"]
        indexes = [models.Index(fields=["patient_id", "timestamp"])]
        constraints = [
            # Belt and braces: the DB rejects bad severity even if app-level
            # validation is bypassed (admin, shell, bulk_create...).
            models.CheckConstraint(
                condition=models.Q(severity__gte=MIN_SEVERITY, severity__lte=MAX_SEVERITY),
                name="symptomlog_severity_1_to_10",
            ),
        ]

    def __str__(self):
        return f"{self.patient_id}: {self.description[:30]} ({self.severity}/10)"
