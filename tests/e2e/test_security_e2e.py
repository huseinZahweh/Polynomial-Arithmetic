"""Browser security checks: the Content-Security-Policy is active and breaks nothing,
and hostile text in a Lab Guide reply or in the student's own message cannot run script (XSS)."""
import json

import pytest

api = pytest.importorskip("playwright.sync_api")

VIEWS = ["home", "lessons", "calculator", "visual", "game", "modulus", "applications"]


@pytest.fixture
def browser():
    with api.sync_playwright() as p:
        b = p.chromium.launch()
        yield b
        b.close()


def test_every_view_loads_under_the_csp_without_violations(browser, live_url):
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    problems = []
    page.on("console", lambda m: m.type == "error" and problems.append(m.text))
    page.on("pageerror", lambda e: problems.append(str(e)))
    response = page.goto(live_url + "#home")
    assert "script-src 'self'" in response.headers["content-security-policy"]
    assert response.headers["x-frame-options"] == "DENY"
    for view in VIEWS:
        page.evaluate(f"location.hash = '#{view}'")
        page.wait_for_timeout(500)
    assert not [p for p in problems if "Content Security Policy" in p or "Refused to" in p], problems
    assert not problems, problems


def test_inline_script_injection_is_blocked_by_the_csp(browser, live_url):
    page = browser.new_page()
    page.goto(live_url + "#home")
    page.wait_for_timeout(300)
    page.evaluate("""() => { const s = document.createElement('script'); s.textContent = 'window.__inline = 1';
                             document.body.append(s); }""")
    assert page.evaluate("window.__inline") is None


def test_hostile_guide_reply_is_rendered_as_text(browser, live_url):
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    attack = 'Try this <img src=x onerror="window.__xss=1"> and <script>window.__xss=2</script> **bold**'
    reply = {"reply": attack, "actions": [], "suggestions": [], "source": "ai", "topic": None, "ai_available": True}

    def fake(route):
        if route.request.method == "POST":
            route.fulfill(status=200, content_type="application/json", body=json.dumps(reply))
        else:
            route.continue_()

    page.route("**/api/assistant*", fake)
    page.goto(live_url + "#calculator")
    page.locator("#guide-launcher").click()
    box = page.locator("#guide-panel textarea, #guide-panel input[type=text]").first
    box.fill('<img src=x onerror="window.__mine=1">')
    box.press("Enter")
    # (wait_for_function polls with eval, which the CSP correctly blocks; wait on the element instead)
    page.locator("#guide-panel .guide-msg-assistant").nth(1).wait_for()
    page.wait_for_timeout(400)
    assert page.evaluate("window.__xss") is None
    assert page.evaluate("window.__mine") is None
    assert page.locator("#guide-panel img[src='x'], #guide-panel script").count() == 0
    assert page.locator("#guide-panel strong", has_text="bold").count() >= 1  # markdown still works
    assert "<img src=x" in page.locator("#guide-panel").inner_text()  # shown as harmless text
