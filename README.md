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
  <img src="docs/snippets.png" width="280" alt="Dark theme: the Snippets tab with a saved code review reply">
</p>

## Try it

1. Open the extension, select **Snippets**, and save a name and some non-sensitive text.
2. Focus a text field on a page where you have permission to use text automation.
3. Right-click and choose **Paste from Snippets** for instant insertion or **Type Snippet** for gradual entry. Choose **Stop Typing** to interrupt it.

| Default shortcut | Action |
| --- | --- |
| `Alt+Shift+S` | Start typing the current clipboard text |
| `Alt+Shift+T` | Open the extension popup |
| `Alt+P` | Open the in-page quick menu; press `Esc` to dismiss it |

Check `chrome://extensions/shortcuts` or `edge://extensions/shortcuts` if a browser command is unassigned. The page script handles `Alt+P` separately. Browser settings pages, web stores and some custom editors may not work. Access to local files is optional and requires enabling **Allow access to file URLs**.

## Run from source

```sh
git clone https://github.com/evorajhonj/ForcePaste.git
cd ForcePaste
```

Open `chrome://extensions` or `edge://extensions`, enable **Developer mode**, choose **Load unpacked**, and select the [`extension/` directory](extension), not the repository root. No build step or developer account is required. Use a fresh profile to avoid shortcut conflicts with the store version.

The [v2.0.0 tag](https://github.com/evorajhonj/ForcePaste/tree/v2.0.0) preserves the December 2025 store release. Its scripts, HTML, styles and icon were verified against the installed package. The developer manifest omits the store key and update URL. See the [changelog](CHANGELOG.md) for differences on `main`.

## Permissions and privacy

- **Clipboard and text entry.** A clipboard action reads plain text in the active tab. The browser may display a debugging banner while ForcePaste uses the debugger API to insert text. Check the focused field before starting: its page can read inserted text.
- **Storage.** Snippets, settings and tutorial state use `chrome.storage.sync`. Depending on browser settings, they may sync between devices. The selected popup tab uses local storage. Do not save passwords, tokens or other secrets as snippets.
- **Page access.** The quick menu runs on permitted pages. Snippet names appear in the page when you open the snippet submenu. The popup references Google Fonts for typography and icons. ForcePaste does not require a ForcePaste account.

See [permissions and data flow](docs/privacy.md) and [private reporting instructions](SECURITY.md).

## Development

The [service worker](extension/background.js) handles commands, text entry and context menus. The [content script](extension/content.js) provides the quick menu. The [popup](extension/popup.js) manages settings and snippets; the [tutorial](extension/tutorial.js) walks through the controls.

Run `python tests/browser.py` after [setting up the test browser](CONTRIBUTING.md#browser-test). Bug reports with reproducible steps, accessibility feedback and focused pull requests are welcome.
