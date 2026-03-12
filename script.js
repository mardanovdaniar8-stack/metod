let currentPresentation = null;
let lastGenerationTime = 0;
const GENERATION_COOLDOWN = 3 * 60 * 1000; // 3 минуты
let mainAreaScrollPosition = 0;

function autoExpand(el) {
    el.style.height = 'auto';
    el.style.height = (el.scrollHeight) + 'px';
}

function togglePresets(menuId) {
    const menu = document.getElementById(menuId);
    if (menu) {
        menu.classList.toggle('hidden');
    }
}

document.addEventListener('click', function(event) {
    if (!event.target.closest('.input-wrapper')) {
        document.querySelectorAll('.presets-menu').forEach(menu => {
            menu.classList.add('hidden');
        });
    }
});

function setTheme(val) {
    document.getElementById('themeInput').value = val;
    autoExpand(document.getElementById('themeInput'));
    document.getElementById('themePresets').classList.add('hidden');
}

function setAudience(val, event) {
    if (event) event.stopPropagation();
    document.getElementById('audienceValue').innerText = val;
    document.getElementById('audiencePresets').classList.add('hidden');
}

function setDuration(val, event) {
    if (event) event.stopPropagation();
    document.getElementById('durationValue').innerText = val;
    document.getElementById('durationPresets').classList.add('hidden');
}

function lockScroll() {
    const mainArea = document.querySelector('.main-area');
    if (mainArea) {
        mainAreaScrollPosition = mainArea.scrollTop;
        mainArea.style.overflow = 'hidden';
    }
}

function unlockScroll() {
    const mainArea = document.querySelector('.main-area');
    if (mainArea) {
        mainArea.style.overflow = 'auto';
        mainArea.scrollTop = mainAreaScrollPosition;
    }
}

function scrollMainToTop() {
    const mainArea = document.querySelector('.main-area');
    if (mainArea) mainArea.scrollTop = 0;
}

function openInfoModal() {
    document.getElementById('infoModal').classList.remove('hidden');
    lockScroll();
}

function closeInfoModal() {
    document.getElementById('infoModal').classList.add('hidden');
    unlockScroll();
}

const loaderPhrases = [
    "Придумываем интересные задания...",
    "Подбираем материалы...",
    "Анализируем аудиторию...",
    "Структурируем урок...",
    "Добавляем интерактив...",
    "Проверяем тайминг...",
    "Генерируем идеи...",
    "Почти готово..."
];
let phraseInterval = null;

function startLoaderPhrases() {
    const loaderText = document.getElementById('loaderText');
    if (!loaderText) return;
    phraseInterval = setInterval(() => {
        const randomIndex = Math.floor(Math.random() * loaderPhrases.length);
        loaderText.innerText = loaderPhrases[randomIndex];
    }, 2000);
}

function stopLoaderPhrases() {
    if (phraseInterval) {
        clearInterval(phraseInterval);
        phraseInterval = null;
    }
    const loaderText = document.getElementById('loaderText');
    if (loaderText) loaderText.innerText = "Проектируем занятие...";
}

function showLoader(show) {
    const loader = document.getElementById('loader');
    if (show) {
        lockScroll();
        scrollMainToTop();
        loader.classList.remove('hidden');
        startLoaderPhrases();
    } else {
        stopLoaderPhrases();
        loader.classList.add('hidden');
        unlockScroll();
    }
}

function showError(message) {
    document.getElementById('errorMessage').innerText = message;
    document.getElementById('errorBox').classList.remove('hidden');
    showLoader(false);
}

function closeError() {
    document.getElementById('errorBox').classList.add('hidden');
}

async function handleStart() {
    const theme = document.getElementById('themeInput').value.trim();
    if (!theme) {
        showError('Введите тему занятия');
        return;
    }

    const now = Date.now();
    if (now - lastGenerationTime < GENERATION_COOLDOWN && lastGenerationTime !== 0) {
        const remaining = Math.ceil((GENERATION_COOLDOWN - (now - lastGenerationTime)) / 1000 / 60);
        showError(`Подождите ещё ${remaining} мин. перед следующей генерацией`);
        return;
    }

    showLoader(true);
    try {
        const res = await fetch('/process_theme', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ theme })
        });
        const data = await res.json();

        if (data.error) {
            showError(data.error);
        } else if (data.status === 'suggest') {
            showSuggestions(data.options);
        } else {
            await generateScenario();
            lastGenerationTime = Date.now();
        }
    } catch (err) {
        showError('Ошибка соединения с сервером');
    } finally {
        if (!document.getElementById('suggestBox').classList.contains('hidden')) {
            showLoader(false);
        }
    }
}

