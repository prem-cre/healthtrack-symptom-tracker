from django.urls import path

from . import views

urlpatterns = [
    path("symptoms/", views.SymptomCreateView.as_view(), name="symptom-create"),
]
