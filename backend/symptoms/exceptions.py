from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.views import exception_handler


def api_exception_handler(exc, context):
    """Give every API error the same JSON shape.

    {"error": {"message": "<human readable>", "fields": {"<field>": ["<msg>"]}}}

    ``fields`` is only present for validation errors, so the front end can show
    messages next to the right input and a single banner for everything else.
    """
    response = exception_handler(exc, context)
    if response is None:
        return None  # unhandled -> Django's 500 handling

    if isinstance(exc, ValidationError) and isinstance(response.data, dict):
        response.data = {
            "error": {
                "message": "Please fix the highlighted fields.",
                "fields": response.data,
            }
        }
    else:
        detail = getattr(exc, "detail", "Request failed.")
        response.data = {"error": {"message": str(detail)}}

    if response.status_code == status.HTTP_405_METHOD_NOT_ALLOWED:
        response.data["error"]["message"] = "Method not allowed."
    return response
