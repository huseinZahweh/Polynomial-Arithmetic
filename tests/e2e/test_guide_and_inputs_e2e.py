"""Browser acceptance tests for the Lab Guide, any-size operands, live validation, and mobile polish."""
import re

import pytest

api = pytest.importorskip("playwright.sync_api")
expect = api.expect


@pytest.fixture
def page(live_url):
    with api.sync_playwright() as p:
        browser = p.chromium.launch()
        tab = browser.new_page(viewport={"width": 1280, "height": 900})
        errors = []
        tab.on("pageerror", lambda error: errors.append(str(error)))
        tab.goto(live_url + "#calculator")
        tab.wait_for_selector("#field option", state="attached")
        yield tab
        assert not errors, errors
        browser.close()


def test_opening_the_calculator_link_starts_at_the_top(page):
    assert page.evaluate("scrollY") == 0
    expect(page.locator("#tutorial-open.tour-highlight")).to_be_visible()


def test_walkthrough_opens_only_when_requested(page):
    panel = page.locator("#page-tour")
    trigger = page.get_by_role("button", name="Tutorial tour", exact=True)
    page.locator("#poly-a").click()
    expect(panel).to_be_hidden()
    expect(page.locator(".tour-arrow")).to_be_in_viewport(ratio=1)
    trigger.focus()
    trigger.press("Enter")
    expect(panel).to_be_visible()
    expect(trigger).to_have_attribute("aria-expanded", "true")
    page.locator("#tour-next").click()
    expect(page.locator(".setting.tour-highlight")).to_be_visible()
    expect(page.locator(".tour-frame .tour-arrow")).to_be_visible()
    page.locator("#tour-close").click()
    expect(panel).to_be_hidden()
    page.locator('[data-lab-tab="calculator"]').click()
    expect(panel).to_be_hidden()
    expect(trigger).to_have_attribute("aria-expanded", "false")
    expect(page.locator("#tutorial-open.tour-highlight")).to_be_visible()
    expect(page.locator(".tour-arrow")).to_be_in_viewport(ratio=1)


@pytest.mark.parametrize("width,height", [(390, 840), (1280, 900)])
def test_default_arrow_visible_after_returning_to_scrolled_page(page, live_url, width, height):
    page.set_viewport_size({"width": width, "height": height})
    page.goto(live_url)
    arrow = page.locator(".tour-arrow")
    for navigation in ["reload", "back"]:
        expect(arrow).to_be_in_viewport(ratio=1)
        expect(page.locator("#page-tour")).to_be_hidden()
        page.locator("#tutorial-open").click()
        page.get_by_role("button", name="Close walkthrough").click()
        page.evaluate("window.scrollTo({top: document.body.scrollHeight, behavior: 'instant'})")
        for _ in range(100):  # poll from Python: wait_for_function needs eval, which the CSP blocks
            if page.evaluate("scrollY") > 300:
                break
            page.wait_for_timeout(50)
        assert page.evaluate("scrollY") > 300
        if navigation == "reload":
            page.reload()
        else:
            page.goto("about:blank")
            page.go_back()
        expect(arrow).to_be_in_viewport(ratio=1)


def test_mobile_tour_waits_for_activation_on_entry_reload_and_history_navigation(page, live_url):
    page.set_viewport_size({"width": 390, "height": 840})
    page.goto(live_url + "#lessons/inverse")
    title = page.locator("#tour-title")
    lessons = page.locator('[data-lab-view="lessons"] h1').inner_text()
    panel = page.locator("#page-tour")
    trigger = page.locator("#tutorial-open")
    expect(panel).to_be_hidden()
    expect(page.locator(".tour-arrow")).to_be_in_viewport()
    trigger.click()
    expect(title).to_have_text(lessons)
    page.get_by_role("button", name="Close walkthrough").click()
    expect(page.locator("#page-tour")).to_be_hidden()
    page.reload()
    expect(panel).to_be_hidden()
    trigger.click()
    expect(title).to_have_text(lessons)
    page.get_by_role("link", name="Calculator", exact=True).click()
    expect(panel).to_be_hidden()
    trigger.click()
    expect(title).to_have_text(page.locator("#page-title").inner_text())
    page.go_back()
    expect(panel).to_be_hidden()
    trigger.click()
    expect(title).to_have_text(lessons)
    page.keyboard.press("Escape")
    expect(page.locator(".tour-arrow")).to_be_hidden()


