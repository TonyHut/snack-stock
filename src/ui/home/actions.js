// Блок «быстрые кнопки»: Scan, Take to machine, Order.
// Scan — label for="scanFile": открывает тот же выбор фото, что и кнопка на складе (вся логика сканера там).
import { runTotal } from '../../modules/restock/restock.js';
import { SCAN, TRUCK, CART } from '../icons.js';

export const actions = {
  id: 'actions',
  render() {
    const n = runTotal(); // в «загрузке автомата» уже что-то лежит — показываем сколько
    return `<div class="hb-actions">
      <label class="scan" for="scanFile">${SCAN}Scan barcode</label>
      <div class="acts"><button class="btn ghost" data-act="run">${TRUCK}Take to machine${n ? ` <span class="rcount">${n}</span>` : ''}</button><button class="btn ghost" data-v="order">${CART}Order</button></div>
    </div>`;
  },
};
