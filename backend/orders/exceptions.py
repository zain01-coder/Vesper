from rest_framework import status
from rest_framework.exceptions import APIException


class IllegalTransitionError(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_detail = 'This status change is not possible.'
    default_code = 'illegal_transition'


class StaleTransitionError(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = 'This order has already moved. Refresh and try again.'
    default_code = 'stale_transition'


class NotAcceptingOrders(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = 'The restaurant is not taking orders right now.'
    default_code = 'not_accepting_orders'
