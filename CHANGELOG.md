# Changelog

## Unreleased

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
