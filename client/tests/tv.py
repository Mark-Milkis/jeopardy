"""Run with Python Playwright, Chrome and a live game server: python client/tests/tv.py URL"""

import re
import sys

from playwright.sync_api import expect, sync_playwright


base = sys.argv[1].rstrip("/")
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel="chrome")
    host = browser.new_page()
    host.goto(base + "/#/host")
    start = host.get_by_text("Start a sample Jeopardy round")
    start.wait_for()
    code = host.url.split("/")[-1]
    assert len(code) == 4 and code.isdigit()

    tv = browser.new_page(viewport={"width": 1280, "height": 720})
    tv.add_init_script("CSS.supports = () => false")
    tv.goto(base + "/")
    expect(tv.get_by_role("button", name="1")).to_be_focused()
    tv.keyboard.press("ArrowRight")
    tv.keyboard.press("Enter")
    expect(tv.locator("output")).to_have_text("2---")
    tv.keyboard.press("Backspace")
    for digit in code:
        tv.keyboard.press(digit)
    expect(tv.get_by_role("link")).to_have_attribute("href", re.compile(r"^https?://[^/]+/#/play/" + code + "$"))

    start.click()
    expect(tv.locator(".value")).to_have_count(30)
    assert tv.locator(".column").evaluate_all("""cols =>
        cols.length === 6 && cols.every((col, i) =>
            Math.abs(col.offsetWidth - innerWidth / 6) < 10 &&
            col.offsetLeft >= i * innerWidth / 6 &&
            col.lastChild.getBoundingClientRect().bottom <= innerHeight)
    """)
    tv.goto(base + "/#/play/" + code)
    expect(tv.get_by_text("This browser is too old", exact=False)).to_be_visible()
    browser.close()
