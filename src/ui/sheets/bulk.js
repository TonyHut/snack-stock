// Шторка «добавить много сразу»: список строками.
import { $ } from '../../core/utils.js';
import { addMany } from '../../modules/inventory/inventory.js';
import { openSheet, closeSheet } from '../sheet.js';
import { render } from '../render.js';
import { toast } from '../toast.js';
import { canEditOrSay } from '../edit-guard.js';

export function bulkSheet() {
  if (!canEditOrSay()) return; // viewer: ничего не меняем (итерация 36)
  openSheet(`<h3>Add many at once</h3><p class="note">One item per line. Optionally add the count after a comma, e.g. <b>Snickers, 24</b>. Type is guessed; add photos later.</p>
    <textarea class="in" id="bTxt" placeholder="Snickers, 24&#10;Coca-Cola 0.5, 12&#10;Lay's paprika&#10;Water 0.5"></textarea>
    <button class="btn wide" id="bOk" style="margin-top:14px">Add items</button>`);
  $('bOk').onclick = () => {
    const n = addMany($('bTxt').value);
    closeSheet();
    render();
    toast(`Added ${n} item${n === 1 ? '' : 's'}`);
  };
}
