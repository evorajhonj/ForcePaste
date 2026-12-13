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
      .box { font:14px/1.4 "Segoe UI", system-ui, sans-serif; background:#171833; color:#f6f6ff;
        border:1px solid #47496a; border-radius:19px; box-shadow:0 14px 50px #09063755;
        width:min(324px,90vw); max-height:90vh; overflow:auto; pointer-events:auto; padding:10px;
        display:flex; flex-direction:column; box-sizing:border-box; color-scheme:dark }
      header, button { display:flex; align-items:center; justify-content:space-between; gap:12px }
      header { padding:4px 6px 10px; font-size:16px; color:white }
      header small { padding:3px 9px; border-radius:8px; background:#28325a; color:#76f5dc; font-size:11px }
      .prompt { padding:9px 11px; border-radius:10px; background:#101126; color:#cac7ec; font-size:13px;
        flex-shrink:0; white-space:pre; overflow:hidden; text-overflow:ellipsis }
      .choices { margin:7px 0; overflow:auto; scrollbar-width:thin; min-height:44px; overscroll-behavior:contain }
      button { text-align:left; cursor:pointer; width:100%; padding:10px; background:none;
        color:inherit; font:inherit; border:0; border-radius:10px; overflow-wrap:anywhere }
      button small { color:#abaed2; font-size:12px }
      button[aria-selected=true] { background:linear-gradient(105deg,#5144dd,#8438d6); color:#fff }
      button[aria-selected=true] small { color:#fff }
      footer { padding:7px 5px 1px; color:#c6c5e3; border-top:1px solid #343550; font-size:12px; white-space:pre-wrap }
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
    const header = document.createElement('header');
    const label = document.createElement('b');
    label.textContent = 'ForcePaste';
    const badge = document.createElement('small');
    badge.textContent = mode ? mode + ' · single line' : 'Alt + P';
    header.append(label, badge);
    const prompt = document.createElement('div');
    prompt.className = 'prompt';
    prompt.setAttribute('aria-live', 'polite');
    const list = document.createElement('div');
    list.className = 'choices';
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', 'ForcePaste actions');
    const footer = document.createElement('footer');
    box.append(header, prompt, list, footer);
    let query = '';
    let action = null;
    let items;
    let requestId = 0;

    function render(rows, screen) {
      view.host.dataset.view = screen;
      list.replaceChildren();
      const buttons = rows.map(([name, fn, hint], index) => {
        const button = document.createElement('button');
        const text = document.createElement('span');
        text.textContent = name;
        const key = document.createElement('small');
        key.textContent = hint;
        button.append(text, key);
        button.type = 'button';
        button.tabIndex = -1;
        button.setAttribute('role', 'option');
        button.onclick = e => { if (e.isTrusted) fn(e.shiftKey); };
        button.onmousemove = () => { if (view.index !== index) select(index); };
        list.append(button);
        return button;
      });
      function select(index) {
        view.index = (index + rows.length) % rows.length;
        buttons.forEach((button, i) => button.setAttribute('aria-selected', String(i === view.index)));
        buttons[view.index].scrollIntoView({ block: 'nearest' });
      }
      view.move = delta => select(view.index + delta);
      view.choose = shift => rows[view.index][1](shift);
      select(0);
    }

    function choose(kind, snippet) {
      closeMenu();
      if (focused() === target) run(kind, snippet);
    }

    function home() {
      requestId++;
      items = undefined;
      action = null;
      query = '';
      prompt.textContent = '⌕   Type to find a snippet…';
      footer.textContent = '↑↓ Navigate    ↵ Select    Esc Close';
      render([
        ['Start typing', () => choose('type'), 'Clipboard'],
        ['Stop typing', () => choose('stop'), 'Stop'],
        ['Force paste', () => choose('paste'), 'Clipboard'],
        ['Type snippet', () => browse('type'), '›'],
        ['Paste snippet', () => browse('paste'), '›'],
      ], 'actions');
    }

    function filter() {
      const verb = action === 'paste' ? 'Paste' : 'Type';
      const other = action === 'paste' ? 'type' : 'paste';
      prompt.textContent = query ? '⌕   ' + query : verb + ' snippet · type to filter';
      footer.textContent = `↵ ${verb}    Shift+↵ ${other}    Esc Back`;
      if (!items) return;
      const needle = query.toLowerCase();
      const rows = items.filter(item => item.name.toLowerCase().includes(needle))
        .map(item => [item.name, shift => choose(shift ? other : action, item.content), verb]);
      if (!rows.length) {
        prompt.textContent = items.length ? 'No matches · ' + query : 'Save a snippet in the popup first';
        footer.textContent = 'Backspace Edit    Esc Back';
      }
      render([...rows, ['← Back', home, 'Esc']], 'snippets');
    }

    async function browse(kind) {
      action = kind;
      const ticket = ++requestId;
      render([['Loading snippets…', () => {}, '']], 'loading');
      filter();
      try {
        const result = await library();
        if (menu !== view || ticket !== requestId) return;
        items = result;
        filter();
      } catch {
        if (menu !== view || ticket !== requestId) return;
        closeMenu();
        notify('Refresh the page to reconnect ForcePaste.');
      }
    }

    view.key = e => {
      if (e.key === 'Escape') return action ? home() : closeMenu();
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') return view.move(e.key === 'ArrowUp' ? -1 : 1);
      if (e.key === 'Enter') return e.repeat || view.choose(e.shiftKey);
      if (e.key === 'Backspace') {
        if (!query) return home();
        query = Array.from(query).slice(0, -1).join('');
        return filter();
      }
      if (e.key.length === 1) {
        if (query.length < 80) query += e.key;
        if (!action) return browse('paste');
        filter();
      }
    };
    // Pointer interaction should not move the cursor out of the original editor.
    box.addEventListener('mousedown', e => e.preventDefault());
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
    if (shortcut) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) menu ? closeMenu() : showMenu();
      return;
    }
    if (menu) {
      if (['Shift', 'Alt', 'Control', 'Meta'].includes(e.key)) return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab') return closeMenu();
      e.preventDefault();
      e.stopImmediatePropagation();
      menu.key(e);
    } else if (job && e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      stop();
    }
  }, true);
  window.addEventListener('pointerdown', e => {
    if (menu && e.target !== menu.host) closeMenu();
  }, true);
  window.addEventListener('blur', () => { closeMenu(); stop(); }, true);
  window.addEventListener('pagehide', () => { closeMenu(); stop(); });
})();
