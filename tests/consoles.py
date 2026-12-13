"""Offline integration test with the real noVNC keyboard and xterm.js, not a VM."""

import json
from pathlib import Path
from shutil import copytree
from tempfile import TemporaryDirectory
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
EXT = ROOT / "extension"
MODULES = ROOT / "node_modules"
FIXTURE = """
<div id="noVNC_container"><canvas tabindex="-1"></canvas></div><div id="terminal"></div>
<script type="module">
import Keyboard from "/@novnc/novnc/core/input/keyboard.js";
import {Terminal} from "/@xterm/xterm/lib/xterm.mjs";
window.received = [];
window.terminalText = '';
const keyboard = new Keyboard(document.querySelector('canvas'));
keyboard.onkeyevent = (sym, code, down) => received.push([sym, code, down]);
keyboard.grab();
const term = new Terminal();
term.open(document.getElementById('terminal'));
term.onData(data => window.terminalText += data);
window.ready = true;
</script>
"""


def route_assets(route):
    path = urlparse(route.request.url).path
    if path == "/":
        route.fulfill(content_type="text/html", body='<iframe src="/console"></iframe>')
    elif path == "/console":
        route.fulfill(content_type="text/html", body=FIXTURE)
    else:
        file = (MODULES / path.lstrip("/")).resolve()
        if file.is_relative_to(MODULES) and file.suffix in (".js", ".mjs") and file.is_file():
            route.fulfill(path=file, content_type="text/javascript")
        else:
            route.abort()


def check(context):
    worker = next(iter(context.service_workers), None) or context.wait_for_event("serviceworker")
    page = context.new_page()
    page.on("pageerror", lambda error: print("Page error:", error))
    page.route("https://example.test/**", route_assets)
    page.goto("https://example.test/")
    frame = page.frames[1]
    frame.wait_for_function("window.ready", timeout=8000)

    def send(selector, text, action="paste"):
        frame.locator(selector).focus()
        worker.evaluate("""async ([action, content]) => {
            const { snippets } = await Library.request({op:'save', item:{ name: 'Example', content }});
            const [tab] = await chrome.tabs.query({active:true, currentWindow:true});
            await chrome.tabs.sendMessage(tab.id, {action, id:snippets.at(-1).id});
        }""", [action, text])
        expect(frame.locator("#forcepaste-status")).to_have_count(1)

    sample = "Ab 3_!/?"
    send("canvas", sample)
    expect(frame.locator("#forcepaste-status")).to_have_count(0)
    events = frame.evaluate("received")
    assert "".join(chr(sym) for sym, code, down in events if down and sym < 128) == sample, events
    assert [code for _, code, down in events if down] == [
        "ShiftLeft", "KeyA", "KeyB", "Space", "Digit3", "ShiftLeft", "Minus",
        "ShiftLeft", "Digit1", "Slash", "ShiftLeft", "Slash",
    ]
    assert sorted(e[:2] for e in events if e[2]) == sorted(e[:2] for e in events if not e[2])
    send(".xterm-helper-textarea", sample)
    expect(frame.locator("#forcepaste-status")).to_have_count(0)
    assert frame.evaluate("terminalText") == sample, frame.evaluate("terminalText")

    # Invalid input must not send even a prefix. Stop and blur must cancel pending tasks.
    send("canvas", "test\n")
    expect(frame.locator("#forcepaste-status")).to_have_count(0)
    assert frame.evaluate("received") == events
    send("canvas", "abc", "type")
    page.keyboard.press("Escape")
    expect(frame.locator("#forcepaste-status")).to_have_count(0)
    send("canvas", "abc", "type")
    frame.locator(".xterm-helper-textarea").focus()
    page.wait_for_timeout(600)
    assert frame.evaluate("received") == events
    assert frame.evaluate("terminalText") == sample
    # Exercise the clipboard menu path with a deterministic test-only clipboard.
    frame.locator("canvas").focus()
    page.keyboard.press("Alt+p")
    expect(frame.locator("#tf-quick-action-menu")).to_be_visible()
    page.keyboard.press("ArrowDown")
    page.keyboard.press("ArrowDown")
    page.keyboard.press("Enter")
    expect(frame.locator("#forcepaste-status")).to_have_count(1)
    expect(frame.locator("#forcepaste-status")).to_have_count(0)
    result = frame.evaluate("received").copy()[len(events):]
    assert "".join(chr(sym) for sym, _, down in result if down and sym < 128) == "Hello!", result
    print("Embedded noVNC and xterm.js: key mapping, cancellation and line safety passed.")


if __name__ == "__main__":
    with TemporaryDirectory() as profile, TemporaryDirectory() as temp, sync_playwright() as pw:
        # Inject only into a throwaway copy's isolated content-script world.
        test_ext = copytree(EXT, Path(temp) / "extension")
        manifest = test_ext / "manifest.json"
        data = json.loads(manifest.read_text(encoding="utf8"))
        data["content_scripts"][0]["js"].insert(0, "fake-clipboard.js")
        manifest.write_text(json.dumps(data), encoding="utf8")
        (test_ext / "fake-clipboard.js").write_text(
            "Object.defineProperty(navigator, 'clipboard', {value:{readText:async ()=>'Hello!'}});",
            encoding="utf8",
        )
        browser = pw.chromium.launch_persistent_context(
            profile, channel="chromium", headless=True,
            args=[f"--disable-extensions-except={test_ext}", f"--load-extension={test_ext}"],
        )
        try:
            check(browser)
        finally:
            browser.close()
