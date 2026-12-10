from rest_framework import serializers

from .models import MAX_SEVERITY, MIN_SEVERITY, SymptomLog

PATIENT_ID_PATTERN = r"^[A-Za-z0-9_-]{1,64}$"


class StrictIntegerField(serializers.IntegerField):
    """Integer field that refuses booleans, floats and numeric strings.

    DRF's IntegerField happily coerces "5" or 5.0 to 5 and treats True as 1.
    For a medical log we would rather reject ambiguous input than guess.
    """

    def to_internal_value(self, data):
        if isinstance(data, bool) or not isinstance(data, int):
            self.fail("invalid")
        return super().to_internal_value(data)


class SymptomLogSerializer(serializers.ModelSerializer):
    patient_id = serializers.RegexField(
        PATIENT_ID_PATTERN,
        error_messages={
            "invalid": "Patient ID may only contain letters, numbers, '-' and '_' (max 64).",
        },
    )
    description = serializers.CharField(
        max_length=500,
        trim_whitespace=True,
        error_messages={
            "blank": "Symptom description cannot be empty.",
            "required": "Symptom description is required.",
            "null": "Symptom description is required.",
        },
    )
    severity = StrictIntegerField(
        min_value=MIN_SEVERITY,
        max_value=MAX_SEVERITY,
        error_messages={
            "invalid": "Severity must be a whole number.",
            "min_value": f"Severity must be at least {MIN_SEVERITY}.",
            "max_value": f"Severity must be at most {MAX_SEVERITY}.",
            "required": "Severity is required.",
            "null": "Severity is required.",
        },
    )

    class Meta:
        model = SymptomLog
        fields = ["id", "patient_id", "description", "severity", "timestamp"]
        # The server owns the timestamp so entries cannot be back- or forward-dated.
        read_only_fields = ["id", "timestamp"]