function showSuggestions(opts) {
    const container = document.getElementById('options');
    container.innerHTML = '';
    opts.forEach(o => {
        const btn = document.createElement('button');
        btn.className = 'pill';
        btn.innerText = o;
        btn.onclick = () => {
            document.getElementById('themeInput').value = o;
            document.getElementById('suggestBox').classList.add('hidden');
            showLoader(true);
            generateScenario();
            lastGenerationTime = Date.now();
        };
        container.appendChild(btn);
    });
    document.getElementById('suggestBox').classList.remove('hidden');
    showLoader(false);
}

async function applyCustom() {
    const val = document.getElementById('customTheme').value.trim();
    if (!val) return;
    document.getElementById('suggestBox').classList.add('hidden');
    showLoader(true);
    try {
        const res = await fetch('/rephrase', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ theme: val })
        });
        const data = await res.json();
        if (data.error) {
            showError(data.error);
        } else {
            document.getElementById('themeInput').value = data.theme;
            await generateScenario();
            lastGenerationTime = Date.now();
        }
    } catch (err) {
        showError('Ошибка при перефразировании');
    }
}

async function generateScenario() {
    const tools = Array.from(document.querySelectorAll('.tools-grid input:checked')).map(i => i.value).join(', ');
    const audience = document.getElementById('audienceValue').innerText;
    const duration = document.getElementById('durationValue').innerText;

    try {
        const res = await fetch('/generate_scenario', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                theme: document.getElementById('themeInput').value,
                audience: audience,
                duration: duration,
                tools: tools
            })
        });
        const data = await res.json();
        if (data.error) {
            showError(data.error);
            showLoader(false);
        } else if (data.scenario) {
            currentPresentation = data.presentation || null;
            // ДОБАВЛЕНО: добавляем поле no_image = false для каждого слайда
            if (currentPresentation) {
                currentPresentation.forEach(slide => {
                    slide.no_image = false;
                });
            }
            renderScenario(data.scenario);
        } else {
            showError('Пустой ответ от сервера');
            showLoader(false);
        }
    } catch (err) {
        showError('Ошибка при генерации сценария');
        showLoader(false);
    }
}

function renderScenario(text) {
    const emptyState = document.getElementById('emptyState');
    const resultCard = document.getElementById('resultCard');
    const scenarioBody = document.getElementById('scenarioBody');

    emptyState.classList.add('hidden');
    resultCard.classList.remove('hidden');

    const lines = text.split('\n');
    let html = '';
    let inList = false;

    const sectionKeywords = ['название', 'цель', 'вступление', 'основная часть', 'заключение'];

    for (let line of lines) {
        let trimmed = line.trim();
        if (!trimmed) {
            if (inList) {
                html += '</ul>';
                inList = false;
            }
            continue;
        }

        const keywordRegex = new RegExp(
            '^\\s*(\\*\\*)?\\s*(' + sectionKeywords.join('|') + ')\\s*(\\*\\*)?\\s*[:.]?\\s*(.*)$',
            'i'
        );
        const match = trimmed.match(keywordRegex);

        if (match) {
            if (inList) {
                html += '</ul>';
                inList = false;
            }

            const keyword = match[2].toUpperCase();
            const rest = match[4].trim();

            html += `<h3 class="section-title">${keyword}</h3>`;

            if (rest) {
                let formattedRest = rest
                    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                    .replace(/\*(.*?)\*/g, '<em>$1</em>');
                html += `<p>${formattedRest}</p>`;
            }
            continue;
        }

        const listMatch = trimmed.match(/^[\-\*•]\s+(.*)/);
        if (listMatch) {
            if (!inList) {
                html += '<ul>';
                inList = true;
            }
            let itemText = listMatch[1]
                .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                .replace(/\*(.*?)\*/g, '<em>$1</em>');
            html += `<li>${itemText}</li>`;
            continue;
        }

        if (inList) {
            html += '</ul>';
            inList = false;
        }
        let formatted = trimmed
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>');
        html += `<p>${formatted}</p>`;
    }

    if (inList) {
        html += '</ul>';
    }

    scenarioBody.innerHTML = html;

    if (currentPresentation && currentPresentation.length > 0) {
        renderSlidesList();
    }

    showLoader(false);
}

