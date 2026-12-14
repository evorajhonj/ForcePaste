# Permissions and data flow

This page describes version 2.2.0. See the [v2.0.0 notes](https://github.com/evorajhonj/ForcePaste/blob/v2.0.0/docs/privacy.md) for the older store release.

## Where does the text go?

A clipboard action reads plain text in the focused frame. Ordinary fields receive text through the service worker and the browser debugger. Detected noVNC and xterm.js consoles receive individual keyboard events in the page. A web page can read and transmit inserted text, including to a remote guest. Verify the target first and never store credentials in snippets.

ForcePaste saves snippets locally first. Browser sync is on by default; the browser may transfer entries between profiles on the same account. Turning it off in Snippets pauses updates here. It does not erase previous copies. Re-enabling sync merges changes, including edits made while paused. Preferences still use browser sync storage. The active popup tab, snippet sync switch and previously seen tip numbers are local.

During an in-place upgrade, ForcePaste saves the original snippet array locally before converting entries. It leaves the original browser sync key untouched for rollback. Deleting a current snippet does not erase the legacy array, local recovery copy, downloaded JSON files, or text already entered on websites. Reset preferences does not delete snippets. Browser storage limits apply; if sync is pending, export the local library before changing devices. JSON exports are not encrypted.

The quick menu loads snippets into memory when opened. Close the menu to discard its list. The browser context menu displays snippet names.

The extension has no ForcePaste backend, clipboard history or analytics endpoint. Popup icons, Inter font and styles are bundled locally.

## Permissions

| Permission | Purpose and limits |
| --- | --- |
| storage | Save preferences and snippets subject to browser storage quotas. |
| contextMenus | Add commands to the right-click menu for editable fields. |
| debugger | Attach to the target tab for ordinary field insertion. The browser may show a notification or deny access if another debugger is attached. |
| clipboardRead | Read plain text on a clipboard action. Some frames or nonsecure pages restrict clipboard access. |
| Content scripts on all URLs | Listen for the quick-menu shortcut in permitted frames, including embedded consoles. The browser restricts internal pages and requires opt-in for file URLs. |

You can limit site access from the browser's extension details. Excluded pages and frames cannot receive ForcePaste actions. Report privacy concerns [privately](../SECURITY.md).
