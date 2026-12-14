# Разработка

## Процесс
1. Задача → обсудить спорные моменты.
2. Ветка `iter-N-коротко` от свежего `main`.
3. Код + документация + запись в `docs/LEARNING.md`.
4. `npm run build` и проверка в браузере (`npm run serve`).
5. Pull Request с разделом «Что и почему». Сборка в GitHub Actions должна быть зелёной. Владелец мерджит → ветка удаляется → следующая итерация.

## Сборка
```bash
npm install
npm run build    # dist/index.html + dist/ort/ + dist/zx/
npm run serve    # http://localhost:8080 (PORT=xxxx для другого порта)
```

## Проверка перед PR
Ручной сценарий (пока нет автотестов): добавить товар, +/−, Undo, точное количество,
Order (текст и ссылка WhatsApp), History, Bulk add, Backup → Restore, скан фото со штрихкодом,
фото товара (фон удаляется, переключатель Clean/Original).
В консоли браузера не должно быть ошибок.

## Публикация
- **Артефакт Claude**: опубликовать `dist/index.html` + все файлы `dist/ort/*`, `dist/zx/*`
  с теми же путями (см. `.claude/skills/build-publish`). Объявленные возможности артефакта: `db`, `downloads`.
- **GitHub Pages** (основной адрес https://tonyhut.github.io/snack-stock/): ничего делать руками не нужно.
  `.github/workflows/pages.yml` на каждый PR собирает проект (проверка), а после merge в `main`
  собирает и публикует `dist/`. Ход публикации — вкладка **Actions** в репозитории.
  Однократная настройка (уже сделана владельцем): Settings → Pages → Source: **GitHub Actions**.

## Обновление библиотек в vendor/
Заменить файлы целиком, обновить версию в `docs/ARCHITECTURE.md`, проверить скан и фото.
