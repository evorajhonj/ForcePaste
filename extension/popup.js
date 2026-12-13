'use strict';

const $ = id => document.getElementById(id);
const sync = chrome.storage.sync;
const local = chrome.storage.local;
const sliders = {
  typingSpeed: $('typing-speed'),
  minTypingSpeed: $('min-delay'),
  maxTypingSpeed: $('max-delay'),
};
const { defaults, normalize } = ForcePasteSettings;
let noticeTimer;

function notify(message) {
  clearTimeout(noticeTimer);
  const notice = $('feedback');
  notice.textContent = message;
  notice.className = 'notification';
  notice.hidden = false;
  noticeTimer = setTimeout(() => {
    notice.hidden = true;
    notice.className = '';
  }, 2100);
}

function confirmChange(title, body, action) {
  const dialog = $('confirmation-modal');
  $('modal-title').textContent = title;
  $('modal-message').textContent = body;
  $('modal-confirm').textContent = action;
  dialog.returnValue = '';
  dialog.showModal();
  return new Promise(resolve => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'confirm'), { once: true });
  });
}

function setTheme(theme) {
  const dark = theme === 'dark';
  document.body.dataset.theme = dark ? 'dark' : 'light';
  $('themeSwitch').querySelector('use').setAttribute('href', dark ? '#sun' : '#moon');
  $('themeSwitch').setAttribute('aria-pressed', String(dark));
}

const tabs = [...document.querySelectorAll('[data-tab]')];
function selectTab(id) {
  if (!tabs.some(tab => tab.dataset.tab === id)) id = 'settings';
  for (const tab of tabs) {
    const selected = tab.dataset.tab === id;
    tab.setAttribute('aria-pressed', String(selected));
    $(tab.dataset.tab).hidden = !selected;
  }
}

const bars = [12, 22, 38, 25, 16, 34, 56, 44, 23, 35, 49, 31, 18, 26, 12];
for (const height of bars) $('wave').append(document.createElement('i'));

function displaySettings(settings) {
  for (const [key, input] of Object.entries(sliders)) {
    input.value = settings[key];
    const ratio = (input.valueAsNumber - Number(input.min)) / (input.max - input.min);
    input.style.setProperty('--pct', ratio * 100 + '%');
    input.setAttribute('aria-valuetext', input.value + (key === 'typingSpeed' ? ' WPM' : ' ms'));
  }
  $('speed-display').textContent = settings.typingSpeed;
  $('min-value').textContent = settings.minTypingSpeed + ' ms';
  $('max-value').textContent = settings.maxTypingSpeed + ' ms';
  [...$('wave').children].forEach((bar, i) => {
    bar.style.height = Math.round(bars[i] * (0.7 + settings.typingSpeed / 420)) + 'px';
  });
}

let saveTimer;
let pendingSettings;
let revision = 0;
async function saveSettings() {
  clearTimeout(saveTimer);
  if (!pendingSettings) return;
  const values = pendingSettings;
  const ticket = revision;
  pendingSettings = null;
  try {
    await sync.set(values);
    if (ticket === revision) $('save-state').textContent = 'Saved';
  } catch {
    if (ticket !== revision) return;
    $('save-state').textContent = 'Not saved';
    $('save-state').className = 'error';
    notify('Settings could not be saved. Try again.');
  }
}

function queueSettings(values) {
  revision++;
  pendingSettings = normalize(values);
  displaySettings(pendingSettings);
  $('save-state').className = '';
  $('save-state').textContent = 'Saving…';
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveSettings, 250);
}

function snippetButton(action, index) {
  const button = document.createElement('button');
  button.className = 'icon';
  button.dataset.action = action;
  button.dataset.index = index;
  button.title = action === 'edit' ? 'Edit snippet' : 'Delete snippet';
  button.setAttribute('aria-label', button.title);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  use.setAttribute('href', action === 'edit' ? '#edit' : '#trash');
  svg.append(use);
  button.append(svg);
  return button;
}

let snippets = [];
let editing = null;
const refreshEditor = setupEditor($('new-snippet'), $('line-numbers'));

function renderSnippets(items) {
  snippets = items;
  const list = $('snippet-list');
  list.replaceChildren();
  $('count').textContent = items.length;
  $('delete-all-snippets').hidden = items.length < 2;
  if (!items.length) {
    const empty = document.createElement('li');
    empty.className = 'empty';
    empty.textContent = 'Your saved snippets will appear here.';
    list.append(empty);
  }
  items.forEach((snippet, index) => {
    const row = document.createElement('li');
    row.className = 'snippet list-item';
    const text = document.createElement('div');
    const title = document.createElement('b');
    title.className = 'list-item-title';
    title.textContent = snippet.name;
    const preview = document.createElement('small');
    preview.className = 'list-item-subtitle';
    preview.textContent = snippet.content;
    text.append(title, preview);
    row.append(text, snippetButton('edit', index), snippetButton('delete', index));
    list.append(row);
  });
}

function endEdit() {
  editing = null;
  $('snippet-form').reset();
  refreshEditor();
  $('add-snippet').textContent = '+ Add snippet';
  $('cancel-edit').hidden = true;
}

