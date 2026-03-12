# Метод.Конструктор

A Flask web application for generating methodological lesson plans and presentations using Yandex GPT API.

## Architecture

- **Backend**: Python/Flask (`app.py`)
- **Frontend**: Served by Flask via Jinja2 templates (`templates/`) and static files (`static/`)
- **AI**: Yandex GPT API via OpenAI-compatible client

## Project Structure

```
├── app.py                  # Flask server, all routes and API logic
├── templates/
│   ├── index.html          # Main page with form and scenario editor
│   └── presentation.html   # Presentation viewer (Reveal.js)
├── static/
│   ├── style.css           # Styles
│   ├── script.js           # Client-side logic
│   └── *.png               # Icons
└── replit.md               # This file
```

## Key Routes

- `GET /` - Main page
- `POST /process_theme` - Validate lesson topic
- `POST /rephrase` - Rephrase topic into formal title
- `POST /generate_scenario` - Generate lesson scenario + optional presentation slides
- `GET /presentation` - Presentation viewer page

## Running

- Dev: `python app.py` (port 5000, host 0.0.0.0)
- Prod: `gunicorn --bind=0.0.0.0:5000 app:app`

## Dependencies

- flask
- openai
- gunicorn (production)
