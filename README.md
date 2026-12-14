<p align="center">
  <img src="docs/forcepaste.png" width="100%" alt="ForcePaste for Chrome and Edge. The Alt+P menu filters saved snippets as you type.">
</p>

<p align="center">
  <a href="https://github.com/evorajhonj/ForcePaste/releases/latest"><img alt="Latest GitHub release" src="https://img.shields.io/github/v/release/evorajhonj/ForcePaste?label=release&amp;labelColor=252449&amp;color=7045e8"></a>
  <a href="https://github.com/evorajhonj/ForcePaste/releases"><img alt="Total GitHub release asset downloads" src="https://img.shields.io/github/downloads/evorajhonj/ForcePaste/total?label=GitHub%20downloads&amp;labelColor=252449&amp;color=087e75"></a>
  <a href="https://github.com/evorajhonj/ForcePaste/releases/latest"><img alt="Downloads of the latest GitHub release" src="https://img.shields.io/github/downloads/evorajhonj/ForcePaste/latest/total?label=latest%20downloads&amp;labelColor=252449&amp;color=2463c8"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/github/license/evorajhonj/ForcePaste?labelColor=252449&amp;color=7144c9"></a>
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/forcepaste-smart-clipboar/oadegkkobjpolcdokpcnlbfhlffiekii"><strong>Install from the Chrome Web Store</strong></a>
  &nbsp; · &nbsp;
  <a href="https://github.com/evorajhonj/ForcePaste/releases/download/v2.2.0/ForcePaste-v2.2.0.zip"><strong>Download v2.2.0 ZIP</strong></a>
  &nbsp; · &nbsp;
  <a href="https://github.com/evorajhonj/ForcePaste/releases/tag/v2.2.0">Release notes</a>
</p>

**ForcePaste** types plain text from your clipboard into the focused field. If a form ignores a normal paste, click the field and press <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>S</kbd>. Press <kbd>Esc</kbd> to stop.

For text you use every day, save a snippet instead. You can insert it without replacing whatever you just copied.

## Try it with a meeting follow-up

1. Open **ForcePaste → Snippets**. Name a snippet **Meeting follow-up** and save this text:

   > Thanks for your time today. I’ll send the notes and next steps this afternoon.

2. Click in a draft email. Press <kbd>Alt</kbd> + <kbd>P</kbd> and type `meet`. The search stays in the menu, out of your draft.
3. Select the match with the arrow keys. Press <kbd>Enter</kbd> to paste the reply at once, or <kbd>Shift</kbd> + <kbd>Enter</kbd> to type it gradually.

To practice without saving anything, open **Help (?)** in the popup. The tutorial uses sample snippets and never reads your clipboard.

<p align="center">
  <img src="docs/settings.png" width="42%" alt="Settings in light mode, with the default 70 WPM and 30–300 millisecond delays">
  &nbsp;&nbsp;
  <img src="docs/snippets.png" width="42%" alt="Editing a three-line JavaScript snippet in dark mode, with browser sync enabled">
</p>

## Keyboard reference

| Where | Keys | Action |
| :--- | :--- | :--- |
| On a page | <kbd>Alt</kbd> + <kbd>P</kbd> | Open or close the quick menu |
| On a page | <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>S</kbd> | Type the clipboard into the focused field |
| In the browser | <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>T</kbd> | Open the popup |
| While typing | <kbd>Esc</kbd> | Stop and leave the text already entered |
| In snippet search | <kbd>Esc</kbd> | Go back to the action list |
| In the editor | <kbd>Tab</kbd> / <kbd>Shift</kbd> + <kbd>Tab</kbd> | Indent or outdent the selected lines |
| In the editor | <kbd>Ctrl</kbd> + <kbd>Enter</kbd> | Save the snippet (⌘ + Enter on macOS) |
| In the editor | <kbd>Esc</kbd> then <kbd>Tab</kbd> | Move focus out of the editor |

Right-click an editable field for the clipboard and snippet commands. Open **Shortcuts** in the popup for a reference card and 50 rotating tips.

**Typing code?** Use **Paste snippet** first. Some editors add indentation after every newline when they receive text one character at a time. For fields that need slower input, set the speed between 20 and 200 WPM in **Settings** and adjust the pauses between characters.

## Install or update

