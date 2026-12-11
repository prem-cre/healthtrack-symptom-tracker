from django.urls import path

from . import views

urlpatterns = [
    path("symptoms/", views.SymptomCreateView.as_view(), name="symptom-create"),
    path(
        "patients/<str:patient_id>/symptoms/",
        views.PatientSymptomListView.as_view(),
        name="patient-symptom-list",
    ),
    path(
        "patients/<str:patient_id>/summary/",
        views.PatientSummaryView.as_view(),
        name="patient-summary",
    ),
    path(
        "patients/<str:patient_id>/forecast/",
        views.PatientForecastView.as_view(),
        name="patient-forecast",
    ),
    path(
        "patients/<str:patient_id>/ai-summary/",
        views.PatientAiSummaryView.as_view(),
        name="patient-ai-summary",
    ),
]
