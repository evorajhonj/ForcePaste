'use strict';

// Only tip indices live in the popup's local storage. Never touch the snippet library.
const nextTip = (() => {
  const tips = [
    'Focus a text field before pressing Alt + P to open the quick menu.',
    'Start typing a snippet name in Alt + P. No need to pick a menu first.',
    'Search for any part of a snippet name. Capital letters don’t matter.',
    'Use the arrow keys to move through matches in the quick menu.',
    'Press Enter on a search result to paste it all at once.',
    'Press Shift + Enter on a search result to type it at your chosen pace.',
    'Use Backspace to fix a search without closing the quick menu.',
    'Press Esc once to leave snippet search and again to close the menu.',
    'Press Alt + P again to dismiss the quick menu without inserting text.',
    'Open Help and try Alt + P with samples. It won’t read your clipboard.',

    'Name related snippets with the same prefix, like “Review:”, to find them together.',
    'Put the most distinctive words first so long names are easy to scan.',
    'Use the pencil beside a saved snippet to check its text before using it.',
    'Select several lines of code and press Tab to indent them together.',
    'Press Shift + Tab to remove one level of indentation.',
    'Press Enter on an indented line to carry its spacing to the next line.',
    'Press Esc, then Tab to leave the code editor using the keyboard.',
    'Save from the editor with Ctrl + Enter, or Command + Enter on a Mac.',
    'Use the line numbers to check blank lines in a multiline snippet.',
    'For code, try Paste snippet first. Gradual typing can trigger auto-indent.',

    'Press Alt + Shift + S to type clipboard text in the focused field.',
    'Press Esc to stop typing early. Text already entered stays in the field.',
    'Right-click an editable field to paste a saved snippet without a shortcut.',
    'Choose Type Snippet in the right-click menu for gradual entry.',
    'Use Alt + Shift + T to open the popup without clicking the toolbar.',
    'If a browser command is missing, check your extension shortcut settings.',
    'Use the arrow keys on the speed slider to adjust one WPM at a time.',
    'For a steadier rhythm, set both character delays to the same value.',
    'If a field misses characters, lower the speed and try a short sample.',
    'Reset in Settings restores 70 WPM and the default delays, not your snippets.',

    'Open Snippets → ••• → Backups to download a JSON copy of your library.',
    'Export your snippets before clearing the list or switching profiles.',
    'Move snippets between Chrome and Edge by exporting and importing JSON.',
    'Importing a backup skips snippets with an identical name and text.',
    'If two imports share a name but differ in text, rename one after merging.',
    'Keep exported JSON private. Anyone with the file can read your snippets.',
    'Pause Browser sync in Snippets to keep new edits on this device.',
    'Turning sync off does not remove copies already on other devices.',
    'If sync is pending, export a backup before changing devices.',
    'After an upgrade, check Backups for a copy of your original snippets.',

    'Click inside the Proxmox console, not its toolbar, before pressing Alt + P.',
    'Look for noVNC or xterm in the quick menu before using console input.',
    'Use one line of printable US keyboard text in a detected console.',
    'Remove tabs and line breaks before sending a snippet to a console.',
    'Check the guest keyboard layout if console punctuation looks wrong.',
    'Try a short greeting in a scratch editor before entering text in a VM.',
    'Keep passwords and access tokens out of saved snippets.',
    'Check the destination first. The website can read text you insert.',
    'If Alt + P does not open, check site access and reload the page.',
    'Use the sun or moon in the header to switch between light and dark mode.',
  ];

  const key = 'fpTipHistory';
  const seen = new Set();
  try {
    const history = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(history)) {
      for (const id of history) if (Number.isInteger(id) && tips[id]) seen.add(id);
    }
  } catch { /* A missing or unavailable history starts a fresh cycle. */ }

  return () => {
    const available = tips.map((_, id) => id).filter(id => !seen.has(id));
    let id;
    if (available.length) {
      id = available[Math.floor(Math.random() * available.length)];
    } else {
      // Choose any index except the final tip of the previous cycle.
      const last = [...seen].at(-1);
      id = (last + 1 + Math.floor(Math.random() * (tips.length - 1))) % tips.length;
      seen.clear();
    }
    seen.add(id);
    try { localStorage.setItem(key, JSON.stringify([...seen])); } catch { /* Session only. */ }
    return tips[id];
  };
})();