def test_tours_outline_the_tutorial_button_and_visit_each_visible_target_once(page, live_url):
    page.emulate_media(reduced_motion="reduce")
    for view in ["home", "calculator", "lessons", "visual", "game", "modulus", "applications"]:
        page.goto(live_url + "#" + view)
        expect(page.locator("#tutorial-open.tour-highlight")).to_be_visible()
        expect(page.locator("#page-tour")).to_be_hidden()
        expect(page.locator("#tutorial-open .tour-arrow")).to_be_in_viewport()
        page.locator("#tutorial-open").click()
        expect(page.locator("#page-tour")).to_be_visible()
        expect(page.locator("#page-tour")).to_have_css("outline-style", "solid")
        expect(page.locator("#tour-title")).to_have_text(page.locator(f'[data-lab-view="{view}"] h1').inner_text())
        seen = []
        while True:
            target = page.locator(".tour-highlight")
            expect(target).to_be_visible()
            expect(page.locator(".tour-arrow")).to_be_visible()
            arrow = page.locator(".tour-arrow").bounding_box()
            box = target.bounding_box()
            if seen:
                in_masthead = target.evaluate("el => Boolean(el.closest('.masthead'))")
                if in_masthead:
                    assert abs(arrow["y"] - (box["y"] + box["height"])) <= 8
                else:
                    assert abs(arrow["y"] + arrow["height"] - box["y"]) <= 8
            else:
                frame = page.locator(".tour-frame").bounding_box()
                for key, margin in [("x", -4), ("y", -4), ("width", 8), ("height", 8)]:
                    assert frame[key] == pytest.approx(box[key] + margin, abs=1)
                assert abs(arrow["y"] - (box["y"] + box["height"])) <= 8
            assert box["x"] <= arrow["x"] + arrow["width"] / 2 <= box["x"] + box["width"]
            identity = target.evaluate("el => el.id || el.tagName + '.' + el.className")
            assert identity not in seen, (view, identity)
            seen.append(identity)
            last = page.locator("#tour-next").inner_text() == "Done"
            page.locator("#tour-next").click()
            if last:
                break
        if view == "calculator":
            assert seen[-1] == "calculate"
        expect(page.locator(".tour-frame")).to_be_hidden()
        expect(page.locator(".tour-arrow")).to_be_hidden()


def test_homepage_directory_tools_and_mobile_tour(page, live_url):
    page.goto(live_url)
    home = page.locator('[data-lab-view="home"]')
    expect(home).to_be_visible()
    expect(home.get_by_role("heading", level=1)).to_have_text("Welcome to the Finite Field Lab")
    expect(home.get_by_role("heading", name="New to cryptography?")).to_be_visible()
    expect(home.get_by_role("heading", name="What you’ll learn in this lab")).to_be_visible()
    for view in ["lessons", "calculator", "visual", "game", "modulus", "applications"]:
        home.locator(f'.home-links a[href="#{view}"]').click()
        expect(page.locator(f'[data-lab-view="{view}"]')).to_be_visible()
        page.go_back()
        expect(home).to_be_visible()
    page.set_viewport_size({"width": 390, "height": 840})
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    home.locator("#home-tour").click()
    for target in ["#tutorial-open", "#share", "#home-cryptography", "#home-outcomes", "#home-directory", "#home-tools", "#home-guide"]:
        expect(page.locator(target + ".tour-highlight")).to_be_visible()
        page.locator("#tour-next").click()
    expect(page.locator("#page-tour")).to_be_hidden()
    with page.expect_response(lambda r: "/api/assistant?view=home" in r.url) as response:
        home.locator("#home-guide").click()
    assert response.value.ok
    expect(page.locator("#guide-input")).to_be_focused()


