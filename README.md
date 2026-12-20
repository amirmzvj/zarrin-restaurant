# Zarrin — Fine-Dining Restaurant Website (رستوران زرّین)

A dark, elegant Persian RTL fine-dining restaurant website (charcoal & gold). Built with **Django + HTML / CSS / JavaScript** by **Amir Mahdi Zeynali**.

🌐 **Live demo:** https://amirmzvj.github.io/zarrin-restaurant/
💻 **Code:** https://github.com/amirmzvj/zarrin-restaurant

> Demo project: the brand, products/listings and data are fictional, created for portfolio purposes.

## Features

- Tabbed menu with 29 items and prices
- Chef specials, CSS-art gallery, chefs section
- Testimonials slider, hours/location and FAQ
- Reservation form with full validation and confirmation code
- Django backend: `MenuItem` / `Reservation` models, admin, migrations, seed command and tests
- Fully responsive Persian RTL layout, SEO/OpenGraph meta, ARIA basics
- No external images — all visuals are inline SVG / CSS art

## Two versions in this repo

| Version | Where | What |
|---|---|---|
| Static live demo | `index.html` (repo root) | Self-contained HTML/CSS/JavaScript, published with GitHub Pages |
| Django backend | `django/` | Runnable Django project with the same design and features, real models, admin and tests |

## Run the Django version

```bash
cd django
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo
python manage.py runserver
```

Then open http://127.0.0.1:8000/ (admin at `/admin/` after `python manage.py createsuperuser`).

Run tests:

```bash
python manage.py test
```

## Project structure

```
.
├── index.html            # static live demo (GitHub Pages)
├── README.md
├── LICENSE
└── django/
    ├── manage.py
    ├── requirements.txt
    ├── config/           # settings, urls, wsgi/asgi
    ├── templates/base.html
    └── restaurant/        # models, views, forms, urls, admin, templates, static, migrations, seed, tests
```

## Tech stack

Django · Python · HTML5 · CSS3 · JavaScript · SQLite (demo) · GitHub Pages

## Author

**Amir Mahdi Zeynali** — AI & Computer Vision Developer, Tabriz, Iran
[GitHub](https://github.com/amirmzvj) · [LinkedIn](https://www.linkedin.com/in/amir-mahdi-zeynali)

## License

MIT — see [LICENSE](LICENSE).