| Channel | What you get |
| :--- | :--- |
| [Chrome Web Store](https://chromewebstore.google.com/detail/forcepaste-smart-clipboar/oadegkkobjpolcdokpcnlbfhlffiekii) | Automatic updates through the store. **9K users** as of December 14, 2026. |
| [GitHub releases](https://github.com/evorajhonj/ForcePaste/releases) | A ZIP you install and update manually. The download counters above track GitHub release files, not store installations. |

> [!IMPORTANT]
> **Already using the store version?** Keep it installed. Updating in place preserves access to your snippets. Loading a ZIP separately usually creates a different extension ID with its own storage. An empty library in that copy does not mean the original snippets were deleted.

<details>
<summary><strong>Install the GitHub ZIP in Chrome or Edge</strong></summary>

1. Download [ForcePaste-v2.2.0.zip](https://github.com/evorajhonj/ForcePaste/releases/download/v2.2.0/ForcePaste-v2.2.0.zip) under **Assets** and extract it into a folder you’ll keep.
2. Open `chrome://extensions` or `edge://extensions`. Turn on **Developer mode**.
3. Choose **Load unpacked** and select the extracted folder containing `manifest.json`. Reload any tabs that were open before installation.

Compare the ZIP’s SHA-256 checksum with the one in the [release notes](https://github.com/evorajhonj/ForcePaste/releases/tag/v2.2.0) before loading it. If you downloaded GitHub’s **Source code** archive instead, select the `extension/` subfolder. Use a separate browser profile when testing alongside the store version.

</details>

### Sync, backups and moving between browsers

ForcePaste saves snippets locally first. **Browser sync** is on by default and uses your browser’s sync settings. Turning it off pauses snippet updates on this profile without deleting copies on other devices. If you edit the same snippet on two devices while offline, both versions are kept when they merge.

**To move from Chrome to Edge**, open **Snippets → ••• → Backups → Export JSON** in Chrome. In Edge, open **Backups**, choose the file and select **Merge snippets**. Exact matches are skipped. Two snippets with the same name but different text are kept side by side.

When upgrading from the old snippet format, ForcePaste saves a local recovery copy before importing. Look for **Download pre-upgrade copy** in **Backups**. JSON exports are plain text, so keep them private.

## Troubleshooting

<details>
<summary><strong>Alt + P does nothing</strong></summary>

Refresh the page after installing or updating. Check that ForcePaste has access to the site. Browser settings pages, extension stores and some custom editors restrict input. For local HTML files, enable **Allow access to file URLs** in the extension details.

You can reassign the two browser commands at `chrome://extensions/shortcuts` or `edge://extensions/shortcuts`. The page script handles **Alt + P** separately.

</details>

<details>
<summary><strong>Typing into a Proxmox console</strong></summary>

Click inside the VM display or shell, not the surrounding toolbar. Press **Alt + P** and look for **noVNC** or **xterm** in the menu. If neither appears, check the console type and site access before continuing.

Try `Hello!` in a scratch editor first. Console mode accepts one line of printable US keyboard characters. A tab, line break or unsupported character cancels the entire operation. Review the text and press Enter yourself. If punctuation comes out wrong, compare the guest keyboard layout with the US layout.

The [console tests](tests/consoles.py) run noVNC 1.7.0 and xterm.js 6.0.0 in Chromium frames, not a live Proxmox VM. Native SPICE clients are outside the browser.

</details>

<details>
<summary><strong>Why does Chrome say ForcePaste is debugging this tab?</strong></summary>

ForcePaste uses the browser debugger API to insert text into ordinary editable fields. Chrome may show a banner during entry. Detected web consoles receive individual keyboard events instead.

Clipboard commands read plain text when you invoke them. ForcePaste keeps no clipboard history and runs no analytics service. The destination page can read what you insert. Keep passwords and tokens out of snippets.

[Permissions and data flow](docs/privacy.md) · [Report a security issue privately](SECURITY.md)

</details>

## Development

```sh
git clone https://github.com/evorajhonj/ForcePaste.git
cd ForcePaste
node --test tests/library.test.js tests/tips.test.js
```

Load [`extension/`](extension/) unpacked. There’s no build step. The [content script](extension/content.js) owns the quick menu, the [service worker](extension/background.js) routes commands, and the [library](extension/library.js) handles migration, merge conflicts and recovery.

See [Contributing](CONTRIBUTING.md#browser-test) for the browser test setup. The tests use disposable profiles and sample text. When [reporting a bug](https://github.com/evorajhonj/ForcePaste/issues/new), include the browser version, the kind of field or console and a short example that reproduces it. Leave out private URLs and clipboard contents.

[Changelog](CHANGELOG.md) · [Privacy](docs/privacy.md) · [Security](SECURITY.md) · [MIT license](LICENSE) · [Inter font license](extension/fonts/OFL.txt)