function markupToHtml(text) {
    if (!text) return '';
    let html = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');
    return html;
}

function htmlToMarkup(html) {
    if (!html) return '';
    let text = html.replace(/<strong>(.*?)<\/strong>/g, '**$1**');
    text = text.replace(/<em>(.*?)<\/em>/g, '*$1*');
    return text;
}

function renderSlidesList() {
    const scenarioBody = document.getElementById('scenarioBody');
    const appendix = document.createElement('div');
    appendix.className = 'appendix-block';

    const warningDiv = document.createElement('div');
    warningDiv.className = 'warning-block';
    warningDiv.id = 'warningBlock';
    warningDiv.innerHTML = `
        <img src="/static/warning.png" alt="warning" class="warning-icon">
        <div class="warning-text">
            <h3>Доработайте презентацию</h3>
            <p>Добавьте картинки</p>
        </div>
    `;
    appendix.appendChild(warningDiv);

    const listDiv = document.createElement('div');
    listDiv.className = 'slides-list';
    listDiv.id = 'slidesList';
    listDiv.innerHTML = currentPresentation.map((slide, index) => {
        let previewHtml = markupToHtml(slide.content || 'Нет описания');
        if (previewHtml.length > 200) previewHtml = previewHtml.substring(0,200) + '…';
        return `
            <div class="slide-item" data-index="${index}">
                <span class="slide-number">${index + 1}</span>
                <div class="slide-info">
                    <div class="slide-title">${slide.title || 'Без заголовка'}</div>
                    <div class="slide-preview">${previewHtml}</div>
                </div>
                <button class="slide-edit" onclick="editSlide(${index})">
                    <img src="/static/edit.png" alt="edit" class="edit-icon">
                </button>
            </div>
        `;
    }).join('');
    appendix.appendChild(listDiv);

    const buttonsDiv = document.createElement('div');
    buttonsDiv.style.display = 'flex';
    buttonsDiv.style.gap = '10px';
    buttonsDiv.style.justifyContent = 'flex-end';
    buttonsDiv.style.flexWrap = 'wrap';
    buttonsDiv.innerHTML = `
        <button class="preview-btn" onclick="previewPresentation()">Просмотреть презентацию</button>
        <button class="preview-btn" onclick="downloadPresentationHTML()">Скачать HTML</button>
    `;
    appendix.appendChild(buttonsDiv);

    scenarioBody.appendChild(appendix);
    updateWarningBlock();
}

function updateWarningBlock() {
    if (!currentPresentation) return;
    // ИЗМЕНЕНО: проверяем либо наличие URL, либо флаг no_image
    const allFilled = currentPresentation.every(slide =>
        (slide.image_url && slide.image_url.trim() !== '') || slide.no_image
    );
    const warning = document.getElementById('warningBlock');
    if (warning) {
        if (allFilled) {
            warning.classList.add('hidden');
        } else {
            warning.classList.remove('hidden');
        }
    }
}

