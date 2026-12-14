// Провайдер: сохранение файла на устройство.
// Внутри Claude — через claude.use('downloads'), в обычном браузере — через ссылку-скачивание.
export async function saveFile(filename, text) {
  if (window.claude && claude.use) {
    const dl = await claude.use('downloads');
    if (!dl) throw new Error('downloads unavailable');
    await dl.save({ filename, data: text });
    return;
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
