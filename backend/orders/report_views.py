from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsManagerOrAdmin
from . import reports


class ReportView(APIView):
    permission_classes = [IsAuthenticated, IsManagerOrAdmin]

    def get_window(self, request):
        start, end, start_at, end_at = reports.report_window(request.query_params)
        return start, end, start_at, end_at


class SalesReportView(ReportView):
    def get(self, request):
        _, _, start_at, end_at = self.get_window(request)
        group = reports.grouping(request.query_params)
        return Response({'results': reports.sales_over_time(start_at, end_at, group)})


class TopItemsReportView(ReportView):
    def get(self, request):
        _, _, start_at, end_at = self.get_window(request)
        metric = request.query_params.get('metric', 'quantity')
        return Response({'metric': metric, 'results': reports.top_items(start_at, end_at, metric)})


class BreakdownReportView(ReportView):
    def get(self, request):
        _, _, start_at, end_at = self.get_window(request)
        return Response(reports.breakdowns(start_at, end_at))


class CancellationsReportView(ReportView):
    def get(self, request):
        _, _, start_at, end_at = self.get_window(request)
        group = reports.grouping(request.query_params)
        return Response(reports.cancellations(start_at, end_at, group))


class PreparationReportView(ReportView):
    def get(self, request):
        _, _, start_at, end_at = self.get_window(request)
        return Response(reports.preparation(start_at, end_at))


class OrdersCsvReportView(ReportView):
    def get(self, request):
        _, _, start_at, end_at = self.get_window(request)
        return reports.export_orders(start_at, end_at)
