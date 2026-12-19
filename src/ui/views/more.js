// Вкладка «More»: добавление товаров, резервная копия, аккаунт, место на телефоне, ошибки.
import { $ } from '../../core/utils.js';
import { state } from '../../core/state.js';
import { backupText, backupFilename, restoreBackup } from '../../modules/backup/backup.js';
import { saveFile } from '../../providers/platform/download.js';
import { copy } from '../clipboard.js';
import { render } from '../render.js';
import { renderAccount } from './account.js';
import { renderErrors } from './errors.js';
import { renderDevice } from './device.js';
import { renderTeam } from './team.js';
import { canEditOrSay } from '../edit-guard.js';

const WHERE = {
  claude: 'Your data is saved to your Claude account, so it is the same on every device where you open this page. Download a backup now and then anyway.',
  firebase: 'Your data is saved in your online account, so it is the same on every device where you sign in. Download a backup now and then anyway.',
  demo: 'This is a demo with example items. You can tap everything, but nothing is saved: reload the page and the example starts over.',
  local: 'Your data is saved on this device only. Download a backup regularly so nothing is lost.',
};

export function renderMore() {
  $('where').textContent = WHERE[state.mode] || WHERE.local;
  renderAccount();
  renderTeam();
  renderErrors();
  renderDevice();
}

function restore(txt) {
  if (!canEditOrSay()) return; // viewer: ничего не меняем (итерация 36)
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
