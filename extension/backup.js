'use strict';

const $ = id => document.getElementById(id);
const statusText = $('result');
async function library(op = 'list', items) {
  const response = await chrome.runtime.sendMessage({ channel: 'library', op, items });
  if (!response?.snippets) throw new Error('Storage unavailable. Check free space and try again.');
  $('summary').textContent = `Saved snippets (${response.snippets.length})`;
  $('export').disabled = !response.snippets.length;
  $('recovery').hidden = !response.hasBackup;
  $('destination').textContent = response.enabled ?
    'Browser sync is enabled. Imports may sync to your other devices.' :
    'Browser sync is off on this device.';
  return response;
}

function download(items, name) {
  const snippets = items.map(({ name, content }) => ({ name, content }));
  const json = JSON.stringify({ format: 'ForcePaste', version: 1, snippets }, null, 2);
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  link.download = `ForcePaste-${name}-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

$('export').onclick = async () => {
  try { download((await library()).snippets, 'snippets'); }
  catch (error) { statusText.textContent = error.message; }
};
$('recovery').onclick = async () => {
  try {
    const { fpRecovery } = await chrome.storage.local.get('fpRecovery');
    download(fpRecovery, 'pre-upgrade');
  } catch { statusText.textContent = 'Pre-upgrade copy unavailable.'; }
};

$('file').onchange = () => {
  $('import').disabled = !$('file').files.length;
  statusText.textContent = '';
};
$('import').onclick = async () => {
  const file = $('file').files[0];
  if (!file) return;
  $('import').disabled = true;
  try {
    if (file.size > 10 * 1024 * 1024) throw new Error('File exceeds 10 MB.');
    const data = JSON.parse(await file.text());
    const items = Array.isArray(data) ? data : data?.snippets;
    if ((data?.format != null && data.format !== 'ForcePaste') ||
        (data?.version != null && data.version !== 1) ||
        !Array.isArray(items) || !items.length ||
        !items.every(item => typeof item?.name === 'string' && typeof item.content === 'string')) {
      throw new Error('Not a supported snippet backup.');
    }
    const response = await library('import', items);
    statusText.textContent = response.notice + (response.pending ? ' Browser sync pending.' : '');
    $('file').value = '';
  } catch (error) {
    statusText.textContent = error instanceof SyntaxError ? 'Invalid JSON. Nothing imported.' : error.message;
  } finally {
    $('import').disabled = !$('file').files.length;
  }
};

chrome.storage.sync.get('theme').then(({ theme }) => { document.body.dataset.theme = theme || 'light'; });
library().catch(error => { statusText.textContent = error.message; });
