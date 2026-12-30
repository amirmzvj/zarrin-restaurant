from datetime import date, timedelta

from django.test import TestCase
from django.urls import reverse

from .models import MenuItem, Reservation


class RestaurantTests(TestCase):
    def setUp(self):
        MenuItem.objects.create(category="main", name="چلوکباب آزمایشی", price=500_000,
                                tag="پیشنهاد سرآشپز", description="توضیح")
        MenuItem.objects.create(category="dessert", name="شله‌زرد آزمایشی", price=100_000)

    def test_home_ok_and_menu_grouped(self):
        response = self.client.get(reverse("restaurant:home"))
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "چلوکباب آزمایشی")
        self.assertContains(response, "شله‌زرد آزمایشی")
        groups = {g["value"]: g["items"] for g in response.context["menu"]}
        self.assertEqual(len(groups["main"]), 1)
        self.assertEqual(len(groups["dessert"]), 1)

    def test_valid_reservation_creates_code_and_redirects(self):
        future = (date.today() + timedelta(days=7)).isoformat()
        response = self.client.post(reverse("restaurant:reserve"), {
            "name": "مهمان آزمایشی", "phone": "09123456789", "date": future,
            "time": "19:30", "guests": 4, "occasion": "تولد",
        })
        self.assertEqual(Reservation.objects.count(), 1)
        reservation = Reservation.objects.get()
        self.assertTrue(reservation.code.startswith("ZR-"))
        self.assertRedirects(response, reverse("restaurant:confirmation", args=[reservation.code]))
        page = self.client.get(reverse("restaurant:confirmation", args=[reservation.code]))
        self.assertContains(page, reservation.code)

    def test_invalid_reservation_past_date_and_bad_phone(self):
        past = (date.today() - timedelta(days=1)).isoformat()
        response = self.client.post(reverse("restaurant:reserve"), {
            "name": "مهمان", "phone": "123", "date": past, "time": "19:30", "guests": 2,
        })
        self.assertEqual(response.status_code, 200)
        self.assertEqual(Reservation.objects.count(), 0)
        self.assertTrue(response.context["form"].errors)

    def test_invalid_reservation_too_many_guests(self):
        future = (date.today() + timedelta(days=3)).isoformat()
        response = self.client.post(reverse("restaurant:reserve"), {
            "name": "مهمان", "phone": "09123456789", "date": future,
            "time": "20:00", "guests": 50,
        })
        self.assertEqual(response.status_code, 200)
        self.assertEqual(Reservation.objects.count(), 0)

    def test_home_contains_support_chat_widget(self):
        response = self.client.get(reverse("restaurant:home"))
        self.assertContains(response, 'id="zarrinChatBtn"')
        self.assertContains(response, 'id="zarrinChatPanel"')
        self.assertContains(response, "restaurant/css/support-chat.css")
        self.assertContains(response, "restaurant/js/support-chat.js")
        self.assertContains(response, 'id="backToTop"')

    def test_home_has_search_daily_gallery_and_faq(self):
        response = self.client.get(reverse("restaurant:home"))
        for marker in ('id="menuSearch"', 'id="menuSort"', 'data-filter="veg"',
                       'id="dailyClock"', 'id="lightbox"', 'id="faqList"',
                       'id="timeChips"', 'id="guestPlus"', "غذای ویژهٔ امروز"):
            self.assertContains(response, marker)
        self.assertIsNotNone(response.context["daily"])
        self.assertLess(response.context["daily_offer"], response.context["daily"].price)

    def test_menu_cards_carry_search_data(self):
        response = self.client.get(reverse("restaurant:home"))
        self.assertContains(response, 'data-cat="main"')
        self.assertContains(response, 'data-search="چلوکباب آزمایشی')

class SupportFeedbackTests(TestCase):
    def test_feedback_endpoint_stores_rating_in_session(self):
        response = self.client.post(
            reverse("restaurant:support_feedback"),
            data='{"rating": 4, "intent": "reserve"}',
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"ok": True, "rating": 4})
        self.assertEqual(self.client.session["support_feedback"],
                         [{"rating": 4, "intent": "reserve"}])

    def test_feedback_endpoint_rejects_invalid_rating(self):
        for payload in ('{"rating": 0}', '{"rating": "x"}', "not-json"):
            response = self.client.post(
                reverse("restaurant:support_feedback"), data=payload,
                content_type="application/json")
            self.assertEqual(response.status_code, 400, payload)

    def test_widget_carries_feedback_url_and_v3_bot(self):
        from pathlib import Path
        response = self.client.get(reverse("restaurant:home"))
        self.assertContains(response, 'data-feedback-url="/support/feedback/"')
        js = (Path(__file__).parent / "static/restaurant/js/support-chat.js").read_text(
            encoding="utf-8")
        for marker in ("expandSynonyms", "fuzzyHas", "clarify", "handoffAnswer",
                       "showRating", "extractGuests", "دیده شد"):
            self.assertIn(marker, js)