function escapeHtml(text) {
    if (!text) return '';
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function editSlide(index) {
    const slide = currentPresentation[index];
    if (!slide) return;

    const searchLink = `https://ya.ru/images/search?from=tabbar&text=${encodeURIComponent(slide.search_query || '')}`;

    const modalHtml = `
        <div class="modal modal-editor">
            <h2>Редактирование слайда ${index + 1}</h2>

            <div class="form-group">
                <label>Заголовок</label>
                <input type="text" id="editTitle" value="${escapeHtml(slide.title || '')}" placeholder="Заголовок слайда">
            </div>

            <div class="form-group">
                <label>Описание</label>
                <div class="format-bar">
                    <button class="format-btn" data-format="bold"><strong>B</strong></button>
                    <button class="format-btn" data-format="italic"><em>I</em></button>
                </div>
                <div class="content-editable" id="editContent" contenteditable="true"></div>
            </div>

            <div class="search-query-display">
                <strong>Рекомендованный запрос:</strong> 
                <a href="${searchLink}" target="_blank">${slide.search_query || ''}</a>
            </div>

            <div class="form-group" id="imageUrlGroup">
                <label>Ссылка на картинку</label>
                <input type="text" id="editImageUrl" value="${escapeHtml(slide.image_url || '')}" placeholder="https://...">
            </div>

            <div class="form-group checkbox-group">
                <input type="checkbox" id="noImageCheckbox" ${slide.no_image ? 'checked' : ''}> <!-- ИЗМЕНЕНО -->
                <label for="noImageCheckbox" style="text-transform: none;">Без изображения</label>
                <div class="help-button-container">
                    <button type="button" class="help-button">Как добавить картинку?</button>
                    <div class="help-tooltip">
                        Как добавить изображение:<br>
                        1. Перейдите по рекомендованному запросу.<br>
                        2. Выберите понравившееся изображение в поиске.<br>
                        3. Нажмите на него правой кнопкой мыши и выберите "Копировать URL картинки".<br>
                        4. Вставьте скопированный URL в поле ниже.
                    </div>
                </div>
            </div>

            <div id="imagePreviewContainer" style="text-align: center;"></div>

            <div style="display: flex; gap: 10px; justify-content: center; margin-top: 20px;">
                <button class="btn-accent" onclick="saveSlide(${index})">Сохранить</button>
                <button class="btn-accent" style="background: #86868b;" onclick="closeModalEditor()">Отмена</button>
            </div>
        </div>
    `;

    const overlay = document.createElement('div');
    overlay.className = 'overlay';
    overlay.id = 'slideEditModal';
    overlay.innerHTML = modalHtml;
    document.body.appendChild(overlay);
    lockScroll();

    const contentDiv = document.getElementById('editContent');
    if (contentDiv) {
        contentDiv.innerHTML = markupToHtml(slide.content || '');
    }

    const imageUrlGroup = document.getElementById('imageUrlGroup');
    const imageUrlInput = document.getElementById('editImageUrl');
    const noImageCheckbox = document.getElementById('noImageCheckbox');
    const previewContainer = document.getElementById('imagePreviewContainer');

    function updateImageFieldVisibility() {
        if (noImageCheckbox.checked) {
            imageUrlGroup.style.display = 'none';
            previewContainer.innerHTML = '';
        } else {
            imageUrlGroup.style.display = 'block';
            updatePreview();
        }
    }

    function updatePreview() {
        const url = imageUrlInput.value.trim();
        if (url) {
            previewContainer.innerHTML = `<img src="${url}" class="image-preview" onerror="this.style.display='none'">`;
        } else {
            previewContainer.innerHTML = '';
        }
    }

    noImageCheckbox.addEventListener('change', function() {
        updateImageFieldVisibility();
        if (this.checked) {
            imageUrlInput.value = '';
        }
    });

    imageUrlInput.addEventListener('input', updatePreview);
    updateImageFieldVisibility();

    let activeEditable = contentDiv;

    const formatBar = overlay.querySelector('.format-bar');
    formatBar.addEventListener('click', (e) => {
        e.preventDefault();
        const btn = e.target.closest('.format-btn');
        if (!btn) return;
        const format = btn.dataset.format;
        const ed = activeEditable;
        if (!ed) return;

        const selection = window.getSelection();
        if (!selection.rangeCount) return;
        const range = selection.getRangeAt(0);
        if (!ed.contains(range.commonAncestorContainer)) return;

        if (format === 'bold') {
            document.execCommand('bold', false, null);
        } else if (format === 'italic') {
            document.execCommand('italic', false, null);
        }
        ed.focus();
    });

    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
            closeModalEditor();
        }
    });
}

function closeModalEditor() {
    const modal = document.getElementById('slideEditModal');
    if (modal) {
        modal.remove();
        unlockScroll();
    }
}

