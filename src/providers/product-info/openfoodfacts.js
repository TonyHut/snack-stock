// Провайдер: справочник товаров Open Food Facts (бесплатная открытая база, https://openfoodfacts.org).
// Штрихкод -> { name, cat, imageUrl } или null, если товара нет / нет интернета / долго отвечает.
// Интерфейс любого справочника товаров: lookup(barcode) -> Promise<info | null>.
const API = 'https://world.openfoodfacts.org/api/v2/product/';
const FIELDS = 'product_name,product_name_en,brands,quantity,categories_tags,image_front_url,image_url';
const TIMEOUT_MS = 7000;

export async function lookup(barcode) {
  if (!navigator.onLine) return null;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(`${API}${encodeURIComponent(barcode)}.json?fields=${FIELDS}`, { signal: ctl.signal });
    if (!r.ok) return null;
    const data = await r.json();
    return data && data.status === 1 && data.product ? toInfo(data.product) : null;
  } catch (e) { return null; }
  finally { clearTimeout(timer); }
}

// Превращаем ответ базы в наш формат
export function toInfo(p) {
  const base = (p.product_name || p.product_name_en || '').trim();
  const brands = (p.brands || '').split(',').map(b => b.trim()).filter(Boolean);
  const brand = brands[0] || '';
  if (!base && !brand) return null;
  let name = base || brand;
  // Бренд добавляем, только если ни один из брендов уже не входит в название («Snickers» без «Mars»)
  if (base && brand && !brands.some(b => base.toLowerCase().includes(b.toLowerCase()))) name = `${brand} ${base}`;
  const qty = (p.quantity || '').trim();
  if (qty && !name.toLowerCase().includes(qty.toLowerCase())) name += ` ${qty}`;
  const tags = (p.categories_tags || []).join(' ');
  const cat = /beverages|drinks|waters|sodas|juices|coffees|teas/.test(tags) ? 'Drink'
    : /snacks|sweets|confectioner|chocolates|biscuits|chips|crisps|candies|nuts/.test(tags) ? 'Snack' : null;
  return { name: name.replace(/\s+/g, ' ').slice(0, 80), cat, imageUrl: p.image_front_url || p.image_url || '' };
}

// Скачать фото товара как файл (для удаления фона). null, если не получилось.
export async function fetchImage(url) {
  if (!url) return null;
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    const blob = await r.blob();
    return blob.type.startsWith('image/') ? new File([blob], 'product.jpg', { type: blob.type }) : null;
  } catch (e) { return null; }
}
