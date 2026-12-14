import { toast } from './toast.js';

export async function copy(txt, okMsg) {
  try { await navigator.clipboard.writeText(txt); toast(okMsg); }
  catch (e) { toast('Copy blocked: select the text and copy it by hand'); }
}
