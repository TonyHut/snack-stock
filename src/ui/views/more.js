// Вкладка «More»: добавление товаров и резервная копия.
import { $ } from '../../core/utils.js';
import { state } from '../../core/state.js';
import { backupText, backupFilename, restoreBackup } from '../../modules/backup/backup.js';
import { saveFile } from '../../providers/platform/download.js';
import { copy } from '../clipboard.js';
import { render } from '../render.js';

export function renderMore() {
  $('where').textContent = state.mode === 'cloud'
    ? 'Your data is saved to your Claude account, so it is the same on every device where you open this page. Download a backup now and then anyway.'
    : 'Your data is saved on this device only. Download a backup regularly so nothing is lost.';
}

function restore(txt) {
  try {
    const n = restoreBackup(txt);
    render();
    $('impMsg').textContent = `Restored ${n} items.`;
  } catch (e) { $('impMsg').textContent = 'That does not look like a Snack Stock backup.'; }
}

export function initMoreView() {
  $('expCp').onclick = () => copy(backupText(), 'Backup copied. Paste it into Notes or send it to yourself.');
  $('expBtn').onclick = async () => {
    try { await saveFile(backupFilename(), backupText()); }
    catch (e) { copy(backupText(), 'Download not available here, so the backup was copied instead'); }
  };
  $('impBtn').onclick = () => restore($('impTxt').value);
  $('impFile').onchange = async e => { const f = e.target.files[0]; if (f) restore(await f.text()); };
}
