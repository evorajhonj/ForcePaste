# Changelog

## 2.2.0 — 2026-12-14

- Redesign the popup in both themes with a responsive speed waveform, color-coded delays and a compact snippet list.
- Move backup and bulk actions into the Snippets ••• menu. Show only titles in the saved list.
- Rotate 50 tips in Shortcuts, remembering the tips already shown on each device.

- Preserve the old snippet array and create a local recovery copy before migration.
- Sync independent revisions with a per-profile switch. Split large entries, preserve concurrent edits and retry pending writes on access.
- Add JSON export and merge-only import, a numbered code editor and an interactive tour.
- Find snippets by typing a name in Alt+P. Use Enter to paste or Shift+Enter to type.

## 2.1.0 preview — not yet in the store

- Add a focused-frame keyboard path for noVNC and xterm.js. Reject multiline or unsupported console input before typing.
- Stop on Escape, blur or page navigation. Keep Unicode grapheme clusters together in regular editors.
- Replace polling with on-demand messaging. Remove the scripting and activeTab permissions and redundant host permission entries while retaining content scripts on permitted pages.
- Refresh the popup with light and dark palettes, local icons, system fonts and on-demand help. Remove the donation link and external fonts.
- Keep delays ordered and preserve unsaved snippet text when browser storage rejects a write.
- Add offline browser integration tests with the upstream console libraries.

- Display snippet names, previews and edit messages as plain text, including angle brackets.
- Remove the unused clipboard write permission and stop logging Alt key combinations and invalid snippet data.
- Clarify browser sync, page access and external font requests in the bundled privacy notice.
- Give popup controls accessible names and announce notifications. Register help and reset handlers only once.
- Make the service worker's initial typing speed and delays match the popup (70 WPM, 30–300 ms).

## [2.0.0](https://github.com/evorajhonj/ForcePaste/releases/tag/v2.0.0) — December 14, 2025 (Chrome Web Store)

- Reorganized settings, snippets and shortcuts into tabs with light and dark themes.
- Added automatic saving for speed and delay sliders and a live WPM display.
- Updated the guided tutorial and reset flow.
- Added the in-page quick menu and a configurable browser command for clipboard typing.

**Source history:** The GitHub source snapshot was published separately from the store rollout. The runtime files match the installed v2.0.0 package. The manifest is the equivalent development copy without store-specific fields. Browser verification metadata is not part of the source.

## [1.0.0](https://github.com/evorajhonj/ForcePaste/releases/tag/v1.0.0) — TypeFlow

Initial public source release with clipboard typing, snippet management and editable-field context menus.
