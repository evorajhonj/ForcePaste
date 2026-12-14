"""Disposable upgrade, rollback, import/export and sync opt-out checks."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import expect, sync_playwright

EXTENSION = Path(__file__).resolve().parents[1] / "extension"
OLD = [{"name": "Example", "content": "  if (ready) {\n\tgo();\n}\n"}]


def test_upgrade(browser):
    worker = next(iter(browser.service_workers), None) or browser.wait_for_event("serviceworker")
    worker.evaluate("items => chrome.storage.sync.set({snippets: items})", OLD)
    popup = browser.new_page()
    popup.goto(worker.url.rsplit("/", 1)[0] + "/popup.html")
    popup.locator('[data-tab="snippets"]').click()
    expect(popup.locator(".list-item-title")).to_have_text("Example")
    popup.locator("#browser-sync").uncheck()
    expect(popup.locator("#sync-state")).to_contain_text("stay on this device")
    remote = worker.evaluate("chrome.storage.sync.get(null)")
    assert remote["snippets"] == OLD
    popup.locator('[data-action="edit"]').click()
    popup.locator("#new-snippet").fill("changed")
    popup.locator("#add-snippet").click()
    expect(popup.locator("#new-snippet")).to_have_value("")
    popup.locator('[data-action="edit"]').click()
    expect(popup.locator("#new-snippet")).to_have_value("changed")
    assert worker.evaluate("chrome.storage.sync.get(null)") == remote

    with browser.expect_page() as opened:
        popup.locator("#library-actions").click()
        popup.locator("#backups").click()
    backups = opened.value
    for button, expected in [("export", "changed"), ("recovery", OLD[0]["content"])]:
        with backups.expect_download() as download:
            backups.locator("#" + button).click()
        data = json.loads(download.value.path().read_text(encoding="utf8"))
        assert data["snippets"] == [{"name": "Example", "content": expected}]
    for attempt in range(2):
        backups.locator("#file").set_input_files(download.value.path())
        backups.locator("#import").click()
        expect(backups.locator("#result")).to_contain_text("already present" if attempt else "Imported 1")
    expect(backups.locator("#summary")).to_contain_text("(2)")
    popup.bring_to_front()
    popup.reload()
    expect(popup.locator(".list-item")).to_have_count(2)
    expect(popup.locator("#browser-sync")).not_to_be_checked()
    popup.locator("#browser-sync").check()
    expect(popup.locator("#sync-state")).to_contain_text("browser")
    assert worker.evaluate("chrome.storage.sync.get('snippets')")["snippets"] == OLD
    print("Migration, paused sync, recovery export and additive restore passed.")


if __name__ == "__main__":
    with TemporaryDirectory() as profile, sync_playwright() as pw:
        browser = pw.chromium.launch_persistent_context(
            profile, channel="chromium", headless=True,
            args=[f"--disable-extensions-except={EXTENSION}", f"--load-extension={EXTENSION}"],
        )
        try:
            test_upgrade(browser)
        finally:
            browser.close()
