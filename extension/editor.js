// Native textarea: preserve plain text, selection and browser undo history.
function setupEditor(field, gutter) {
  let lineCount = 0;
  let passTab = false;
  function refresh() {
    const count = field.value.split('\n').length;
    if (count !== lineCount) {
      gutter.textContent = Array.from({ length: count }, (_, i) => i + 1).join('\n');
      gutter.hidden = false;
      lineCount = count;
    }
    gutter.scrollTop = field.scrollTop;
  }

  function insert(text) {
    // Chromium preserves the undo stack for insertText, unlike assigning value.
    if (!document.execCommand('insertText', false, text)) field.setRangeText(text, field.selectionStart, field.selectionEnd, 'end');
    refresh();
  }

  field.addEventListener('scroll', () => { gutter.scrollTop = field.scrollTop; });
  field.addEventListener('input', refresh);
  field.addEventListener('keydown', event => {
    if (event.isComposing || event.altKey) return;
    const { selectionStart: start, selectionEnd: end, value } = field;
    const lineStart = value.slice(0, start).lastIndexOf('\n') + 1;
    const prefix = value.slice(lineStart, start);
    if (event.key === 'Escape') {
      event.preventDefault();
      passTab = true;
      return;
    }
    if (passTab) {
      passTab = false;
      if (event.key === 'Tab') return;
    }
    if (event.key === 'Enter') {
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        field.form.requestSubmit();
      } else if (!event.shiftKey && /^\s/.test(prefix)) {
        event.preventDefault();
        insert('\n' + prefix.match(/^\s*/)[0]);
      }
      return;
    }
    if (event.key !== 'Tab' || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    if (start === end && !event.shiftKey) return insert('  ');

    const until = end > start && value[end - 1] === '\n' ? end - 1 : end;
    const tail = value.indexOf('\n', until);
    const lineEnd = tail < 0 ? value.length : tail;
    const lines = value.slice(lineStart, lineEnd).split('\n');
    const changed = lines.map(line => event.shiftKey ? line.replace(/^(\t| {1,2})/, '') : '  ' + line);
    const text = changed.join('\n');
    const delta = changed[0].length - lines[0].length;
    if (text === lines.join('\n')) return;
    field.setSelectionRange(lineStart, lineEnd);
    insert(text);
    field.setSelectionRange(Math.max(lineStart, start + delta), Math.max(lineStart, end + text.length - (lineEnd - lineStart)));
  });
  refresh();
  return refresh;
}
