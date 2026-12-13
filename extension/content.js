(() => {
  'use strict';
  let job;
  let menu;
  let toast;
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

  async function library() {
    const response = await chrome.runtime.sendMessage({ channel: 'library', op: 'list' });
    if (!response?.snippets) throw new Error('Unable to load snippets.');
    return response.snippets;
  }

  function focused() {
    let element = document.activeElement;
    while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
    return element;
  }

  // Keep styles and snippet labels out of the host page's normal DOM.
  function surface(id) {
    const host = document.createElement('div');
    host.id = id;
    host.style.cssText = 'all:initial!important;position:fixed!important;inset:0!important;' +
      'pointer-events:none!important;z-index:2147483647!important;display:grid!important;place-items:center!important';
    const root = host.attachShadow({ mode: 'closed' });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(`
      .box { font:14px/1.4 system-ui; background:#171833; color:#f6f6ff; padding:10px;
        border:1px solid #51537a; border-radius:18px; box-shadow:0 14px 50px #09063755;
        width:min(280px,85vw); max-height:80vh; overflow:auto; pointer-events:auto; }
      strong { display:block; padding:6px 10px 10px; color:#73eade; overflow-wrap:anywhere }
      button { display:block; text-align:left; cursor:pointer; width:100%; padding:10px; background:none;
        color:inherit; font:inherit; border:0; border-radius:10px; overflow-wrap:anywhere }
      button:hover, [aria-selected=true] { background:#5840ce }
      .status { align-self:end; margin-bottom:24px; text-align:center; pointer-events:none; width:auto; max-width:85vw }
    `);
    root.adoptedStyleSheets = [sheet];
    const box = document.createElement('div');
    box.className = 'box';
    root.append(box);
    document.documentElement.append(host);
    return { host, box };
  }

  function notify(message, duration = 3200) {
    toast?.remove();
    const { host, box } = surface('forcepaste-status');
    toast = host;
    box.classList.add('status');
    box.setAttribute('role', 'status');
    box.textContent = message;
    if (duration) setTimeout(() => host.remove(), duration);
  }

  function stop() {
    if (!job) return;
    job.cancelled = true;
    job.editor?.close();
    job = null;
    toast?.remove();
  }

  function closeMenu() {
    menu?.host.remove();
    menu = null;
  }

  function showMenu() {
    closeMenu();
    const target = focused();
    const view = surface('tf-quick-action-menu');
    menu = view;
    view.host.className = 'show';
    const mode = target && ForcePasteConsole.detect(target);
    const { box } = view;
    box.setAttribute('role', 'listbox');
    box.setAttribute('aria-label', 'ForcePaste actions');

    function render(title, rows, screen = 'actions') {
      if (menu !== view) return;
      view.host.dataset.view = screen;
      const heading = document.createElement('strong');
      heading.textContent = title;
      box.replaceChildren(heading);
      const buttons = rows.map(([label, fn], index) => {
        const button = document.createElement('button');
        button.textContent = label;
        button.type = 'button';
        button.tabIndex = -1;
        button.setAttribute('role', 'option');
        button.onmousedown = e => e.preventDefault();
        button.onclick = e => { if (e.isTrusted) fn(); };
        button.onmouseenter = () => select(index);
        box.append(button);
        return button;
      });
      function select(index) {
        view.index = (index + rows.length) % rows.length;
        buttons.forEach((b, i) => b.setAttribute('aria-selected', String(i === view.index)));
        buttons[view.index].scrollIntoView({ block: 'nearest' });
      }
      view.move = delta => select(view.index + delta);
      view.choose = () => rows[view.index][1]();
      select(0);
    }

    function choose(action, snippet) {
      closeMenu();
      if (focused() === target) run(action, snippet);
    }
    async function list(action) {
      try {
        const snippets = await library();
        const rows = snippets.filter(s => typeof s?.content === 'string' && s.content)
          .map(s => [s.name, () => choose(action, s.content)]);
        render(rows.length ? 'Choose a snippet' : 'No saved snippets', [...rows, ['← Back', home]], 'snippets');
      } catch {
        closeMenu();
        notify('Refresh the page to reconnect ForcePaste.');
      }
    }
    function home() {
      render(mode ? 'ForcePaste · ' + mode + ' · single line' : 'ForcePaste', [
        ['Start typing', () => choose('type')],
        ['Stop typing', () => choose('stop')],
        ['Force paste', () => choose('paste')],
        ['Type snippet ›', () => list('type')],
        ['Paste snippet ›', () => list('paste')],
      ]);
    }
    home();
  }

  // The worker acknowledges each insert, so a slow tab cannot build up a
  // queue that continues typing after Escape. The port owns the debugger.
  function openEditor() {
    const port = chrome.runtime.connect({ name: 'insert' });
    let pending;
    let disconnected = false;
    const failure = new Error('Text entry unavailable. Close DevTools on this tab and try again.');
    port.onDisconnect.addListener(() => {
      void chrome.runtime.lastError;
      disconnected = true;
      pending?.reject(failure);
    });
    port.onMessage.addListener(() => pending?.resolve());
    function wait(text) {
      return new Promise((resolve, reject) => {
        if (disconnected) return reject(failure);
        pending = { resolve, reject };
        if (text != null) port.postMessage(text);
      });
    }
    function close() {
      if (disconnected) return;
      disconnected = true;
      pending?.reject(failure);
      port.disconnect();
    }
    return { ready: wait(), write: wait, close };
  }

  async function run(action, snippet, id) {
    if (action === 'stop') return stop();
    if (job) return notify('Already typing. Press Esc to stop.');
    const target = focused();
    if (!target || !document.hasFocus()) return;
    const mode = ForcePasteConsole.detect(target);
    if (target.matches(':disabled, input[readonly], textarea[readonly]')) {
      return notify('This field is not editable.');
    }
    if (!mode && !target.isContentEditable && !target.matches('textarea,input,[role=textbox]')) {
      return notify('Click a text field or the console screen first.');
    }
    const task = { cancelled: false };
    job = task;
    const active = () => !task.cancelled && target.isConnected &&
      focused() === target && document.hasFocus() && !document.hidden;
    try {
      let text = snippet;
      if (id != null) {
        text = (await library()).find(item => item.id === id)?.content;
        if (!text) throw new Error('Snippet not found. Reopen the menu.');
      } else if (text == null) {
        try {
          text = await navigator.clipboard.readText();
        } catch {
          throw new Error('Cannot read clipboard. Use HTTPS, grant clipboard access or select a snippet.');
        }
      }
      if (!text) throw new Error('Clipboard is empty.');
      if (mode) ForcePasteConsole.validate(text);
      const settings = ForcePasteSettings.normalize(await chrome.storage.sync.get(ForcePasteSettings.defaults));
      const { typingSpeed, minTypingSpeed, maxTypingSpeed } = settings;
      if (!active()) return;
      const gradual = action === 'type';
      if (gradual || mode) {
        notify((mode ? mode + ' · ' : '') + 'Typing · Esc to stop', 0);
        await pause(280);
      }
      if (!active()) return;
      if (!mode) {
        task.editor = openEditor();
        await task.editor.ready;
      }
      const units = gradual && !mode
        ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text) : null;
      const sequence = mode ? text : units ?? [text];
      let remaining = text.length;
      for (const unit of sequence) {
        if (!active()) return;
        const char = typeof unit === 'string' ? unit : unit.segment;
        if (mode) ForcePasteConsole.send(target, mode, char);
        else await task.editor.write(char);
        remaining -= char.length;
        if (remaining > 0 && active()) {
          const jitter = minTypingSpeed + Math.random() * (maxTypingSpeed - minTypingSpeed);
          await pause(gradual ? 12000 / typingSpeed + jitter : 32);
        }
      }
      if (active()) toast?.remove();
    } catch (error) {
      if (active()) notify(error.message || 'ForcePaste interrupted. Refresh the page.');
    } finally {
      task.editor?.close();
      if (job === task) job = null;
    }
  }

  // The browser command is sent to every frame. Only the focused leaf frame
  // may act on it, even when the Proxmox page embeds the console.
  chrome.runtime.onMessage.addListener(message => {
    if (!document.hasFocus() || focused()?.matches('iframe,frame')) return;
    if (!['type', 'paste', 'stop'].includes(message.action)) return;
    closeMenu();
    run(message.action, null, message.id);
  });
  window.addEventListener('keydown', e => {
    if (!e.isTrusted || e.isComposing) return;
    const shortcut = e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.code === 'KeyP';
    if (shortcut || (e.key === 'Escape' && (menu || job))) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      if (shortcut && !menu) showMenu();
      else { closeMenu(); stop(); }
    } else if (menu && ['ArrowUp', 'ArrowDown', 'Enter', ' '].includes(e.key)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.key.startsWith('Arrow')) menu.move(e.key === 'ArrowUp' ? -1 : 1);
      else if (!e.repeat) menu.choose();
    } else if (menu && e.key !== 'Alt') closeMenu();
  }, true);
  window.addEventListener('pointerdown', e => {
    if (menu && e.target !== menu.host) closeMenu();
  }, true);
  window.addEventListener('blur', () => { closeMenu(); stop(); }, true);
  window.addEventListener('pagehide', () => { closeMenu(); stop(); });
})();
