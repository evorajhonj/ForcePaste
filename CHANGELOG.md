# Changelog

## [2.2.0](https://github.com/evorajhonj/ForcePaste/releases/tag/v2.2.0) — December 14, 2026

### Snippets and recovery

- Search by name directly from Alt+P. Enter pastes the match; Shift+Enter types it.
- Edit code with line numbers, automatic indentation, block indent and outdent, and Ctrl+Enter to save.
- Keep the original snippet array and a local recovery copy when upgrading in place from 2.0.0.
- Save edits locally before attempting browser sync. Large entries sync in parts, and conflicting offline edits are kept as separate versions.
- Export JSON and merge backups from **Snippets → ••• → Backups**. Importing the same backup twice does not add another set of copies.

### Popup and help

- Redesign both themes with a speed waveform, color-coded delays, compact snippet rows and a browser sync switch.
- Bundle the Inter font locally. The popup makes no external font requests.
- Add a four-step tutorial with sample snippets and 50 rotating tips in **Shortcuts**.

### Web consoles and text entry

The changes below were tested in the 2.1.0 preview and ship in 2.2.0.

- Send key events to the focused noVNC or xterm.js console. Reject multiline or unsupported console text before sending any characters.
- Stop on Escape, focus loss or navigation. Keep combined Unicode characters together in ordinary editors.
- Match the service worker and popup defaults at 70 WPM and 30–300 ms of extra delay. Keep the delay bounds ordered.
- Preserve unsaved snippet text when a write fails. Render names and edit notifications as plain text.
- Replace polling with on-demand messaging. Remove the scripting, activeTab and clipboard write permissions, redundant host permission entries, donation link and external font requests.

[Compare 2.0.0 with 2.2.0](https://github.com/evorajhonj/ForcePaste/compare/v2.0.0...v2.2.0)

## [2.0.0](https://github.com/evorajhonj/ForcePaste/releases/tag/v2.0.0) — December 14, 2025 (Chrome Web Store)

- Reorganized settings, snippets and shortcuts into tabs with light and dark themes.
- Added automatic saving for speed and delay sliders and a live WPM display.
- Updated the guided tutorial and reset flow.
- Added the in-page quick menu and a configurable browser command for clipboard typing.

**Source history:** The GitHub source snapshot was published separately from the store rollout. The runtime files match the installed v2.0.0 package. The manifest is the equivalent development copy without store-specific fields. Browser verification metadata is not part of the source.

## [1.0.0](https://github.com/evorajhonj/ForcePaste/releases/tag/v1.0.0) — TypeFlow

Initial public source release with clipboard typing, snippet management and editable-field context menus.
