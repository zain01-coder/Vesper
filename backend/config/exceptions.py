"""
One error shape for the whole API:

    {"error": {"code": "validation_error", "message": "...", "fields": {"name": ["..."]}}}

`fields` is present only for validation errors.
"""

from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.views import exception_handler


def _first_message(detail):
    if isinstance(detail, dict):
        for value in detail.values():
            return _first_message(value)
    if isinstance(detail, (list, tuple)):
        return _first_message(detail[0]) if detail else ''
    return str(detail)


def api_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is None:
        return None

    if isinstance(exc, ValidationError):
        detail = exc.detail
        fields = detail if isinstance(detail, dict) else {'non_field_errors': detail}
        error = {
            'code': 'validation_error',
            'message': _first_message(detail) or 'Invalid input.',
            'fields': fields,
        }
    else:
        detail = getattr(exc, 'detail', None)
        code = getattr(detail, 'code', None) or {
            status.HTTP_404_NOT_FOUND: 'not_found',
            status.HTTP_403_FORBIDDEN: 'permission_denied',
        }.get(response.status_code, 'error')
        if isinstance(detail, dict):
            # e.g. SimpleJWT token errors carry {"detail": ..., "code": ...}
            code = str(detail.get('code', code))
            message = str(detail.get('detail', _first_message(detail)))
        else:
            message = _first_message(detail) if detail is not None else 'Request failed.'
        error = {'code': code, 'message': message}

    response.data = {'error': error}
    return response
