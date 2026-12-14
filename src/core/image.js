// Общие функции для работы с картинками (нужны и сканеру, и фото).
export const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

export const loadImg = file => new Promise((res, rej) => {
  const img = new Image(), u = URL.createObjectURL(file);
  img.onload = () => { URL.revokeObjectURL(u); res(img); };
  img.onerror = rej;
  img.src = u;
});

// Подгружает внешний <script> один раз
export const loadScript = src => new Promise((res, rej) => {
  const sc = document.createElement('script');
  sc.src = src; sc.onload = res; sc.onerror = rej;
  document.head.appendChild(sc);
});
