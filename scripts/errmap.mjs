// Сборка таблицы для поиска места ошибки (dist/errmap.json).
// Берём source map от esbuild и оставляем только нужное: для каждой строки сжатого кода —
// колонки, где начинается кусок другого файла/строки. Чужие библиотеки (node_modules) = файл -1.
// Приложение скачивает эту таблицу только когда случилась ошибка (src/ui/error-popup.js).

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

// Base64 VLQ: так source map кодирует числа (каждое — разница с предыдущим)
function decodeVLQ(str) {
  const out = [];
  let val = 0, shift = 0;
  for (const ch of str) {
    const d = B64.indexOf(ch);
    val += (d & 31) << shift;
    if (d & 32) { shift += 5; continue; }
    out.push(val & 1 ? -(val >> 1) : val >> 1);
    val = 0; shift = 0;
  }
  return out;
}

// map — объект source map; firstLine — с какой строки index.html начинается код
export function makeErrMap(map, firstLine) {
  const files = [], idx = {};
  const fileOf = s => {
    const p = map.sources[s] || '';
    if (/node_modules/.test(p)) return -1;
    const name = p.replace(/^(\.\.\/)+/, '').replace(/^.*?(src\/)/, '$1');
    if (!(name in idx)) { idx[name] = files.length; files.push(name); }
    return idx[name];
  };
  const out = {};
  let src = 0, line = 0;
  map.mappings.split(';').forEach((row, gl) => {
    let col = 0;
    const segs = [];
    let last = '';
    for (const seg of row.split(',')) {
      if (!seg) continue;
      const v = decodeVLQ(seg);
      col += v[0];
      if (v.length < 4) continue;
      src += v[1]; line += v[2];
      const f = fileOf(src), l = f < 0 ? 0 : line + 1;
      const key = f + ':' + l;
      if (key === last) continue; // та же строка исходника — не повторяем
      last = key;
      segs.push(col, f, l);
    }
    if (segs.length) out[gl] = segs;
  });
  return { line: firstLine, files, map: out };
}
