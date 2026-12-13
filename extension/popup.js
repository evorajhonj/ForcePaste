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
  $('add-snippet').textContent = '+ Add snippet';
  $('cancel-edit').hidden = true;
}

let saving = false;
async function storeSnippets(next, message) {
  if (saving) return;
  saving = true;
  $('add-snippet').disabled = true;
  try {
    const current = await sync.get({ snippets: [] });
    const changed = current.snippets.length !== snippets.length || snippets.some((item, i) =>
      item.name !== current.snippets[i].name || item.content !== current.snippets[i].content);
    if (changed) {
      renderSnippets(current.snippets);
      editing = null;
      $('cancel-edit').hidden = true;
      $('add-snippet').textContent = '+ Add snippet';
      notify('Snippets changed elsewhere. Review before saving.');
      return;
    }
    await sync.set({ snippets: next });
    renderSnippets(next);
    endEdit();
    notify(message);
  } catch {
    notify('Not saved. Check browser sync storage or shorten the snippet.');
  } finally {
    saving = false;
    $('add-snippet').disabled = false;
  }
}

async function init() {
  const [data, state] = await Promise.all([
    sync.get({ ...defaults, theme: 'light', snippets: [] }),
    local.get({ activeTab: 'settings' }),
  ]);
  setTheme(data.theme);
  selectTab(state.activeTab);
  displaySettings(normalize(data));
  renderSnippets(data.snippets);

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
    const next = snippets.slice();
    next[editing ?? next.length] = snippet;
    storeSnippets(next, editing == null ? 'Snippet saved' : 'Snippet updated');
  };
  $('cancel-edit').onclick = endEdit;
  $('snippet-list').onclick = async e => {
    const button = e.target.closest('button');
    if (!button || saving) return;
    const index = Number(button.dataset.index);
    const item = snippets[index];
    if (button.dataset.action === 'edit') {
      editing = index;
      $('snippet-name').value = item.name;
      $('new-snippet').value = item.content;
      $('add-snippet').textContent = 'Save changes';
      $('cancel-edit').hidden = false;
      $('snippet-name').focus();
      notify('Editing snippet: ' + item.name);
    } else if (await confirmChange('Delete snippet?', 'This removes the saved text from browser storage.', 'Delete')) {
      storeSnippets(snippets.filter((_, i) => index !== i), 'Snippet deleted');
    }
  };
  $('delete-all-snippets').onclick = async () => {
    if (await confirmChange('Clear all snippets?', 'This cannot be undone.', 'Clear all')) {
      storeSnippets([], 'All snippets cleared');
    }
  };

  $('help-btn').onclick = () => $('help-menu').showModal();
  $('close-help-menu').onclick = () => $('help-menu').close();
  $('reset-app').onclick = async () => {
    $('help-menu').close();
    if (!await confirmChange('Reset ForcePaste?', 'All snippets and preferences will be deleted.', 'Reset')) return;
    clearTimeout(saveTimer);
    pendingSettings = null;
    try {
      await Promise.all([sync.clear(), local.remove('activeTab')]);
      location.reload();
    } catch {
      notify('Reset failed. Reopen ForcePaste to check your settings.');
    }
  };
}

init().catch(() => notify('Could not load preferences. Reopen the popup.'));
