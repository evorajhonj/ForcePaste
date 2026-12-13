importScripts('library.js');

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message?.channel !== 'library') return;
  const trusted = sender.url?.startsWith(chrome.runtime.getURL(''));
  if (!trusted && message.op !== 'list') return;
  Library.request(message).then(reply, error => reply({ error: error.message }));
  return true;
});

// Route browser commands to the focused frame. Never broadcast clipboard text.
async function deliver(tabId, message, frameId) {
  if (tabId == null) return;
  try {
    await chrome.tabs.sendMessage(tabId, message, frameId == null ? {} : { frameId });
    await chrome.action.setBadgeText({ tabId, text: '' });
    await chrome.action.setTitle({ tabId, title: chrome.runtime.getManifest().action.default_title });
  } catch {
    // Restricted pages and tabs open before an extension update have no receiver.
    await chrome.action.setBadgeText({ tabId, text: '!' }).catch(() => {});
    await chrome.action.setTitle({ tabId, title: 'Refresh this page or check extension site access.' }).catch(() => {});
  }
}

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command !== 'start_typing') return;
  const active = tab ?? (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
  await deliver(active?.id, { action: 'type' });
});

let menuUpdate = Promise.resolve();
function refreshMenu() {
  menuUpdate = menuUpdate.then(async () => {
    const { snippets } = await Library.request();
    await chrome.contextMenus.removeAll();
    const add = (id, title, parentId) => chrome.contextMenus.create({
      id, title, parentId, contexts: ['editable'],
    });
    add('type', 'Start Typing');
    add('stop', 'Stop Typing');
    add('paste', 'Force Paste');
    if (!Array.isArray(snippets) || !snippets.length) return;
    for (const [action, label] of [['paste', 'Paste from Snippets'], ['type', 'Type Snippet']]) {
      const parent = action + '-list';
      add(parent, label);
      snippets.forEach(snippet => {
        if (typeof snippet?.name === 'string') add(action + ':' + snippet.id, snippet.name.slice(0, 48), parent);
      });
    }
  }).catch(() => console.warn('ForcePaste could not refresh the context menu.'));
}
chrome.runtime.onInstalled.addListener(refreshMenu);
chrome.runtime.onStartup.addListener(refreshMenu);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.fpLibrary) refreshMenu();
  if (area === 'sync' && Object.keys(changes).some(key => key === 'snippets' || key.startsWith('fp3:'))) {
    Library.request().catch(() => console.warn('Snippet sync will retry on next access.'));
  }
});
chrome.contextMenus.onClicked.addListener((info, tab) => {
  const [action, id] = String(info.menuItemId).split(':');
  deliver(tab?.id, { action, id }, info.frameId ?? 0);
});

// Regular fields use the browser text API. One port owns the attachment until
// completion, focus loss, cancellation or navigation. A failed attach must
// never detach another client's debugger.
const owners = new Map();
chrome.runtime.onConnect.addListener(port => {
  const tabId = port.sender?.tab?.id;
  if (port.name !== 'insert' || tabId == null || owners.has(tabId)) {
    port.disconnect();
    return;
  }
  owners.set(tabId, port);
  const target = { tabId };
  let closed = false;
  let attached = false;
  let busy = false;
  const ready = chrome.debugger.attach(target, '1.3').then(() => { attached = true; });

  async function close() {
    if (closed) return;
    closed = true;
    await ready.catch(() => {});
    if (attached) await chrome.debugger.detach(target).catch(() => {});
    owners.delete(tabId);
    port.disconnect();
  }
  port.onDisconnect.addListener(close);
  port.onMessage.addListener(async text => {
    if (closed || busy || !attached || typeof text !== 'string') return;
    busy = true;
    try {
      await chrome.debugger.sendCommand(target, 'Input.insertText', { text });
      if (!closed) port.postMessage('ok');
    } catch {
      close();
    } finally {
      busy = false;
    }
  });
  ready.then(() => { if (!closed) port.postMessage('ready'); }).catch(close);
});
