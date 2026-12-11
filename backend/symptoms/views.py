import re

from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView

from . import ai_summary, ml
from .insights import summarize
from .models import SymptomLog
from .serializers import PATIENT_ID_PATTERN, SymptomLogSerializer


class SubmitThrottle(AnonRateThrottle):
    """Caps writes per client IP so one client can't flood the table."""

    scope = "submit"


class AiSummaryThrottle(AnonRateThrottle):
    """Each call may hit a paid external API, so cap it tightly."""

    scope = "ai"


class SymptomCreateView(APIView):
    """POST /api/symptoms/ - submit a new symptom entry."""

    throttle_classes = [SubmitThrottle]

    def post(self, request):
        serializer = SymptomLogSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class PatientSymptomListView(APIView):
    """GET /api/patients/<patient_id>/symptoms/ - all logs for one patient.

    Sorted by timestamp, oldest first. Pass ``?order=desc`` for newest first.
    A patient with no logs (or an unknown patient) gets an empty list, not a 404,
    because "nothing logged yet" is a normal state rather than an error.
    """

    def get(self, request, patient_id):
        if not re.match(PATIENT_ID_PATTERN, patient_id):
            raise ValidationError({"patient_id": ["Invalid patient ID."]})

        order = request.query_params.get("order", "asc")
        if order not in ("asc", "desc"):
            raise ValidationError({"order": ["Order must be 'asc' or 'desc'."]})

        logs = SymptomLog.objects.filter(patient_id=patient_id)
        logs = logs.order_by("-timestamp", "-id") if order == "desc" else logs.order_by("timestamp", "id")
        return Response(SymptomLogSerializer(logs, many=True).data)


class PatientSummaryView(APIView):
    """GET /api/patients/<patient_id>/summary/ - quick stats for a provider."""

    def get(self, request, patient_id):
        if not re.match(PATIENT_ID_PATTERN, patient_id):
            raise ValidationError({"patient_id": ["Invalid patient ID."]})

        entries = SymptomLog.objects.filter(patient_id=patient_id).order_by("timestamp", "id")
        return Response(summarize(list(entries.values_list("description", "severity"))))


class PatientForecastView(APIView):
    """GET /api/patients/<patient_id>/forecast/ - ML severity forecast and unusual spikes.

    Always 200. When there is too little data the arrays are empty and
    ``status`` says so, so the UI can explain instead of showing a guess.
    """

    def get(self, request, patient_id):
        if not re.match(PATIENT_ID_PATTERN, patient_id):
            raise ValidationError({"patient_id": ["Invalid patient ID."]})

        logs = list(SymptomLog.objects.filter(patient_id=patient_id).order_by("timestamp", "id"))
        analysis = ml.analyze([(log.timestamp, log.severity) for log in logs])

        spikes = [
            {
                "id": logs[i].id,
                "timestamp": logs[i].timestamp,
                "severity": logs[i].severity,
                "description": logs[i].description,
            }
            for i in analysis.pop("spike_indices")
        ]
        status = "ok" if analysis["forecast"] else "insufficient_data"
        return Response({"status": status, **analysis, "spikes": spikes})


class PatientAiSummaryView(APIView):
    """POST /api/patients/<patient_id>/ai-summary/ - doctor-ready paragraph.

    POST (not GET) because it triggers an external, billable call.
    """

    throttle_classes = [AiSummaryThrottle]

    def post(self, request, patient_id):
        if not re.match(PATIENT_ID_PATTERN, patient_id):
            raise ValidationError({"patient_id": ["Invalid patient ID."]})

        logs = list(SymptomLog.objects.filter(patient_id=patient_id).order_by("timestamp", "id"))
        if not logs:
            raise ValidationError({"patient_id": ["Log at least one symptom to generate a summary."]})

        stats = summarize([(log.description, log.severity) for log in logs])
        analysis = ml.analyze([(log.timestamp, log.severity) for log in logs])
        spikes = [(logs[i].timestamp, logs[i].severity) for i in analysis["spike_indices"]]
        entries = [(log.timestamp, log.description, log.severity) for log in logs]

        return Response(ai_summary.generate_summary(entries, stats, spikes))
