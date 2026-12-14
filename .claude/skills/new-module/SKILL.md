---
name: new-module
description: Add a new feature to Snack Stock as a module or provider without rewriting the structure. Use when adding functionality (e.g. new data source, export, statistics, new tab).
---

# Новый модуль / провайдер

Определи вид:
- **Логика** (расчёты, правила, формулы) → `src/modules/<имя>/<имя>.js`. Без DOM, только данные.
  Читает `state`, сохраняет через `core/storage.js`.
- **Внешняя система** (хранилище, API, платформа) → `src/providers/<вид>/<имя>.js`.
  Повтори интерфейс существующих провайдеров того же вида, подключи в `src/main.js`.
- **Экран** → `src/ui/views/<имя>.js` (вкладка) или `src/ui/sheets/<имя>.js` (шторка).
  Разметку вкладки — в `src/index.html`, стили — в `src/styles/app.css`.

Правила:
- В начале файла 1–3 строки: за что отвечает.
- Импорты только «вниз»: ui → modules → core. Модуль не импортирует ui.
- Константы — в `src/core/config.js`.
- Добавь файл в дерево в `docs/ARCHITECTURE.md`.
- Тяжёлые библиотеки — в `vendor/`, грузить лениво (см. `modules/scanner/barcode.js`).
