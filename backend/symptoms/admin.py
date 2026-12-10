from django.contrib import admin

from .models import SymptomLog


@admin.register(SymptomLog)
class SymptomLogAdmin(admin.ModelAdmin):
    list_display = ("patient_id", "description", "severity", "timestamp")
    list_filter = ("severity",)
    search_fields = ("patient_id", "description")
    ordering = ("-timestamp",)
