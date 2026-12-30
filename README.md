# 🍽️ Zarrin — Fine-Dining Restaurant Website

### رستوران زرّین · وب‌سایت رستوران لوکس فارسی (راست‌چین)

[![CI](https://github.com/amirmzvj/zarrin-restaurant/actions/workflows/ci.yml/badge.svg)](https://github.com/amirmzvj/zarrin-restaurant/actions/workflows/ci.yml)
![Django](https://img.shields.io/badge/Django-5.x-092E20?logo=django&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)
[![Live Demo](https://img.shields.io/badge/Live-Demo-brightgreen)](https://amirmzvj.github.io/zarrin-restaurant/)


> ## 🌐 [**Open the live website →**](https://amirmzvj.github.io/zarrin-restaurant/)
>
> 💻 Source code: https://github.com/amirmzvj/zarrin-restaurant

A dark, elegant Persian RTL fine-dining restaurant website (charcoal & gold), built twice in one repo: a self-contained **HTML / CSS / JavaScript** live version and a full **Django** backend with menu/reservation models, admin panel and tests. Built by **Amir Mahdi Zeynali**.

> **Honest note:** this is a portfolio demo project. The restaurant, menu and data are fictional and no real reservations are taken.

## Features

| Area | What it does |
|---|---|
| 📖 Menu | Tabbed menu with prices (starters, mains, desserts, drinks) + live Persian search, veg/spicy/chef filters, sorting and result count |
| 🌟 Daily special | Dish of the day (rotates daily, 15% offer) with live countdown to 23:00 |
| 👨‍🍳 Chef specials | Highlighted signature dishes section |
| 🖼️ Gallery | CSS-art gallery with lightbox (prev/next, keyboard) — no external images anywhere |
| ⭐ Testimonials | Auto-rotating guest testimonials slider |
| 📅 Reservations | Reservation form with time-slot chips, guest stepper, full validation and a confirmation code |
| 🛵 Delivery | Delivery / catering info cards |
| ℹ️ Info | Opening hours, location and FAQ sections |
| 💬 Support chat v4 | Honestly-labeled rule-based Persian assistant (no LLM/API/voice) in both versions: colloquial Tehrani + Tabrizi slang, Damerau typo tolerance, long multi-question messages answered part by part, remembered preferences (party size, vegetarian/spicy, budget), **full in-chat table reservation** (name/phone/Jalali date/time/guests → saved in Django with confirmation code; honest demo code on static) and **in-chat food ordering** (quantities, 10% service, total, confirm), stage-aware chips, light/dark theme synced with the site, question/unanswered logging (Django admin; localStorage report on static), human-handoff summary — accessible (ARIA, Esc to close), RTL, reduced-motion aware |
| ✨ Polish | Scroll-progress bar, back-to-top button, reveal-on-scroll animations and card/menu hover polish (no CDN additions) |
| 🛠️ Admin | Django admin for menu items and reservations |
| 📱 Design | Fully responsive Persian RTL layout, subtle hero animation (respects `prefers-reduced-motion`), SEO/OpenGraph meta, ARIA basics |

## Pages & routes

**Static live version:** one-page site with menu, specials, gallery, testimonials, reservation and FAQ sections —
[open it live](https://amirmzvj.github.io/zarrin-restaurant/).

**Django version:**

| Page | Route |
|---|---|
| Home (menu, specials, gallery, reservation form) | `/` |
| Submit reservation | `/reserve/` |
| Reservation confirmation | `/reservation/<code>/` |
| Admin | `/admin/` |

## Architecture

| Version | Where | Stack | Purpose |
|---|---|---|---|
| Static live site | `index.html` (repo root) | HTML5 · CSS3 · vanilla JavaScript | Public demo on GitHub Pages, zero dependencies |
| Django backend | `django/` | Django 5 · Python · SQLite · Django templates | Runnable full-stack version: `MenuItem` / `Reservation` models, validated reservation form with confirmation codes, migrations, seed command, admin, tests |

Both versions share the same visual design (local Vazirmatn font, dark & gold); the Django version reads the menu from the database and stores reservations.

## Tech stack

Django 5 · Python 3.12 · HTML5 · CSS3 · JavaScript · SQLite · GitHub Pages · GitHub Actions

## Quick start

### Static live version (HTML / CSS / JavaScript)

No build step and no dependencies — open `index.html` in a browser, or serve it:

```bash
python -m http.server 8000
# then open http://127.0.0.1:8000/
```

### Django version (full backend)

```bash
cd django
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo       # seeds 24 menu items (idempotent)
python manage.py runserver
```

Open http://127.0.0.1:8000/ — admin panel at `/admin/` after `python manage.py createsuperuser`.

### Tests

```bash
cd django
python manage.py test
```


**18 Django tests** cover the home page, reservation flow, validation, confirmation, the support-chat widget and its reserve/order/log endpoints — all passing, and run in CI on every push.

## Project structure

```
.
├── index.html                  # static live site (GitHub Pages, incl. inline support chat)
├── README.md
├── LICENSE                     # MIT
├── .gitignore
└── django/
    ├── manage.py
    ├── requirements.txt        # Django>=5,<6
    ├── config/                 # settings, urls, wsgi/asgi
    ├── templates/base.html
    └── restaurant/
        ├── models.py           # MenuItem, Reservation
        ├── views.py / urls.py / forms.py
        ├── admin.py
        ├── templates/restaurant/   # home, confirmation
        ├── static/restaurant/      # css + js (incl. support-chat.css / support-chat.js)
        ├── management/commands/seed_demo.py
        ├── migrations/
        └── tests.py            # 5 tests
```

## Author

**Amir Mahdi Zeynali** — AI & Computer Vision Developer · Tabriz, Iran

[GitHub](https://github.com/amirmzvj) · [LinkedIn](https://www.linkedin.com/in/amir-mahdi-zeynali) · [ML Portfolio](https://github.com/amirmzvj/amir-mahdi-zeynali-machine-learning-portfolio-)

## License

MIT — see [LICENSE](LICENSE).

## منابع عکس‌ها

عکس‌های واقعی غذا و سالن (دانلودشده و محلی، بدون هات‌لینک) از منابع زیر گرفته شده‌اند:

- `arch.jpg` — https://infra2.centraldnserver.com/%d9%be%d8%b1%d9%88%da%98%d9%87-%d9%87%d8%a7%db%8c-%d9%85%d8%a7/
- `baghali.jpg` — https://banoorestaurant.ae/menu/
- `baklava.jpg` — https://www.orderelifstablecatering.com/shop/beverages/W6RFZTUKOAUBKCNEEFQ6GDKL
- `candle.jpg` — https://www.dlightonline.com/blog/5-modern-trends-in-restaurant-table-candles-for-2026/
- `chef_plating.jpg` — https://demo.stoyp.no/form13-restaurant/event/
- `coffee.jpg` — https://brewslowly.com/how-to-make-turkish-coffee/
- `dessert.jpg` — https://chocolatplus.com/tag/dessert-society/
- `doogh.jpg` — https://www.doomasdairy.com/fa/post/How-to-prepare-buttermilk
- `faloodeh.jpg` — https://www.pinterest.jp/pin/faloodeh-persian-granita--493707177919033193/
- `fesenjan.jpg` — https://natureltad.com/2026/12/11/fesenjan-tarifi/
- `fish.jpg` — http://procidarestaurant.com/woodmart_slider/food-slider/
- `ghormeh.jpg` — https://www.chibepazi.ir/
- `grill_chef.jpg` — https://www.hirevocareer.com/i-61-experienced-kebap-chef.html
- `herbs.jpg` — https://www.pikkutalo.com/2014/04/puutarhan-kevat-2014-messuilla.html?m=0
- `hero_kebab.jpg` — https://foodvibely.com/best-persian-restaurants/
- `hummus.jpg` — https://supliice.com/game-night-snacks-and-appetizers/
- `icecream.jpg` — https://saffronir.com/2026/11/persian-saffron-ice-cream-bastani-sonnati/
- `interior.jpg` — https://1370265-dd7e10437d4342a9849dcff659b385f5-5-v1.app.atoms.dev/
- `kashk.jpg` — https://vegetive.com/en/recipes/kashk-e-bademjan/
- `lemonade.jpg` — https://www.chive.recipes/recipes/cucumber-mint-lemonade-370c2a
- `mirza.jpg` — https://foodtank.ir/%d8%b7%d8%b1%d8%b2-%d8%aa%d9%87%db%8c%d9%87-%d9%85%db%8c%d8%b1%d8%b2%d8%a7-%d9%82%d8%a7%d8%b3%d9%85%db%8c/
- `mocktail.jpg` — https://www.flavorandwellness.com/drinks/jupiter-drinks-awards-non-alcoholic-trends
- `pasta.jpg` — https://www.fsrmagazine.com/sponsored_content/pasta-trends-restaurant-menus/
- `pastry_chef.jpg` — https://www.rightpathway.com.au/web/image/15386685-62c68359/ChatGPT%20Image%20Aug%207%2C%202026%2C%2001_08_54%20PM.png
- `salad.jpg` — https://www.jcookingodyssey.com/shirazi-salad/
- `sholeh.jpg` — https://flavoursbynajla.app/en/item/sholeh-zard
- `soup.jpg` — https://www.gurmemag.com/kusadasinin-ruhu-vaketanin-sofrasinda-bulusuyor/
- `steak.jpg` — https://demo-pizzeria.krobr.com/
- `tahdig.jpg` — https://instalker.org/AsaSoltan
- `tea.jpg` — https://maisoneskan.fr
- `zereshk.jpg` — https://yaghootzarin.com/mag/puffy-vs-anari-barberry
