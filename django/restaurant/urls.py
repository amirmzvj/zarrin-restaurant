from django.urls import path

from . import views

app_name = "restaurant"

urlpatterns = [
    path("", views.home, name="home"),
    path("reserve/", views.reserve, name="reserve"),
    path("reservation/<str:code>/", views.confirmation, name="confirmation"),
    path("support/feedback/", views.support_feedback, name="support_feedback"),
    path("support/reserve/", views.support_reserve, name="support_reserve"),
    path("support/order/", views.support_order, name="support_order"),
    path("support/log/", views.support_log, name="support_log"),
]
