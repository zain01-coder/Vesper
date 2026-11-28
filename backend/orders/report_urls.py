from django.urls import path

from . import report_views

app_name = 'reports'
urlpatterns = [
    path('sales/', report_views.SalesReportView.as_view(), name='sales'),
    path('top-items/', report_views.TopItemsReportView.as_view(), name='top-items'),
    path('breakdowns/', report_views.BreakdownReportView.as_view(), name='breakdowns'),
    path('cancellations/', report_views.CancellationsReportView.as_view(), name='cancellations'),
    path('preparation/', report_views.PreparationReportView.as_view(), name='preparation'),
    path('orders.csv', report_views.OrdersCsvReportView.as_view(), name='orders-csv'),
]
