"""Run with Python Playwright, Chrome and both dev servers: python client/tests/host_wake_lock.py VITE_URL"""

import sys

from playwright.sync_api import sync_playwright


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel="chrome")
    page = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    page.add_init_script("""
        window.locks = [];
        const request = navigator.wakeLock.request.bind(navigator.wakeLock);
        navigator.wakeLock.request = async type => {
          const lock = await request(type);
          locks.push(lock);
          return lock;
        };
    """)
    page.route("**/api/seasons", lambda route: route.fulfill(json=[{"id": "00", "name": "Custom games"}]))
    page.route("**/api/seasons/00", lambda route: route.fulfill(json=[{"id": "00test", "name": "Demo"}]))
    page.route("**/api/games/00test", lambda route: route.fulfill(json={"id": "00test", "game_title": "Demo"}))

    def check_lock():
        assert page.evaluate("locks.length === 1 && !locks[0].released"), page.url

    page.goto(sys.argv[1].rstrip("/") + "/#/host")
    page.get_by_text("Start a sample Jeopardy round").wait_for()
    page.wait_for_function("locks.length > 0")
    check_lock()
    page.get_by_role("link", name="Browse games").tap()
    page.get_by_role("link", name="Back to host").wait_for()
    check_lock()
    page.locator('a[href$="/seasons/00"]').tap()
    page.get_by_role("button", name="Preview").tap()
    page.get_by_text("Game ID: 00test").wait_for()
    check_lock()
    page.get_by_role("button", name="Cancel").tap()
    page.get_by_role("link", name="Create new game").tap()
    page.get_by_role("link", name="Close").wait_for()
    check_lock()
    page.get_by_role("link", name="Close").tap()
    page.get_by_role("link", name="Seasons").tap()
    page.get_by_role("link", name="Back to host").tap()
    page.get_by_text("Start a sample Jeopardy round").wait_for()
    check_lock()
    page.evaluate("location.hash = '#/'")
    page.wait_for_function("locks[0].released")
    browser.close()
