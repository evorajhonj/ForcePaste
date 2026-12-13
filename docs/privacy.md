# Permissions and data flow

This page describes the 2.1 preview. See the [v2.0.0 notes](https://github.com/evorajhonj/ForcePaste/blob/v2.0.0/docs/privacy.md) for the older store release.

## Where does the text go?

A clipboard action reads plain text in the focused frame. Ordinary fields receive text through the service worker and the browser debugger. Detected noVNC and xterm.js consoles receive individual keyboard events in the page. A web page can read and transmit inserted text, including to a remote guest. Verify the target first and never store credentials in snippets.

Snippet names and contents are saved with browser sync storage alongside settings. Browser sync can copy them to other devices. The selected popup tab is local. Opening the quick menu's snippet list reads the saved entries into memory. Close the menu to discard that list. Context menus display snippet names. Delete entries in Snippets or use Help → Reset app to clear preferences and snippets. This does not erase text already entered on a destination page.

The extension has no ForcePaste backend, clipboard history or analytics endpoint. Popup icons and styles are bundled locally.

## Permissions

| Permission | Purpose and limits |
| --- | --- |
| storage | Save preferences and snippets subject to browser storage quotas. |
| contextMenus | Add commands to the right-click menu for editable fields. |
| debugger | Attach to the target tab for ordinary field insertion. The browser may show a notification or deny access if another debugger is attached. |
| clipboardRead | Read plain text on a clipboard action. Some frames or nonsecure pages restrict clipboard access. |
| Content scripts on all URLs | Listen for the quick-menu shortcut in permitted frames, including embedded consoles. The browser restricts internal pages and requires opt-in for file URLs. |

You can limit site access from the browser's extension details. Excluded pages and frames cannot receive ForcePaste actions. Report privacy concerns [privately](../SECURITY.md).
