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
| 📖 Menu | Tabbed menu with 29 items and prices (starters, mains, desserts, drinks) |
| 👨‍🍳 Chef specials | Highlighted signature dishes section |
| 🖼️ Gallery | CSS-art gallery — no external images anywhere |
| ⭐ Testimonials | Auto-rotating guest testimonials slider |
| 📅 Reservations | Reservation form with full validation and a confirmation code |
| ℹ️ Info | Opening hours, location and FAQ sections |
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

Both versions share the same visual design; the Django version stores reservations in a database.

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


**4 Django tests** cover the home page, reservation flow, validation and confirmation — all passing, and run in CI on every push.

## Project structure

```
.
├── index.html                  # static live site (GitHub Pages)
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
        ├── static/restaurant/      # css + js
        ├── management/commands/seed_demo.py
        ├── migrations/
        └── tests.py            # 4 tests
```

## Author

**Amir Mahdi Zeynali** — AI & Computer Vision Developer · Tabriz, Iran

[GitHub](https://github.com/amirmzvj) · [LinkedIn](https://www.linkedin.com/in/amir-mahdi-zeynali) · [ML Portfolio](https://github.com/amirmzvj/amir-mahdi-zeynali-machine-learning-portfolio-)

## License

MIT — see [LICENSE](LICENSE).