class SupportChatV4Tests(TestCase):
    """In-chat reservation/ordering/logging endpoints + v4 widget parity."""

    def setUp(self):
        MenuItem.objects.create(category="main", name="چلوکباب سلطانی", price=685_000)
        MenuItem.objects.create(category="drink", name="دوغ محلی نعناعی", price=65_000)

    def post_json(self, name, payload):
        import json
        return self.client.post(reverse(name), data=json.dumps(payload),
                                content_type="application/json")

    def test_chat_reserve_creates_reservation_with_code(self):
        from .models import Reservation as Res
        future = (date.today() + timedelta(days=2)).isoformat()
        response = self.post_json("restaurant:support_reserve", {
            "name": "سارا محمدی", "phone": "09123456789", "date": future,
            "time": "20:00", "guests": 4, "occasion": "تولد"})
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertTrue(data["ok"])
        self.assertTrue(data["code"].startswith("ZR-"))
        self.assertIn(data["code"], data["confirmation_url"])
        reservation = Res.objects.get(code=data["code"])
        self.assertEqual((reservation.guests, reservation.occasion), (4, "تولد"))

    def test_chat_reserve_rejects_bad_phone_and_past_date(self):
        from .models import Reservation as Res
        past = (date.today() - timedelta(days=1)).isoformat()
        response = self.post_json("restaurant:support_reserve", {
            "name": "مهمان", "phone": "123", "date": past,
            "time": "20:00", "guests": 2})
        self.assertEqual(response.status_code, 400)
        self.assertFalse(response.json()["ok"])
        self.assertEqual(Res.objects.count(), 0)

    def test_chat_order_uses_db_prices_and_service_fee(self):
        from .models import FoodOrder
        response = self.post_json("restaurant:support_order", {"items": [
            {"name": "چلوکباب سلطانی", "qty": 2, "price": 1},
            {"name": "دوغ محلی نعناعی", "qty": 1, "price": 1}]})
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertTrue(data["code"].startswith("ZR-ORD-"))
        self.assertEqual(data["subtotal"], 2 * 685_000 + 65_000)
        self.assertEqual(data["service_fee"], round(data["subtotal"] * 0.10))
        self.assertEqual(data["total"], data["subtotal"] + data["service_fee"])
        self.assertEqual(FoodOrder.objects.get(code=data["code"]).total, data["total"])

    def test_chat_order_rejects_unknown_dish_and_empty_cart(self):
        from .models import FoodOrder
        for payload in ({"items": []},
                        {"items": [{"name": "غذای ناموجود", "qty": 1}]},
                        {"items": [{"name": "چلوکباب سلطانی", "qty": 99}]}):
            response = self.post_json("restaurant:support_order", payload)
            self.assertEqual(response.status_code, 400, payload)
        self.assertEqual(FoodOrder.objects.count(), 0)

    def test_chat_log_records_answered_and_unanswered(self):
        from .models import ChatLog
        r1 = self.post_json("restaurant:support_log", {
            "question": "ساعت کاری چنده؟", "intent": "hours", "answered": True})
        r2 = self.post_json("restaurant:support_log", {
            "question": "سوال نامربوط", "intent": "fallback", "answered": False})
        self.assertEqual((r1.status_code, r2.status_code), (200, 200))
        self.assertEqual(ChatLog.objects.filter(answered=True).count(), 1)
        self.assertEqual(ChatLog.objects.filter(answered=False).count(), 1)
        bad = self.post_json("restaurant:support_log", {"question": "  "})
        self.assertEqual(bad.status_code, 400)

    def test_widget_v4_endpoints_theme_and_honest_label(self):
        response = self.client.get(reverse("restaurant:home"))
        for marker in ('data-reserve-url="/support/reserve/"',
                       'data-order-url="/support/order/"',
                       'data-log-url="/support/log/"',
                       'id="zarrinChatTheme"',
                       "دستیار قانون‌محور (بدون هوش مصنوعی)"):
            self.assertContains(response, marker)

    def test_bot_v4_js_features_present(self):
        from pathlib import Path
        js = (Path(__file__).parent / "static/restaurant/js/support-chat.js").read_text(
            encoding="utf-8")
        for marker in ("startReserve", "confirmReserve", "orderAnswer",
                       "confirmOrder", "detectPrefs", "parseDateFa",
                       "jalaliToGregorian", "recordLog", "logReportAnswer",
                       "applyTheme", "ساغول", "دمت گرم", "قانون‌محور"):
            self.assertIn(marker, js)

    def test_static_index_matches_django_bot(self):
        from pathlib import Path
        root = Path(__file__).resolve().parents[2]
        html = (root / "index.html").read_text(encoding="utf-8")
        js = (Path(__file__).parent / "static/restaurant/js/support-chat.js").read_text(
            encoding="utf-8")
        css = (Path(__file__).parent / "static/restaurant/css/support-chat.css").read_text(
            encoding="utf-8")
        self.assertIn(js.strip(), html)
        self.assertIn(css.strip(), html)
        self.assertIn('id="zarrinChatTheme"', html)
        self.assertIn('html[data-theme="light"]', html)