def test_visual_prefix_and_application_byte_validation(page):
    page.evaluate("location.hash = 'visual'")
    page.locator("#vl-a").fill("0b102")
    expect(page.locator("#vl-a")).to_have_attribute("aria-invalid", "true")
    page.locator("#vl-a").fill("0b101")
    expect(page.locator("#vl-a")).to_have_attribute("aria-invalid", "false")
    page.evaluate("location.hash = 'applications'")
    page.locator("#app-tab-aes").click()
    page.locator("#aes-byte").fill("000")
    page.locator("#aes-form").evaluate("form => form.requestSubmit()")
    expect(page.locator("#aes-byte-feedback")).to_contain_text("1 to 2")
    expect(page.locator("#aes-result")).to_be_hidden()
    page.locator("#aes-byte").fill("53")
    page.locator("#aes-form").evaluate("form => form.requestSubmit()")
    expect(page.locator("#aes-result")).to_be_visible()


def test_guide_formats_math_in_saved_replies(page):
    text = r"The elements are $\{0, 1, x, x+1\}$. So $x \cdot x = x^{2}$."
    page.evaluate("""text => sessionStorage.setItem('ffl-guide-log-v1',
        JSON.stringify([{role: 'assistant', text}]))""", text)
    page.reload()
    page.locator("#guide-launcher").click()
    bubble = page.locator(".guide-bubble").last
    assert bubble.text_content() == "The elements are {0, 1, x, x+1}. So x · x = x2."
    assert bubble.locator("sup").text_content() == "2"


def test_lesson_tutor_uses_visible_step_and_grades_quiz(page):
    page.evaluate("location.hash = 'lessons/foundations'")
    page.get_by_role("button", name="Explain this step", exact=True).first.click()
    reply = page.locator(".guide-msg-assistant:not(.guide-typing)").last
    expect(reply).to_contain_text("prime power")
    page.locator("#guide-input").fill("would you answer my questions about the lessons?")
    page.locator("#guide-input").press("Enter")
    expect(reply).to_contain_text("Which part")
    page.locator("#guide-skills").get_by_text("Quiz me").click()
    expect(reply).to_contain_text("Which of these number systems")
    page.locator("#guide-input").fill("2")
    page.locator("#guide-input").press("Enter")
    expect(reply).to_contain_text("Correct!")


def test_live_validation_points_at_the_error_and_offers_a_fix(page):
    page.locator("#poly-a").fill("5G7")
    expect(page.locator("#a-meta")).to_contain_text('"G" at position 2')
    expect(page.locator("#poly-a")).to_have_attribute("aria-invalid", "true")
    expect(page.locator("#a-hint")).to_be_visible()
    page.locator("#poly-a").fill("x^7 + x + 1")
    page.locator("#a-meta .notation-fix").click()
    expect(page.locator('[data-base="algebraic"]')).to_have_attribute("aria-pressed", "true")
    expect(page.locator("#a-meta")).to_contain_text("✓ 8 bits · degree 7")
    expect(page.locator("#a-hint")).to_be_hidden()


def test_grouped_multiline_hex_and_enter_to_calculate(page):
    page.locator("#field").select_option("8")
    page.locator("#poly-a").fill("5\n7")
    page.locator("#poly-b").fill("8 3")
    page.locator("#poly-b").press("Enter")
    expect(page.locator("#result-value")).to_have_text("C1")
    page.locator("#poly-b").press("Shift+Enter")
    assert "\n" in page.locator("#poly-b").input_value(), "Shift+Enter inserts a line break"


def test_huge_operand_validates_calculates_and_summarizes(page):
    digits = ("F0E1D2C3B4A59687" * 62_500)  # 1,000,000 hex digits = 4,000,000 bits
    page.locator("#poly-a").fill(digits)
    expect(page.locator("#a-meta")).to_contain_text("4,000,000 bits", timeout=10_000)
    expect(page.locator("#a-meta")).to_contain_text("1,000,000 characters")
    page.locator("#poly-b").fill("3")
    page.locator("#calculate").click()
    expect(page.locator("#result")).to_be_visible(timeout=20_000)
    expect(page.locator(".reduction-summary").first).to_contain_text("4,000,000 bits")
    height = page.locator("#poly-a").evaluate("el => el.getBoundingClientRect().height")
    assert height < 250, "the box grows but caps its height and scrolls"


