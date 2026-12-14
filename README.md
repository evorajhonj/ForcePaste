<p align="center">
  <img src="extension/icon.png" width="80" alt="">
</p>

<h1 align="center">ForcePaste</h1>

<p align="center">Type clipboard text at your own pace or insert a saved snippet in one step.</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/forcepaste-smart-clipboar/oadegkkobjpolcdokpcnlbfhlffiekii"><strong>Install from the Chrome Web Store</strong></a> ·
  <a href="https://github.com/evorajhonj/ForcePaste/releases/tag/v2.0.0">v2.0.0 source</a> ·
  <a href="CONTRIBUTING.md">Contribute</a> ·
  <a href="LICENSE">MIT license</a>
</p>

ForcePaste is a Manifest V3 extension for Chrome and Edge. If you repeatedly type the same reply, save it once in **Snippets** and insert it from the right-click menu. For longer text, adjust the typing speed and pauses in **Settings**.

The [Chrome Web Store](https://chromewebstore.google.com/detail/forcepaste-smart-clipboar/oadegkkobjpolcdokpcnlbfhlffiekii) reported **9K users** on December 13, 2026. This is an approximate store user count, not a download count.

<p align="center">
  <img src="docs/settings.png" width="280" alt="Light theme: 70 WPM, 30 ms minimum delay and 300 ms maximum delay">
  &nbsp;
  <img src="docs/snippets.png" width="280" alt="Dark theme: editing a multiline code snippet">
</p>

**Version 2.2.0:** Check your installed version on the extensions page. Older store versions do not include the redesigned popup, console controls or backups.

## Try it

1. Open the extension, select **Snippets**, and save a name and some non-sensitive text.
2. Focus a text field on a page where you have permission to use text automation.
3. Right-click and choose **Paste from Snippets** for instant insertion or **Type Snippet** for gradual entry. Choose **Stop Typing** to interrupt it.

| Default shortcut | Action |
| --- | --- |
| `Alt+Shift+S` | Start typing the current clipboard text |
| `Alt+Shift+T` | Open the extension popup |
| `Alt+P` | Search by snippet name, then `Enter` to paste or `Shift+Enter` to type |

Check `chrome://extensions/shortcuts` or `edge://extensions/shortcuts` if a browser command is unassigned. The page script handles `Alt+P` separately. Browser settings pages, web stores and some custom editors may not work. Access to local files is optional and requires enabling **Allow access to file URLs**.

## Snippets and backups

**Keep your existing installation.** An in-place update in the same profile and extension ID copies the original snippet list to local recovery storage before importing it. A separate unpacked installation usually has a different ID and cannot see the store version’s data. Do not uninstall the old copy before verifying your backup.

- **Edit:** Use Tab or Shift+Tab for indentation, Esc then Tab to leave the editor, and Ctrl+Enter to save. In ordinary editors, Paste snippet preserves code formatting best.
- **Sync:** Browser sync is on by default for snippets. Switch it off to pause updates on this profile. Switching it back on merges changes. Concurrent edits are kept as separate entries. If sync is pending, your local copy remains available; export JSON before removing or moving the extension.
- **Transfer:** Use **Snippets → ••• → Backups** to export JSON, download the original pre-upgrade copy when available, or merge a file. Imports skip exact matches and retain different text with the same name. Use JSON to move between Chrome and Edge. Keep these plain-text files private.
- **Practice:** Open **Help (?)** to search sample snippets without using your clipboard. Open **Shortcuts** for a random tip or click **Next tip** to browse all 50.

<img src="docs/quick-menu.png" width="280" alt="Alt+P quick menu with typing, paste and snippet commands">

## Proxmox consoles

1. Refresh your Proxmox page after installing the update. Click **inside the VM or shell**, not the surrounding toolbar.
2. Press **Alt+P**. The menu should show **noVNC** or **xterm**. If it does not, stop and check the console type and extension site access.
3. First try a harmless saved snippet such as **Hello!** in a scratch text editor. Choose **Paste snippet** for faster input or **Type snippet** for the configured speed. Press **Esc** to stop.
4. For clipboard input choose **Force paste** or **Start typing**. If the browser blocks clipboard access, check the HTTPS connection and permissions or use a saved snippet.

Console mode sends individual key events, not a single text insertion. It accepts one line of printable US keyboard characters. Tabs, line breaks and unsupported characters cancel the entire operation before any text is sent. Check the guest keyboard layout if symbols differ. The VM receives the characters you type; review them before pressing Enter yourself.

Tested with the noVNC 1.7.0 keyboard handler and xterm.js 6.0.0 in Chromium frames. This is not an end-to-end Proxmox VM test. Native SPICE clients are outside the browser extension.

## Run from source

```sh
git clone https://github.com/evorajhonj/ForcePaste.git
cd ForcePaste
```

Open `chrome://extensions` or `edge://extensions`, enable **Developer mode**, choose **Load unpacked**, and select the [`extension/` directory](extension), not the repository root. No build step or developer account is required. Use a fresh profile to avoid shortcut conflicts with the store version.

The [v2.0.0 tag](https://github.com/evorajhonj/ForcePaste/tree/v2.0.0) preserves the December 2025 store release. Its scripts, HTML, styles and icon were verified against the installed package. The developer manifest omits the store key and update URL. See the [changelog](CHANGELOG.md) for differences on `main`.

## Permissions and privacy

- **Clipboard and text entry.** A clipboard action reads plain text in the active tab. The browser may display a debugging banner while ForcePaste uses the debugger API to insert text. Check the focused field before starting: its page can read inserted text.
- **Storage.** Snippets are saved locally first. Browser sync may copy snippets and preferences between devices. The selected popup tab and tip history stay on the device. Do not save passwords, tokens or other secrets as snippets.
- **Page access.** The quick menu runs in permitted frames. The popup bundles its icons and [Inter font](extension/fonts/OFL.txt) locally. ForcePaste does not require a ForcePaste account.

See [permissions and data flow](docs/privacy.md) and [private reporting instructions](SECURITY.md).

## Development

The [service worker](extension/background.js) handles commands, text entry and context menus. The [content script](extension/content.js) provides the quick menu. The [console adapter](extension/console.js) handles keyboard events. The [popup](extension/popup.js) manages settings, snippets and help.

Run `node --test tests/library.test.js tests/tips.test.js`, `python tests/upgrade.py`, `python tests/browser.py` and `python tests/consoles.py` after [setting up the test browser](CONTRIBUTING.md#browser-test). Bug reports with reproducible steps, accessibility feedback and focused pull requests are welcome.
