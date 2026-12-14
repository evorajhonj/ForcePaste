"""Exercise the unpacked popup and quick menu with a disposable Chromium profile."""

import argparse
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
EXTENSION = ROOT / "extension"


def smoke_test(context, screenshots):
    worker = next(iter(context.service_workers), None) or context.wait_for_event("serviceworker")

    popup = context.new_page()
    popup.set_default_timeout(8000)
    popup.set_viewport_size({"width": 390, "height": 600})
    popup.goto(worker.url.rsplit("/", 1)[0] + "/popup.html")
    expect(popup.locator("#speed-display")).to_have_text("70")

    def capture(name):
        if screenshots:
            popup.mouse.move(0, 0)
            popup.evaluate("document.fonts.ready")
            popup.locator("body").screenshot(
                path=ROOT / "docs" / f"{name}.png", animations="disabled"
            )

    capture("settings")
    # Reload only after the debounced save completes.
    popup.evaluate("""() => {
        chrome.storage.onChanged.addListener((changes, area) => {
            if (area === 'sync' && changes.typingSpeed?.newValue === 71) window.saved = true;
        });
    }""")
    popup.get_by_role("slider", name="Typing speed in words per minute").press("ArrowRight")
    expect(popup.locator("#speed-display")).to_have_text("71")
    popup.wait_for_function("() => window.saved === true")
    popup.reload()
    expect(popup.locator("#speed-display")).to_have_text("71")
    popup.locator("#min-delay").press("End")
    popup.locator("#max-delay").press("Home")
    expect(popup.locator("#min-delay")).to_have_value("50")
    popup.locator("#min-delay").press("End")
    expect(popup.locator("#max-delay")).to_have_value("200")
    popup.locator("#reset").click()
    expect(popup.locator("#save-state")).to_have_text("Saved")
    expect(popup.locator("#speed-display")).to_have_text("70")
    popup.locator('[data-tab="shortcuts"]').click()
    expect(popup.locator("#shortcuts h2")).to_contain_text("Proxmox")
    tip = popup.locator("#tip-text")
    expect(tip).not_to_be_empty()
    first = tip.text_content()
    popup.locator("#next-tip").click()
    expect(tip).not_to_have_text(first)
    popup.evaluate("document.fonts.ready")
    assert popup.evaluate("document.body.scrollHeight <= 600 && document.body.scrollWidth <= 390")
    expect(popup.locator("a[href],link[href^=http]")).to_have_count(0)
    popup.locator("#help-btn").click()
    popup.keyboard.press("Alt+p")
    popup.locator("#practice-query").fill("review")
    popup.keyboard.press("Enter")
    expect(popup.locator("#practice-result")).to_contain_text("Thanks for the patch!")
    for title in ("Write code", "Type safely", "Keep a backup"):
        popup.locator("#next-step").click()
        expect(popup.locator("#help-title")).to_have_text(title)
    popup.locator("#prev-step").click()
    expect(popup.locator("#help-title")).to_have_text("Type safely")
    popup.locator("#next-step").click()
    popup.locator("#next-step").click()
    expect(popup.locator("#help-menu")).not_to_be_visible()
    popup.locator("#help-btn").click()
    popup.locator("#reset-app").click()
    popup.keyboard.press("Escape")
    expect(popup.locator("#confirmation-modal")).not_to_be_visible()
    popup.locator("#themeSwitch").click()
    expect(popup.locator("body")).to_have_attribute("data-theme", "dark")
    popup.locator('[data-tab="snippets"]').click()
    editor = popup.locator("#new-snippet")
    popup.locator("#snippet-name").fill("Code review")
    editor.fill("function welcome(name) {")
    editor.press("Enter")
    editor.press("Tab")
    editor.press_sequentially("return 'Hi ' + name;")
    editor.press("Enter")
    expect(editor).to_have_value("function welcome(name) {\n  return 'Hi ' + name;\n  ")
    editor.press("Shift+Tab")
    editor.press_sequentially("}")
    expect(popup.locator("#line-numbers")).to_have_text("1\n2\n3")
    code = editor.input_value()
    editor.press("Control+a")
    editor.press("Tab")
    editor.press("Shift+Tab")
    expect(editor).to_have_value(code)
    editor.press("Control+Enter")
    expect(popup.locator(".list-item-title")).to_have_text("Code review")
    expect(popup.locator(".notification")).to_have_count(0)
    expect(popup.locator("#line-numbers")).to_have_text("1")
    popup.locator('[data-action="edit"]').click()
    expect(editor).to_have_value(code)
    expect(popup.locator(".notification")).to_have_count(0)
    capture("snippets")
    popup.locator("#new-snippet").fill("Ready for review.")
    popup.locator("#add-snippet").click()
    expect(editor).to_have_value("")
    popup.locator('[data-action="edit"]').click()
    expect(editor).to_have_value("Ready for review.")
    popup.locator('[data-action="delete"]').click()
    popup.locator("#modal-confirm").click()
    expect(popup.locator(".list-item")).to_have_count(0)

    # A large snippet must span multiple keys without losing any text.
    popup.locator("#snippet-name").fill("Oversize")
    popup.locator("#new-snippet").fill("x" * 9000)
    popup.locator("#add-snippet").click()
    expect(popup.locator(".list-item-title")).to_have_text("Oversize")
    popup.reload()
    popup.locator('[data-action="edit"]').click()
    expect(popup.locator("#new-snippet")).to_have_value("x" * 9000)
    popup.locator('[data-action="delete"]').click()
    popup.locator("#modal-confirm").click()
    expect(popup.locator(".list-item")).to_have_count(0)

    # Code fragments and labels are data, not markup.
    popup.get_by_role("textbox", name="Snippet name").fill("<b>Example</b>")
    popup.get_by_role("textbox", name="Snippet content").fill("<div>OK</div>")
    popup.locator("#add-snippet").click()
    expect(popup.locator(".list-item-title")).to_have_text("<b>Example</b>")
    popup.get_by_role("button", name="Edit snippet").click()
    expect(editor).to_have_value("<div>OK</div>")
    expect(popup.get_by_role("status")).to_contain_text("Editing snippet: <b>Example</b>")

    # Serve an in-memory fixture, not an external website or the system clipboard.
    page = context.new_page()
    page.set_viewport_size({"width": 376, "height": 600})
    page.route("https://example.test/", lambda route: route.fulfill(
        content_type="text/html", body="<textarea aria-label='Draft'></textarea>"
    ))
    page.goto("https://example.test/")
    page.locator("textarea").focus()
    page.keyboard.press("Alt+p")
    menu = page.locator("#tf-quick-action-menu.show")
    expect(menu).to_be_visible()
    if screenshots:
        page.screenshot(path=ROOT / "docs" / "quick-menu.png",
                        clip={"x": 0, "y": 84, "width": 376, "height": 432})
    page.keyboard.press("Escape")
    expect(menu).to_have_count(0)

    # Select a snippet without reading or changing the system clipboard.
    page.keyboard.press("Alt+p")
    page.keyboard.press("ArrowUp")
    page.keyboard.press("Enter")
    expect(menu).to_have_attribute("data-view", "snippets")
    page.keyboard.press("Enter")
    expect(page.locator("textarea")).to_have_value("<div>OK</div>")
    expect(page.locator("textarea")).to_be_focused()

    # Searching does not type into the page. Escape steps back, Alt+P toggles.
    page.keyboard.press("Alt+p")
    page.keyboard.type("Examplz")
    expect(menu).to_have_attribute("data-view", "snippets")
    page.keyboard.press("Backspace")
    page.keyboard.press("Escape")
    expect(menu).to_have_attribute("data-view", "actions")
    page.keyboard.press("Alt+p")
    expect(menu).to_have_count(0)
    expect(page.locator("textarea")).to_have_value("<div>OK</div>")
    page.keyboard.press("Alt+p")
    page.keyboard.type("examp")
    expect(menu).to_have_attribute("data-view", "snippets")
    page.keyboard.press("Enter")
    expect(page.locator("textarea")).to_have_value("<div>OK</div><div>OK</div>")
    page.locator("textarea").fill("<div>OK</div>")
    page.locator("textarea").press("End")

    # Ordinary typing must preserve multi-codepoint graphemes.
    worker.evaluate("""async () => {
        const { snippets } = await Library.request({op:'save', item:{name: 'Test', content: '👩‍💻é'}});
        const [tab] = await chrome.tabs.query({active:true, currentWindow:true});
        await chrome.tabs.sendMessage(tab.id, {action:'type', id:snippets.at(-1).id});
    }""")
    expect(page.locator("textarea")).to_have_value("<div>OK</div>👩‍💻é")
    expect(page.locator("#forcepaste-status")).to_have_count(0)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--screenshots", action="store_true", help="Refresh README screenshots")
    args = parser.parse_args()
    with TemporaryDirectory() as profile, sync_playwright() as pw:
        browser = pw.chromium.launch_persistent_context(
            profile, channel="chromium", headless=True,
            args=[f"--disable-extensions-except={EXTENSION}", f"--load-extension={EXTENSION}"],
        )
        try:
            smoke_test(browser, args.screenshots)
            print("Popup and quick menu checks passed.")
        finally:
            browser.close()
