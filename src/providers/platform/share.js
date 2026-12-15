// Провайдер: «Поделиться» файлами через системное меню телефона (Web Share API).
// На iPhone/Android открывается меню, где можно выбрать WhatsApp, Telegram и т.д.
// Возвращает 'shared' | 'cancelled' | 'unsupported'.
export const canShareFiles = files =>
  !!(navigator.canShare && navigator.share && navigator.canShare({ files }));

export async function shareFiles(files, title) {
  if (!canShareFiles(files)) return 'unsupported';
  try {
    await navigator.share({ files, title });
    return 'shared';
  } catch (e) {
    if (e && e.name === 'AbortError') return 'cancelled';
    throw e;
  }
}

// Запасной вариант (компьютер, старый браузер): скачать каждый файл
export function downloadFiles(files) {
  files.forEach((f, i) => setTimeout(() => {
    const url = URL.createObjectURL(f);
    const a = Object.assign(document.createElement('a'), { href: url, download: f.name });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }, i * 250));
}
