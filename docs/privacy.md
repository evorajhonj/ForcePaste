# Permissions and data flow

## What can see my text?

- A clipboard action calls `navigator.clipboard.readText()` in the target tab. The service worker sends the text to the focused field using the browser's debugger interface. The destination website can process that text just as it can process manually typed text. Check the page and the focused field before use.
- The popup stores named snippets in `chrome.storage.sync` alongside preferences and tutorial state. The browser may synchronize them with other devices. The selected popup tab is kept in `chrome.storage.local`. ForcePaste does not maintain a clipboard history.
- The in-page quick menu requests snippets from the service worker, caches them in memory and displays names in the page DOM. The page may see these names. Delete snippets from the popup and refresh open tabs to clear their in-memory copies.
- The popup requests Inter and Material Icons from Google Fonts. Opening the optional support link takes you to Buy Me a Coffee. The extension has no ForcePaste backend or analytics endpoint.

## Manifest V3 permissions in v2.0.0

| Permission | Purpose and limits |
| --- | --- |
| `storage` | Save snippets and preferences subject to browser storage quotas. |
| `contextMenus` | Add actions to the right-click menu for editable fields. |
| `debugger` | Attach to the target tab and call `Input.insertText`. This is a powerful permission. The browser may show a debugging notification or deny access when another debugger is attached. |
| `scripting`, `activeTab` | Run the clipboard read in the target tab. The broader host permissions below also grant access. |
| `clipboardRead` | Read text for clipboard actions. |
| `clipboardWrite` | Requested by the store build, removed on the development branch. Snippet storage does not require clipboard writes. |
| `<all_urls>`, `file:///*` | Enable the page menu, keyboard shortcuts and text entry on permitted pages. File access also requires browser opt-in. |

You can limit site access in the browser's extension details. The menu and text entry may stop working on excluded sites. For sensitive issues, follow [SECURITY.md](../SECURITY.md).
