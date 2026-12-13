# Contributing to ForcePaste

For a bug, [open an issue](https://github.com/evorajhonj/ForcePaste/issues/new) with the browser and version, operating system, extension version, steps to reproduce, expected behavior and actual result. Use sample text and a minimal example rather than posting private pages or clipboard contents. Report security concerns [privately](SECURITY.md).

## Development setup

1. Fork and clone the repository, then create a short-lived branch.
2. In a separate Chrome or Edge profile, enable Developer mode on the extensions page. Load `extension/` unpacked.
3. After editing, reload the extension and refresh any test pages. Inspect the service worker for background errors.

## Browser test

The extension has no build dependencies. The optional integration test needs Python 3.10+ and Playwright. In a virtual environment:

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/browser.py
```

The test loads the unpacked extension in a temporary profile, checks settings persistence, theme switching, snippet creation, editing and deletion, then opens and dismisses the quick menu on a simulated page. It does not read your clipboard. Pass `--screenshots` to refresh the two README images using sample data.

## Before opening a pull request

- Keep changes focused. Explain what behavior changed, how you tested it and any new data access or permissions.
- For UI changes, check both themes, keyboard navigation, visible focus and labels. Include a screenshot with fictitious text.
- For input changes, manually test a plain text field and an editable HTML element with non-sensitive sample text. Check that cancellation stops input and the debugging banner clears.
- Never commit a signing key, browser profile, generated `_metadata/` directory or personal snippets.
