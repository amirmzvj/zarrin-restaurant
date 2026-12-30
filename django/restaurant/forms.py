import re
from datetime import date

from django import forms

PHONE_RE = re.compile(r"^09\d{9}$")


class ReservationForm(forms.Form):
    name = forms.CharField(label="نام و نام خانوادگی", max_length=120,
                           widget=forms.TextInput(attrs={"placeholder": "مثلاً سارا محمدی", "autocomplete": "name"}))
    phone = forms.CharField(label="موبایل", max_length=11,
                            widget=forms.TextInput(attrs={"placeholder": "09123456789", "dir": "ltr",
                                                          "style": "text-align:left", "autocomplete": "tel"}))
    date = forms.DateField(
        label="تاریخ",
        input_formats=["%Y-%m-%d"],
        widget=forms.DateInput(attrs={"type": "date"}),
    )
    time = forms.TimeField(
        label="ساعت",
        input_formats=["%H:%M"],
        widget=forms.HiddenInput(),
    )
    guests = forms.IntegerField(label="تعداد مهمان", min_value=1, max_value=20,
                                initial=2, widget=forms.HiddenInput())
    occasion = forms.CharField(label="مناسبت (اختیاری)", max_length=80, required=False,
                               widget=forms.TextInput(attrs={"placeholder": "مثلاً تولد، سالگرد، جلسهٔ کاری…"}))

    def clean_phone(self):
        phone = self.cleaned_data["phone"].strip()
        if not PHONE_RE.match(phone):
            raise forms.ValidationError("شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود.")
        return phone

    def clean_date(self):
        value = self.cleaned_data["date"]
        if value < date.today():
            raise forms.ValidationError("تاریخ رزرو نمی‌تواند در گذشته باشد.")
        return value
