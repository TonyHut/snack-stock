// Угадывает иконку и категорию по названию товара. Правило = [регулярка, эмодзи, категория].
const RULES = [
  [/cola|coke|pepsi|fanta|sprite|soda|7up|mirinda|schweppes/, '🥤', 'Drink'],
  [/water|aqua|вода/, '💧', 'Drink'],
  [/juice|сік|rich|sandora/, '🧃', 'Drink'],
  [/red ?bull|monster|burn|energy|non ?stop/, '⚡', 'Drink'],
  [/coffee|latte|cappuc|кава/, '☕', 'Drink'],
  [/tea|чай/, '🍵', 'Drink'],
  [/beer|пиво/, '🍺', 'Drink'],
  [/chips|lay|pringles|crisp|чипс/, '🥔', 'Snack'],
  [/snickers|mars|twix|kit ?kat|bounty|milka|choc|nuts|шокол|roshen/, '🍫', 'Snack'],
  [/cookie|biscuit|oreo|печ/, '🍪', 'Snack'],
  [/peanut|nut|горіх|арах/, '🥜', 'Snack'],
  [/gum|orbit|candy|skittles|m&m|haribo|цук/, '🍬', 'Snack'],
  [/popcorn|попкорн/, '🍿', 'Snack'],
  [/pretzel|cracker|крекер|сухар/, '🥨', 'Snack'],
  [/croissant|7 ?days|круас/, '🥐', 'Snack'],
  [/sandwich|бутер/, '🥪', 'Snack'],
];

export function guess(name) {
  const s = name.toLowerCase();
  for (const [r, icon, cat] of RULES) if (r.test(s)) return { icon, cat };
  return { icon: '📦', cat: 'Snack' };
}
