import secrets
import string

from django.db import models


class MenuItem(models.Model):
    class Category(models.TextChoices):
        STARTER = "starter", "پیش‌غذا"
        MAIN = "main", "غذای اصلی"
        DESSERT = "dessert", "دسر"
        DRINK = "drink", "نوشیدنی"

    category = models.CharField("دسته‌بندی", max_length=12, choices=Category.choices)
    name = models.CharField("نام غذا", max_length=140)
    description = models.TextField("توضیحات", blank=True)
    price = models.BigIntegerField("قیمت (تومان)")
    tag = models.CharField("برچسب", max_length=40, blank=True, help_text="مثلاً: پیشنهاد سرآشپز، تند، گیاهی")
    icon = models.CharField("آیکون (ایموجی)", max_length=8, default="🍽️")
    available = models.BooleanField("در منو فعال است", default=True)

    class Meta:
        ordering = ["category", "name"]
        verbose_name = "قلم منو"
        verbose_name_plural = "قلم‌های منو"

    def __str__(self):
        return self.name


def make_reservation_code():
    alphabet = string.ascii_uppercase + string.digits
    return "ZR-" + "".join(secrets.choice(alphabet) for _ in range(6))


class Reservation(models.Model):
    class Status(models.TextChoices):
        CONFIRMED = "confirmed", "تأییدشده"
        PENDING = "pending", "در انتظار تأیید"
        CANCELLED = "cancelled", "لغوشده"

    name = models.CharField("نام مهمان", max_length=120)
    phone = models.CharField("موبایل", max_length=11)
    date = models.DateField("تاریخ")
    time = models.TimeField("ساعت")
    guests = models.PositiveSmallIntegerField("تعداد مهمان", default=2)
    occasion = models.CharField("مناسبت", max_length=80, blank=True)
    code = models.CharField("کد رزرو", max_length=12, unique=True, default=make_reservation_code)
    status = models.CharField("وضعیت", max_length=12, choices=Status.choices, default=Status.CONFIRMED)
    created_at = models.DateTimeField("تاریخ ثبت", auto_now_add=True)

    class Meta:
        ordering = ["date", "time"]
        verbose_name = "رزرو"
        verbose_name_plural = "رزروها"

    def __str__(self):
        return f"{self.code} — {self.name} ({self.date} {self.time})"


def make_order_code():
    alphabet = string.ascii_uppercase + string.digits
    return "ZR-ORD-" + "".join(secrets.choice(alphabet) for _ in range(6))


class FoodOrder(models.Model):
    """In-chat food order (demo): items snapshot with DB prices."""

    class Status(models.TextChoices):
        CONFIRMED = "confirmed", "ثبت‌شده"
        CANCELLED = "cancelled", "لغوشده"

    code = models.CharField("کد سفارش", max_length=16, unique=True, default=make_order_code)
    items = models.JSONField("اقلام سفارش", default=list)
    subtotal = models.BigIntegerField("جمع اقلام (تومان)", default=0)
    service_fee = models.BigIntegerField("هزینهٔ خدمات (تومان)", default=0)
    total = models.BigIntegerField("قابل پرداخت (تومان)", default=0)
    status = models.CharField("وضعیت", max_length=12, choices=Status.choices,
                              default=Status.CONFIRMED)
    created_at = models.DateTimeField("تاریخ ثبت", auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "سفارش غذا"
        verbose_name_plural = "سفارش‌های غذا"

    def __str__(self):
        return f"{self.code} — {self.total:,} تومان"


class ChatLog(models.Model):
    """Support-chat question log; unanswered rows flag bot gaps."""

    question = models.CharField("پرسش", max_length=500)
    intent = models.CharField("قصد تشخیص‌داده‌شده", max_length=60, blank=True)
    answered = models.BooleanField("پاسخ داده شد", default=True)
    created_at = models.DateTimeField("زمان", auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "گزارش چت پشتیبانی"
        verbose_name_plural = "گزارش چت پشتیبانی"

    def __str__(self):
        mark = "✓" if self.answered else "؟"
        return f"[{mark}] {self.question[:60]}"
