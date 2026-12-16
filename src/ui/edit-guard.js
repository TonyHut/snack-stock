// Итерация 36: одна проверка «можно ли менять» на входе в каждую шторку правки.
// Раньше viewer останавливали только на тапе (main.js) и скрытием кнопок (CSS). Но шторку правки
// можно открыть и другим путём (скан штрихкода, восстановление копии). Поэтому проверяем там, куда
// ведут все пути — в начале самой шторки. Настоящая защита по-прежнему в firestore.rules.
import { canEditNow } from '../modules/team/team.js';
import { toast } from './toast.js';

export function canEditOrSay() {
  if (canEditNow()) return true;
  toast('View only. Ask the owner to let you edit.');
  return false;
}
