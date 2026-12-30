import json
from datetime import date

from django.http import JsonResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.views.decorators.http import require_POST

from .forms import ReservationForm
from .models import ChatLog, FoodOrder, MenuItem, Reservation

DISH_IMAGES = [
    ("سوپ", "soup"), ("سالاد شیرازی", "salad"), ("کشک بادمجان", "kashk"),
    ("میرزاقاسمی", "mirza"), ("هوموس", "hummus"), ("تارتار", "fish"),
    ("چلوکباب", "hero_kebab"), ("ماهی سفید", "fish"), ("زرشک‌پلو", "zereshk"),
    ("قورمه‌سبزی", "ghormeh"), ("فسنجان", "fesenjan"), ("باقالی‌پلو", "baghali"),
    ("پاستا", "pasta"), ("استیک", "steak"), ("شله‌زرد", "sholeh"),
    ("بستنی", "icecream"), ("فالوده", "faloodeh"), ("کیک شکلاتی", "dessert"),
    ("باقلوا", "baklava"), ("شربت", "mocktail"), ("دوغ", "doogh"),
    ("چای", "tea"), ("قهوه", "coffee"), ("لیموناد", "lemonade"),
]


def dish_image(name):
    for key, img in DISH_IMAGES:
        if key in name:
            return img
    return "hero_kebab"


TIME_SLOTS = ["18:00", "18:30", "19:00", "19:30", "20:00", "20:30", "21:00", "21:30", "22:00"]


def _menu_by_category():
    items = list(MenuItem.objects.filter(available=True))
    for i in items:
        i.image = dish_image(i.name)
    return [
        {"value": value, "label": label, "items": [i for i in items if i.category == value]}
        for value, label in MenuItem.Category.choices
    ]


def _daily_special():
    """Deterministic dish of the day (rotates daily, 15% offer)."""
    pool = list(MenuItem.objects.filter(available=True, tag__icontains="سرآشپز")) or \
        list(MenuItem.objects.filter(available=True))
    if not pool:
        return None, None
    dish = pool[date.today().timetuple().tm_yday % len(pool)]
    dish.image = dish_image(dish.name)
    return dish, round(dish.price * 0.85 / 1000) * 1000


def _specials():
    items = list(MenuItem.objects.filter(available=True, tag__icontains="سرآشپز")[:3])
    for i in items:
        i.image = dish_image(i.name)
    return items


def _home_context(form):
    daily, daily_offer = _daily_special()
    return {
        "menu": _menu_by_category(),
        "specials": _specials(),
        "daily": daily,
        "daily_offer": daily_offer,
        "time_slots": TIME_SLOTS,
        "form": form,
    }


def home(request):
    return render(request, "restaurant/home.html", _home_context(ReservationForm()))


def reserve(request):
    if request.method != "POST":
        return redirect("restaurant:home")
    form = ReservationForm(request.POST)
    if form.is_valid():
        reservation = Reservation.objects.create(**form.cleaned_data)
        return redirect("restaurant:confirmation", code=reservation.code)
    return render(request, "restaurant/home.html", _home_context(form))


def confirmation(request, code):
    reservation = get_object_or_404(Reservation, code=code)
    return render(request, "restaurant/confirmation.html", {"reservation": reservation})


@require_POST
def support_feedback(request):
    """Store a support-chat satisfaction rating (1-5) in the session.

    Demo-only: no model/migration; the widget also keeps the rating in
    localStorage, and the static version works without this endpoint.
    """
    try:
        data = json.loads(request.body.decode("utf-8") or "{}")
        rating = int(data.get("rating"))
    except (ValueError, TypeError, UnicodeDecodeError):
        return JsonResponse({"ok": False, "error": "invalid rating"}, status=400)
    if rating < 1 or rating > 5:
        return JsonResponse({"ok": False, "error": "invalid rating"}, status=400)
    entry = {"rating": rating, "intent": str(data.get("intent") or "")[:60]}
    feedback = request.session.get("support_feedback", [])
    feedback.append(entry)
    request.session["support_feedback"] = feedback[-20:]
    request.session.modified = True
    return JsonResponse({"ok": True, "rating": rating})


def _json_body(request):
    try:
        return json.loads(request.body.decode("utf-8") or "{}")
    except (ValueError, UnicodeDecodeError):
        return None


@require_POST
def support_reserve(request):
    """Create a reservation from the in-chat flow (same validation as form)."""
    data = _json_body(request)
    if data is None:
        return JsonResponse({"ok": False, "error": "درخواست نامعتبر است."}, status=400)
    form = ReservationForm({
        "name": str(data.get("name") or "")[:120],
        "phone": str(data.get("phone") or "")[:11],
        "date": str(data.get("date") or ""),
        "time": str(data.get("time") or ""),
        "guests": data.get("guests"),
        "occasion": str(data.get("occasion") or "")[:80],
    })
    if not form.is_valid():
        errors = "; ".join(
            str(e) for field_errors in form.errors.values() for e in field_errors)
        return JsonResponse({"ok": False, "error": errors}, status=400)
    reservation = Reservation.objects.create(**form.cleaned_data)
    from django.urls import reverse
    return JsonResponse({
        "ok": True, "code": reservation.code,
        "confirmation_url": reverse("restaurant:confirmation",
                                    args=[reservation.code]),
    })


@require_POST
def support_order(request):
    """Create a food order from chat; prices always come from the DB menu."""
    data = _json_body(request)
    if data is None or not isinstance(data.get("items"), list) or not data["items"]:
        return JsonResponse({"ok": False, "error": "سبد سفارش خالی است."}, status=400)
    items, subtotal = [], 0
    for entry in data["items"][:30]:
        if not isinstance(entry, dict):
            return JsonResponse({"ok": False, "error": "قلم سفارش نامعتبر است."}, status=400)
        name = str(entry.get("name") or "")
        try:
            qty = int(entry.get("qty"))
        except (TypeError, ValueError):
            return JsonResponse({"ok": False, "error": "تعداد نامعتبر است."}, status=400)
        if qty < 1 or qty > 20:
            return JsonResponse({"ok": False, "error": "تعداد هر غذا باید ۱ تا ۲۰ باشد."}, status=400)
        dish = MenuItem.objects.filter(name=name, available=True).first()
        if dish is None:
            return JsonResponse(
                {"ok": False, "error": f"«{name}» در منوی فعلی نیست."}, status=400)
        items.append({"name": dish.name, "qty": qty, "price": dish.price})
        subtotal += dish.price * qty
    service_fee = round(subtotal * 0.10)
    order = FoodOrder.objects.create(
        items=items, subtotal=subtotal, service_fee=service_fee,
        total=subtotal + service_fee)
    return JsonResponse({"ok": True, "code": order.code, "total": order.total,
                         "subtotal": subtotal, "service_fee": service_fee})


@require_POST
def support_log(request):
    """Log a support-chat question (answered flag spots bot gaps)."""
    data = _json_body(request)
    if data is None:
        return JsonResponse({"ok": False, "error": "درخواست نامعتبر است."}, status=400)
    question = str(data.get("question") or "").strip()[:500]
    if not question:
        return JsonResponse({"ok": False, "error": "پرسش خالی است."}, status=400)
    ChatLog.objects.create(
        question=question,
        intent=str(data.get("intent") or "")[:60],
        answered=bool(data.get("answered", True)),
    )
    return JsonResponse({"ok": True})