function saveSlide(index) {
    const title = document.getElementById('editTitle').value;
    const contentDiv = document.getElementById('editContent');
    const imageUrlInput = document.getElementById('editImageUrl');
    const noImageCheckbox = document.getElementById('noImageCheckbox');

    let imageUrl = '';
    if (!noImageCheckbox.checked) {
        imageUrl = imageUrlInput.value.trim();
    }

    const content = htmlToMarkup(contentDiv.innerHTML);

    currentPresentation[index].title = title;
    currentPresentation[index].content = content;
    currentPresentation[index].image_url = imageUrl;
    currentPresentation[index].no_image = noImageCheckbox.checked; // ДОБАВЛЕНО

    const slideItems = document.querySelectorAll('.slide-item');
    if (slideItems[index]) {
        const item = slideItems[index];
        item.querySelector('.slide-title').innerText = title || 'Без заголовка';
        let previewHtml = markupToHtml(content || 'Нет описания');
        if (previewHtml.length > 200) previewHtml = previewHtml.substring(0,200) + '…';
        item.querySelector('.slide-preview').innerHTML = previewHtml;
    }

    updateWarningBlock();
    closeModalEditor();
}

function previewPresentation() {
    localStorage.setItem('presentationSlides', JSON.stringify(currentPresentation));
    window.open('/presentation', '_blank');
}

function downloadPresentationHTML() {
    const slides = currentPresentation;
    let slidesHTML = '';
    slides.forEach(slide => {
        slidesHTML += `<section>`;
        if (slide.title) {
            slidesHTML += `<h2>${escapeHtml(slide.title)}</h2>`;
        }

        const hasImage = slide.image_url && slide.image_url.trim() !== '';
        const hasContent = slide.content && slide.content.trim() !== '';

        if (hasImage && hasContent) {
            let content = slide.content.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
            content = content.replace(/\*(.*?)\*/g, '<em>$1</em>');
            slidesHTML += `<div class="slide-row">`;
            slidesHTML += `<div class="slide-image"><img src="${escapeHtml(slide.image_url)}" alt="slide image"></div>`;
            slidesHTML += `<div class="slide-text">${content}</div>`;
            slidesHTML += `</div>`;
        } else if (hasImage) {
            slidesHTML += `<img src="${escapeHtml(slide.image_url)}" alt="slide image">`;
        } else if (hasContent) {
            let content = slide.content.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
            content = content.replace(/\*(.*?)\*/g, '<em>$1</em>');
            slidesHTML += `<p>${content}</p>`;
        }

        slidesHTML += `</section>`;
    });

    const fullHTML = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Презентация</title>
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/reveal.js@4.3.1/dist/reveal.css">
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/reveal.js@4.3.1/dist/theme/white.css">
    <style>
        .reveal .slides section {
            display: flex !important;
            flex-direction: column;
            align-items: center;
            justify-content: flex-start;
            padding: 20px !important;
            box-sizing: border-box;
        }
        .reveal section h2 {
            color: #007aff;
            margin-bottom: 20px;
            text-align: center;
            width: 100%;
        }
        .reveal section strong {
            color: #007aff;
        }
        .reveal section .slide-row {
            display: flex;
            flex-direction: row;
            align-items: center;
            gap: 20px;
            width: 100%;
            max-width: 100%;
        }
        .reveal section .slide-image {
            flex: 0 0 40%;
            max-width: 40%;
            display: flex;
            justify-content: center;
        }
        .reveal section .slide-image img {
            max-height: 300px;
            max-width: 100%;
            object-fit: contain;
            border-radius: 10px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.1);
        }
        .reveal section .slide-text {
            flex: 1;
            text-align: left;
            font-size: 0.9em;
            line-height: 1.5;
        }
        .reveal section .slide-text p {
            margin: 0 0 10px 0;
        }
        .reveal section img:not(.slide-image img) {
            max-height: 300px;
            max-width: 80%;
            object-fit: contain;
            border-radius: 10px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.1);
            margin: 0 auto 20px;
            display: block;
        }
        .reveal section p:not(.slide-text p) {
            margin: 10px 0;
            font-size: 0.9em;
            max-width: 80%;
            text-align: center;
        }
    </style>
</head>
<body>
    <div class="reveal">
        <div class="slides">
            ${slidesHTML}
        </div>
    </div>
    <script src="https://cdn.jsdelivr.net/npm/reveal.js@4.3.1/dist/reveal.js"></script>
    <script>Reveal.initialize({ hash: true, transition: 'slide', width: 1200, height: 700 });</script>
</body>
</html>`;

    const blob = new Blob([fullHTML], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'prezentaciya.html';
    a.click();
    URL.revokeObjectURL(url);
}