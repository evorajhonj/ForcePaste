// Only the service worker writes this library. A revision has an immutable ID.
// Editing creates a new revision and retires the old one. Two offline edits
// therefore survive in separate keys, and an old copy can't undo a deletion.
const Library = (() => {
  const prefix = 'fp3:';
  const idPattern = /^[a-f0-9]{32}$/;
  const newId = () => crypto.randomUUID().replaceAll('-', '');
  const valid = s => typeof s?.name === 'string' && typeof s.content === 'string';
  const signature = s => JSON.stringify([s.name, s.content]);
  const entries = records => Object.entries(records)
    .filter(([, item]) => item)
    .map(([id, item]) => ({ id, ...item }))
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));

  // The same legacy array may arrive from sync after first launch. Hash each
  // value and its occurrence, not its position: duplicates are intentional.
  async function migrate(records, legacy) {
    const counts = new Map();
    for (const [order, item] of legacy.entries()) {
      if (!valid(item)) continue;
      const key = signature(item);
      const occurrence = counts.get(key) || 0;
      counts.set(key, occurrence + 1);
      const bytes = new TextEncoder().encode(key + ':' + occurrence);
      const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
      const id = Array.from(hash.slice(0, 16), b => b.toString(16).padStart(2, '0')).join('');
      if (!(id in records)) records[id] = { name: item.name, content: item.content, order };
    }
  }

  function merge(records, remote) {
    for (const [key, raw] of Object.entries(remote)) {
      if (!key.startsWith(prefix)) continue;
      const id = key.slice(prefix.length);
      if (!idPattern.test(id)) continue;
      if (raw === null) {
        records[id] = null;
        continue;
      }
      if (id in records) continue;
      let item = raw;
      if (Number.isInteger(raw?.parts) && raw.parts > 0 && raw.parts <= 512) {
        const chunks = Array.from({ length: raw.parts }, (_, i) => remote[key + ':' + i]);
        if (!chunks.every(chunk => typeof chunk === 'string')) continue;
        try { item = JSON.parse(chunks.join('')); } catch { continue; }
      }
      if (valid(item) && Number.isSafeInteger(item.order)) {
        records[id] = { name: item.name, content: item.content, order: item.order };
      }
    }
  }

  // Each synced entry is independent. Large code snippets use a header and
  // numbered pieces. Never display a partially delivered snippet.
  async function publish(sync, records, remote) {
    const updates = {};
    const obsolete = [];
    for (const [id, item] of Object.entries(records)) {
      const key = prefix + id;
      if (item === null) {
        if (remote[key] !== null) updates[key] = null;
      } else if (!(key in remote)) {
        const json = JSON.stringify(item);
        if (new TextEncoder().encode(json).length <= 8000) {
          updates[key] = item;
        } else {
          // 2,000 UTF-16 units fit even after string escaping / UTF-8 encoding.
          if (json.length > 102400) throw new Error('Too large for browser sync.');
          const chunks = json.match(/[\s\S]{1,1800}/gu);
          updates[key] = { parts: chunks.length };
          chunks.forEach((chunk, i) => { updates[key + ':' + i] = chunk; });
        }
      }
    }
    for (const key of Object.keys(remote)) {
      if (key.startsWith(prefix) && key.split(':').length === 3 && records[key.split(':')[1]] === null) {
        obsolete.push(key);
      }
    }
    // Commit the replacement and retirement together, never delete first.
    if (Object.keys(updates).length) await sync.set(updates);
    if (obsolete.length) await sync.remove(obsolete);
  }

  function change(records, request) {
    const { op, item, id } = request;
    if (op === 'import') {
      const { items } = request;
      if (!Array.isArray(items) || !items.length || !items.every(valid)) {
        throw new Error('Invalid snippet backup. No entries imported.');
      }
      // Match exact duplicates by occurrence. Re-importing the same file is
      // a no-op; a same-name edit with different content is a separate copy.
      const existing = new Map();
      for (const entry of entries(records)) {
        const key = signature(entry);
        existing.set(key, (existing.get(key) || 0) + 1);
      }
      const start = Date.now();
      let added = 0;
      for (const entry of items) {
        const key = signature(entry);
        if (existing.get(key)) {
          existing.set(key, existing.get(key) - 1);
        } else {
          records[newId()] = { name: entry.name, content: entry.content, order: start + added++ };
        }
      }
      return added ? `Imported ${added} snippet(s).` : 'All snippets already present.';
    }
    if (op === 'save') {
      if (!valid(item) || !item.name.trim() || !item.content.trim()) throw new Error('Enter a name and text.');
      if (id && !idPattern.test(id)) throw new Error('Invalid snippet.');
      const old = records[id];
      if (old && signature(old) === signature(item)) return;
      const next = { name: item.name, content: item.content, order: old?.order ?? Date.now() };
      records[newId()] = next;
      if (old) records[id] = null;
      if (id && !old) return 'Saved a separate copy. The original changed elsewhere.';
    }
    if (op === 'delete') {
      // Delete only IDs visible when the user confirmed, not a fresh list.
      for (const key of request.ids) if (idPattern.test(key) && records[key]) records[key] = null;
    }
  }

  async function execute(request) {
    const { local, sync } = chrome.storage;
    const state = await local.get(['fpLibrary', 'fpSync', 'fpRecovery']);
    const previous = JSON.stringify(state.fpLibrary);
    const records = state.fpLibrary ?? {};
    const enabled = request.op === 'toggle' ? request.enabled : state.fpSync !== false;
    let remote;
    let pending = false;
    if (enabled) {
      try { remote = await sync.get(null); } catch { pending = true; }
    }
    const legacy = remote?.snippets;
    let recovery = state.fpRecovery;
    if (Array.isArray(legacy) && legacy.length) {
      if (!recovery) {
        // Save the original array before conversion. Never clear the old key.
        await local.set({ fpRecovery: legacy });
        recovery = legacy;
      }
      await migrate(records, legacy);
    }
    if (remote) merge(records, remote);
    const notice = change(records, request);
    const changes = {};
    if (state.fpSync !== enabled) changes.fpSync = enabled;
    if (JSON.stringify(records) !== previous) changes.fpLibrary = records;
    if (Object.keys(changes).length) await local.set(changes);
    if (remote) {
      try { await publish(sync, records, remote); } catch { pending = true; }
    }
    return { snippets: entries(records), enabled, pending, notice, hasBackup: !!recovery };
  }

  let queue = Promise.resolve();
  function request(message = { op: 'list' }) {
    const result = queue.then(() => execute(message));
    queue = result.catch(() => {});
    return result;
  }
  return { request, migrate, merge, publish, entries };
})();
