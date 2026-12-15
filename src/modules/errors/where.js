// Где в исходниках случилась ошибка: «src/ui/views/order.js:84».
// В браузере работает один сжатый скрипт, вклеенный в index.html, поэтому стек говорит «index.html:1450:20833».
// При сборке scripts/build.mjs делает таблицу errmap.json: строка+колонка сжатого кода -> файл+строка исходника.
// Здесь только числа и текст, без DOM и сети.

// Первая строка стека, которая указывает на нашу страницу -> { line, col } (как их пишет браузер, с 1)
export function firstFrame(stack, pageUrl) {
  const page = clean(pageUrl);
  for (const s of String(stack || '').split('\n')) {
    const m = s.match(/(\S+?):(\d+):(\d+)\)?\s*$/);
    if (!m) continue;
    const url = m[1].replace(/^.*?(?=https?:|file:)/, ''); // Chrome: «at fn (url», Safari: «fn@url»
    if (clean(url) === page) return { line: +m[2], col: +m[3] };
  }
  return null;
}
const clean = u => String(u || '').replace(/[?#].*$/, '').replace(/index\.html$/, '');

// Таблица errmap.json: { line, files, map: { строкаСкрипта: [колонка, файл, строка, колонка, файл, строка, …] } }
// line — с какой строки index.html начинается скрипт; файл -1 = чужая библиотека (например Firebase).
export function lookup(table, frame) {
  if (!table || !frame) return '';
  const row = table.map[frame.line - table.line];
  if (!row) return '';
  const col = frame.col - 1;
  let hit = -1;
  for (let i = 0; i < row.length && row[i] <= col; i += 3) hit = i; // последний кусок, который начался до колонки
  if (hit < 0 || row[hit + 1] < 0) return '';
  return table.files[row[hit + 1]] + ':' + row[hit + 2];
}