let saving = false;
async function library(request) {
  const result = await chrome.runtime.sendMessage({ channel: 'library', ...request });
  if (!result || result.error) throw new Error(result?.error || 'Storage unavailable');
  return result;
}

function displayLibrary(result) {
  renderSnippets(result.snippets);
  $('browser-sync').checked = result.enabled;
  $('sync-state').textContent = result.pending ? 'Local copy saved · sync pending' :
    result.enabled ? 'Uses your browser’s sync settings' : 'New changes stay on this device';
}

async function storeSnippets(request, message) {
  if (saving) return;
  saving = true;
  $('add-snippet').disabled = true;
  $('browser-sync').disabled = true;
  try {
    const result = await library(request);
    displayLibrary(result);
    if (request.op === 'save' || (request.op === 'delete' && request.ids.includes(editing))) endEdit();
    notify(result.notice || (result.pending ? 'Saved locally. Browser sync pending.' : message));
  } catch {
    if (request.op === 'toggle') $('browser-sync').checked = !request.enabled;
    notify('Not saved. Check storage space and retry.');
  } finally {
    saving = false;
    $('add-snippet').disabled = false;
    $('browser-sync').disabled = false;
  }
}

async function init() {
  const [data, state, initial] = await Promise.all([
    sync.get({ ...defaults, theme: 'light' }),
    local.get({ activeTab: 'settings' }),
    library({ op: 'list' }),
  ]);
  setTheme(data.theme);
  selectTab(state.activeTab);
  displaySettings(normalize(data));
  displayLibrary(initial);
  $('browser-sync').onchange = e => {
    const enabled = e.target.checked;
    storeSnippets({ op: 'toggle', enabled }, enabled ? 'Browser sync enabled' : 'Browser sync paused');
  };
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.fpLibrary && !saving) {
      library({ op: 'list' }).then(displayLibrary).catch(() => notify('Reopen to refresh snippets.'));
    }
  });

  for (const tab of tabs) tab.onclick = () => {
    selectTab(tab.dataset.tab);
    local.set({ activeTab: tab.dataset.tab }).catch(() => notify('Tab preference not saved.'));
  };
  $('themeSwitch').onclick = () => {
    const theme = document.body.dataset.theme === 'dark' ? 'light' : 'dark';
    setTheme(theme);
    sync.set({ theme }).catch(() => notify('Theme not saved.'));
  };

  for (const slider of Object.values(sliders)) {
    slider.oninput = () => {
      const values = Object.fromEntries(Object.entries(sliders).map(([key, input]) => [key, input.valueAsNumber]));
      if (slider === sliders.maxTypingSpeed) {
        values.minTypingSpeed = Math.min(values.minTypingSpeed, values.maxTypingSpeed);
      }
      queueSettings(values);
    };
    slider.onchange = saveSettings;
  }
  window.addEventListener('pagehide', saveSettings);
  $('reset').onclick = () => {
    queueSettings(defaults);
    saveSettings();
  };

  $('snippet-form').onsubmit = e => {
    e.preventDefault();
    const snippet = { name: $('snippet-name').value.trim(), content: $('new-snippet').value };
    if (!snippet.name || !snippet.content.trim()) return notify('Enter a name and text.');
    storeSnippets({ op: 'save', item: snippet, id: editing }, editing == null ? 'Snippet saved' : 'Snippet updated');
  };
  $('cancel-edit').onclick = endEdit;
  $('snippet-list').onclick = async e => {
    const button = e.target.closest('button');
    if (!button || saving) return;
    const index = Number(button.dataset.index);
    const item = snippets[index];
    if (button.dataset.action === 'edit') {
      editing = item.id;
      $('snippet-name').value = item.name;
      $('new-snippet').value = item.content;
      $('new-snippet').scrollTop = 0;
      $('new-snippet').scrollLeft = 0;
      refreshEditor();
      $('add-snippet').textContent = 'Save changes';
      $('cancel-edit').hidden = false;
      $('snippet-name').focus();
      notify('Editing snippet: ' + item.name);
    } else if (await confirmChange('Delete snippet?', 'This removes the saved text from browser storage.', 'Delete')) {
      storeSnippets({ op: 'delete', ids: [item.id] }, 'Snippet deleted');
    }
  };
  $('delete-all-snippets').onclick = async () => {
    const ids = snippets.map(item => item.id);
    if (await confirmChange('Clear all snippets?', 'This removes all listed snippets. Export a backup first.', 'Clear all')) {
      storeSnippets({ op: 'delete', ids }, 'All snippets cleared');
    }
  };

  $('backups').onclick = () => chrome.tabs.create({ url: chrome.runtime.getURL('backup.html') });
  $('help-btn').onclick = () => $('help-menu').showModal();
  $('close-help-menu').onclick = () => $('help-menu').close();
  $('reset-app').onclick = async () => {
    $('help-menu').close();
    if (!await confirmChange('Reset preferences?', 'Your snippets and backups will not be changed.', 'Reset')) return;
    clearTimeout(saveTimer);
    pendingSettings = null;
    try {
      await Promise.all([sync.remove([...Object.keys(defaults), 'theme']), local.remove('activeTab')]);
      location.reload();
    } catch {
      notify('Reset failed. Reopen ForcePaste to check your settings.');
    }
  };
}

init().catch(() => notify('Could not load preferences. Reopen the popup.'));