def test_guide_answers_navigates_and_runs_calculations(page):
    page.locator("#guide-launcher").click()
    expect(page.locator("#guide-panel")).to_be_visible()
    expect(page.locator("#guide-log")).to_contain_text("Lab Guide")
    expect(page.locator("#guide-input")).to_be_focused()

    page.locator("#guide-input").fill("where is the AES S-box?")
    page.locator("#guide-input").press("Enter")
    reply = page.locator(".guide-msg-assistant").last
    expect(reply).to_contain_text("SubBytes")
    reply.get_by_role("button", name="Open the AES S-box").click()
    expect(page).to_have_url(re.compile(r"#applications$"))
    expect(page.locator("#app-tab-aes")).to_have_attribute("aria-selected", "true")
    # The action finishes by focusing the highlighted control; wait for it before typing in the chat.
    expect(page.locator("#aes-byte")).to_be_focused()

    page.locator("#guide-input").fill("57 x 83 in GF(2^8)")
    page.locator("#guide-input").press("Enter")
    reply = page.locator(".guide-msg-assistant").last
    expect(reply).to_contain_text("57 × 83 = C1")
    expect(reply).to_contain_text("Computed by the lab's engine")
    reply.locator(".guide-action").first.click()
    expect(page.locator("#result-value")).to_have_text("C1")
    expect(page.locator("#field")).to_have_value("8")

    page.locator("#guide-input").fill("explain my result")
    page.locator("#guide-input").press("Enter")
    expect(page.locator(".guide-msg-assistant").last).to_contain_text("Table 1")

    page.locator(".guide-chip").first.click()
    expect(page.locator(".guide-msg-user").last).to_be_visible()

    page.keyboard.press("Escape")
    expect(page.locator("#guide-panel")).to_be_hidden()


def test_guide_fill_action_runs_the_sbox_and_conversation_survives_reload(page):
    page.locator("#guide-launcher").click()
    page.locator("#guide-input").fill("S-box of 53")
    page.locator("#guide-input").press("Enter")
    reply = page.locator(".guide-msg-assistant").last
    expect(reply).to_contain_text("S-box(53) = ED")
    reply.locator(".guide-action").first.click()
    expect(page.locator("#aes-result")).to_be_visible()
    expect(page.locator("#aes-byte")).to_have_value("53")
    page.reload()
    page.locator("#guide-launcher").click()
    expect(page.locator("#guide-log")).to_contain_text("S-box(53) = ED")
    page.locator("#guide-clear").click()
    expect(page.locator("#guide-log")).not_to_contain_text("S-box(53)")


def test_mobile_tabs_do_not_overlap_and_guide_is_a_sheet(live_url):
    with api.sync_playwright() as p:
        browser = p.chromium.launch()
        phone = browser.new_page(viewport={"width": 390, "height": 844})
        phone.goto(live_url + "#applications")
        phone.wait_for_selector("#app-tab-aes")
        boxes = [phone.locator(f"#app-tab-{key}").bounding_box() for key in ("xts", "ecc", "ghash", "aes")]
        for i, first in enumerate(boxes):
            for second in boxes[i + 1:]:
                overlap_x = min(first["x"] + first["width"], second["x"] + second["width"]) - max(first["x"], second["x"])
                overlap_y = min(first["y"] + first["height"], second["y"] + second["height"]) - max(first["y"], second["y"])
                assert overlap_x <= 1 or overlap_y <= 1, "application tabs must not overlap"
        nav_height = phone.locator(".lab-nav").bounding_box()["height"]
        assert nav_height < 70, "section navigation is a single swipeable row"
        expect(phone.locator("#guide-launcher")).to_be_hidden()  # no floating button over page controls
        phone.locator("#guide-header-open").click()
        phone.wait_for_timeout(400)  # let the open animation (scale 0.98 -> 1) finish
        panel = phone.locator("#guide-panel").bounding_box()
        page_width = phone.evaluate("document.documentElement.clientWidth")
        assert panel["x"] == 0 and abs(panel["width"] - page_width) <= 1, "full-width bottom sheet"
        assert panel["y"] + panel["height"] >= 843
        browser.close()
