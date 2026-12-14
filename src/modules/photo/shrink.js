// Уменьшает фото до квадрата 192×192 JPEG, чтобы данные оставались лёгкими.
export function shrink(file) {
  return new Promise((res, rej) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => {
      const S = 192, c = document.createElement('canvas');
      c.width = c.height = S;
      const s = Math.min(img.width, img.height);
      c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, S, S);
      URL.revokeObjectURL(u);
      res(c.toDataURL('image/jpeg', .72));
    };
    img.onerror = rej;
    img.src = u;
  });
}
