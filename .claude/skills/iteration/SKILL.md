---
name: iteration
description: Start, run and finish one development iteration of Snack Stock (branch, code, docs, LEARNING note, PR). Use for any new feature or change request.
---

# Итерация

1. Убедись, что предыдущий PR смерджен и открытых веток нет (`git fetch && git branch -r`).
   Если есть открытый PR — не начинай новую ветку, скажи владельцу.
2. Подсвети спорные моменты задачи и договорись до начала работы.
3. Ветка от свежего `main`: та, что выдала среда (`claude/…`), иначе `iter-<N>-<коротко>`. Номер итерации — в названии PR.
4. Сделай изменение по правилам `docs/ARCHITECTURE.md` (новая логика — в модуль, DOM — только в `ui/`).
5. Обнови документацию: `docs/ARCHITECTURE.md` (структура), `docs/PROJECT.md` (поведение/решения).
6. Допиши в `docs/LEARNING.md` раздел «Итерация N» (5–10 строк, один концепт, ссылка на файл)
   и в `docs/JAVA_NOTES.md` 3–6 строк: как новая идея выглядела бы на Java.
7. `npm run build`, проверь сценарий из `docs/DEVELOPMENT.md`.
8. Коммит, push, PR. Тело PR:
   - Что сделано (список)
   - Как проверить
   - **Что и почему** (тот же текст, что в LEARNING.md)
9. Жди merge владельцем. После merge ветка удаляется.
