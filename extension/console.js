// noVNC listens on its canvas, not on an editable DOM field. QEMU also uses
// physical codes, so emit the Shift pair for uppercase and US punctuation.
const ForcePasteConsole = (() => {
  const keys = new Map();
  function pair(plain, shifted, code, keyCode) {
    keys.set(plain, { code, keyCode, shiftKey: false });
    keys.set(shifted, { code, keyCode, shiftKey: true });
  }
  for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    pair(letter.toLowerCase(), letter, 'Key' + letter, letter.charCodeAt(0));
  }
  for (let i = 0; i < 10; i++) pair(String(i), ')!@#$%^&*('[i], 'Digit' + i, 48 + i);
  pair('-', '_', 'Minus', 189);
  pair('=', '+', 'Equal', 187);
  pair('[', '{', 'BracketLeft', 219);
  pair(']', '}', 'BracketRight', 221);
  pair('\\', '|', 'Backslash', 220);
  pair(';', ':', 'Semicolon', 186);
  pair("'", '"', 'Quote', 222);
  pair(',', '<', 'Comma', 188);
  pair('.', '>', 'Period', 190);
  pair('/', '?', 'Slash', 191);
  pair('`', '~', 'Backquote', 192);
  keys.set(' ', { code: 'Space', keyCode: 32, shiftKey: false });

  function detect(target) {
    if (target.matches('textarea.xterm-helper-textarea')) return 'xterm';
    if (target.matches('canvas') && (target.closest('#noVNC_container, #noVNC_screen, #noVNC_canvas') ||
        /novnc/i.test(location.pathname + location.search) || /novnc/i.test(document.title))) {
      return 'noVNC';
    }
    return null;
  }

  // Reject the whole input before emitting anything. Never submit a command,
  // trigger completion, or silently strip an unsupported character.
  function validate(text) {
    if (/[\r\n\t]/.test(text)) throw new Error('Console: use one line without Enter or Tab.');
    if (/[^\x20-\x7e]/.test(text)) throw new Error('Console: use printable US keyboard characters only.');
  }

  function send(target, mode, key) {
    const data = keys.get(key);
    const emit = (type, props) => target.dispatchEvent(new KeyboardEvent(type, {
      bubbles: true, cancelable: true, composed: true, view: window, ...props,
    }));
    const shift = { key: 'Shift', code: 'ShiftLeft', keyCode: 16, location: 1 };
    const press = { ...data, key, which: data.keyCode };
    if (data.shiftKey) emit('keydown', { ...shift, shiftKey: true });
    try {
      const needsPress = emit('keydown', press);
      if (mode === 'xterm' && needsPress) {
        const charCode = key.charCodeAt(0);
        emit('keypress', { ...press, charCode, keyCode: charCode, which: charCode });
      }
    } finally {
      emit('keyup', press);
      if (data.shiftKey) emit('keyup', shift);
    }
  }
  return { detect, validate, send };
})();
