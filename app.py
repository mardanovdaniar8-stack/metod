import openai
import json
import re
from flask import Flask, render_template, request, jsonify, send_from_directory

app = Flask(__name__)

client = openai.OpenAI(
    api_key='AQVNyYQhSb57TAI0Zf-H8hZOjkkIpx6DjLHIgcTh',
    base_url="https://rest-assistant.api.cloud.yandex.net/v1",
    project="b1g7p9cmphelq7oc043l"
)

def send_prompt(prompt):
    try:
        response = client.responses.create(
            prompt={"id": "fvtae1besu0u6pskna2a"},
            input=prompt,
        )
        return response.output_text
    except Exception as e:
        print("Ошибка AI:", e)
        return None

def is_forbidden_response(text):
    if not text:
        return False
    forbidden_phrases = [
        "я не могу обсуждать эту тему",
        "не могу обсуждать",
        "давайте поговорим о чём-нибудь ещё",
        "не могу ответить на этот вопрос"
    ]
    lower = text.lower()
    return any(phrase in lower for phrase in forbidden_phrases)

def extract_json(text):
    match = re.search(r'```(?:json)?\s*(\[[\s\S]*?\])\s*```', text)
    if match:
        return match.group(1)
    return text

@app.route('/static/<path:filename>')
def serve_static(filename):
    return send_from_directory('static', filename)

@app.route('/')
def index():
    return render_template('index.html', init_success=True, key_errors=[])

@app.route('/check_init_status', methods=['GET'])
def check_init_status():
    return jsonify({'success': True, 'errors': []})

@app.route('/process_theme', methods=['POST'])
def process_theme():
    data = request.json
    theme = data.get('theme', '').strip()
    if not theme:
        return jsonify({"error": "Введите тему занятия"})

    val_prompt = f"""Ты — строгий фильтр. Ответь только ДА или НЕТ.
Тема «{theme}» относится к культуре, истории, традициям, странам или народам?
Если тема про мемы, интернет, современное искусство, науку, технологии, спорт, развлечения — ответь НЕТ.
Только ДА или НЕТ."""
    is_valid = send_prompt(val_prompt)
    if is_forbidden_response(is_valid):
        return jsonify({"error": "Нельзя сгенерировать сценарий на такую тему"})
    if is_valid and "НЕТ" in is_valid.upper():
        return jsonify({"error": "Тема должна быть связана с культурой, историей, страной или народом"})

    concrete_prompt = f"Ответь только ДА или НЕТ. Тема '{theme}' достаточно конкретна для одного урока? (например, 'Костюмы Поволжья' — ДА, 'Народы России' — НЕТ)"
    is_concrete = send_prompt(concrete_prompt)
    if is_forbidden_response(is_concrete):
        return jsonify({"error": "Нельзя сгенерировать сценарий на такую тему"})
    if is_concrete and "НЕТ" in is_concrete.upper():
        suggest_prompt = f"Предложи 3 конкретных названия уроков для темы: {theme}. Пиши только названия через символ |"
        raw = send_prompt(suggest_prompt)
        if is_forbidden_response(raw):
            return jsonify({"error": "Нельзя сгенерировать сценарий на такую тему"})
        if raw:
            options = [s.strip() for s in raw.split('|') if s.strip()]
            return jsonify({"status": "suggest", "options": options[:3]})
        else:
            return jsonify({"error": "Не удалось сгенерировать варианты"})

    return jsonify({"status": "ready"})

@app.route('/rephrase', methods=['POST'])
def rephrase():
    data = request.json
    prompt = f"Перефразируй это в красивое методическое название: '{data.get('theme')}'. Только текст."
    new_theme = send_prompt(prompt)
    if is_forbidden_response(new_theme):
        return jsonify({"error": "Нельзя сгенерировать сценарий на такую тему"})
    if not new_theme:
        return jsonify({"error": "Ошибка при перефразировании"})
    return jsonify({"theme": new_theme.strip()})

@app.route('/generate_scenario', methods=['POST'])
def generate_scenario():
    data = request.json
    theme = data.get('theme')
    audience = data.get('audience')
    duration = data.get('duration')
    tools = data.get('tools', '')

    prompt = f"""
    Составь методический сценарий урока.
    Используй формат разделов: НАЗВАНИЕ, ЦЕЛЬ, ВСТУПЛЕНИЕ, ОСНОВНАЯ ЧАСТЬ, ЗАКЛЮЧЕНИЕ.
    Внутри текста используй ** для жирного шрифта.
    Для списков используй маркированный список с дефисом (-) в начале строки.

    Тема: {theme}
    Аудитория: {audience}
    Длительность: {duration}
    Инструменты: {tools}
    """
    scenario = send_prompt(prompt)
    if is_forbidden_response(scenario):
        return jsonify({"error": "Нельзя сгенерировать сценарий на такую тему"})
    if not scenario:
        return jsonify({"error": "Не удалось сгенерировать сценарий"})

    result = {"scenario": scenario, "presentation": None}

    if "Экран" in tools:
        slides_prompt = f"""
        Сгенерируй JSON массив для презентации по теме: {theme}.
        Каждый элемент — объект с полями:
        - "title": заголовок слайда (строка)
        - "image_keywords": ключевые слова на русском для поиска изображения (например, "чувашский национальный костюм")
        - "content": текст слайда (может содержать **жирный** текст и *курсив*)
        Пример: [{{"title": "Введение", "image_keywords": "традиционный костюм", "content": "Текст"}}]
        Верни ТОЛЬКО JSON, без пояснений.
        """
        slides_raw = send_prompt(slides_prompt)
        if slides_raw and not is_forbidden_response(slides_raw):
            try:
                json_str = extract_json(slides_raw)
                slides = json.loads(json_str)
                if isinstance(slides, list):
                    for slide in slides:
                        slide["image_url"] = ""
                        slide["search_query"] = slide.get("image_keywords", "")
                        slide["no_image"] = False
                    result["presentation"] = slides
            except Exception as e:
                print("Ошибка при обработке презентации:", e)

    return jsonify(result)

@app.route('/presentation')
def presentation():
    return render_template('presentation.html')

if __name__ == '__main__':
    app.run(debug=True)

    '''<h2>О проекте</h2>
                    <p>Разработано для хакатона</p>
                    <p><strong>Участники команды:</strong></p>
                    <ul class="modal-list">
                        <li></li>
                        <li></li>
                    </ul>'''