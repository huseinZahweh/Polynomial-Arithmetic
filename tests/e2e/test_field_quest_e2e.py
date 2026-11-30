"""Browser acceptance tests for the Field Quest learning game (#game)."""
import json
import re

import pytest

api = pytest.importorskip("playwright.sync_api")
expect = api.expect


@pytest.fixture
def browser():
    with api.sync_playwright() as p:
        instance = p.chromium.launch()
        yield instance
        instance.close()


def open_game(browser, live_url, progress=None, width=1280):
    page = browser.new_page(viewport={"width": width, "height": 900})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(live_url + "#game")
    if progress is not None:
        page.evaluate("p => localStorage.setItem('ffl-field-quest-v1', JSON.stringify(p))", progress)
        page.reload()
    expect(page.locator(".fq-board")).to_be_visible()
    page.errors = errors
    return page


def test_field_quest_tab_and_first_level(browser, live_url):
    page = open_game(browser, live_url)
    expect(page.get_by_role("link", name="Field Quest", exact=True)).to_have_attribute("aria-current", "page")
    expect(page.locator(".fq-board h2")).to_have_text("First key")
    expect(page.locator(".fq-level")).to_have_count(12)
    expect(page.locator(".fq-level.is-locked")).to_have_count(11)
    page.locator(".fq-move").first.click()
    expect(page.locator(".fq-result.is-win")).to_contain_text("perfect solve")
    expect(page.locator(".fq-result-stars")).to_have_text("★★★")
    expect(page.locator(".fq-log li").first).to_contain_text("0101 ⊕ 1001 = 1100")
    expect(page.locator(".fq-level.is-locked")).to_have_count(10)
    stored = json.loads(page.evaluate("localStorage.getItem('ffl-field-quest-v1')"))
    assert stored["stars"]["1"] == 3
    page.reload()
    expect(page.locator(".fq-star-total")).to_have_text("★ 3 / 36")
    expect(page.locator(".fq-board h2")).to_have_text("Two keys"), "resumes at the first unsolved level"
    assert not page.errors


def test_overflow_level_explains_reduction_and_keyboard_play(browser, live_url):
    page = open_game(browser, live_url, {"stars": {"1": 3, "2": 3, "3": 3}})
    expect(page.locator(".fq-board h2")).to_have_text("Overflow!")
    page.keyboard.press("1")
    expect(page.locator(".fq-log li").first).to_contain_text("overflowed")
    expect(page.locator(".fq-log li").first).to_contain_text("10011")
    expect(page.locator(".fq-result.is-win")).to_be_visible()
    assert not page.errors


def test_hint_undo_and_move_limit(browser, live_url):
    page = open_game(browser, live_url, {"stars": {"1": 3}})
    expect(page.locator(".fq-board h2")).to_have_text("Two keys")
    page.keyboard.press("1")
    page.keyboard.press("1")  # key used twice cancels: back to 0000
    page.keyboard.press("h")
    expect(page.locator(".fq-hint")).to_contain_text("2 moves away")
    page.keyboard.press("u")
    expect(page.locator(".fq-stats")).to_contain_text("Moves 1")
    page.locator(".fq-tools button", has_text="Reset").click()
    for _ in range(4):  # oscillate without solving until the limit (par 2 + 6 = 8)
        page.keyboard.press("1")
        page.keyboard.press("1")
    expect(page.locator(".fq-result.is-lose")).to_contain_text("Out of moves")
    expect(page.locator(".fq-move").first).to_be_disabled()
    assert not page.errors


def test_lightning_round_practice_flow(browser, live_url):
    page = open_game(browser, live_url)
    page.locator("#fq-tab-quiz").click()
    expect(page.locator("#fq-quiz-panel")).to_contain_text("How many can you get in 60 seconds?")
    page.get_by_role("button", name="Practice mode (no timer)").click()
    expect(page.locator(".fq-option").first).to_be_visible()
    assert page.locator(".fq-option").count() >= 2
    page.keyboard.press("1")
    expect(page.locator(".fq-feedback")).to_be_visible()
    expect(page.locator(".fq-option.is-correct")).to_have_count(1)
    page.get_by_role("button", name="Finish practice").click()
    expect(page.locator("#fq-quiz-panel")).to_contain_text("Time's up")
    expect(page.locator("#fq-quiz-panel")).to_contain_text("/ 1 correct")
    assert not page.errors


def test_timed_round_ends_when_leaving_the_page(browser, live_url):
    page = open_game(browser, live_url)
    page.locator("#fq-tab-quiz").click()
    page.get_by_role("button", name="Start (60 s)").click()
    expect(page.locator(".fq-timer")).to_be_visible()
    page.get_by_role("link", name="Calculator", exact=True).click()
    page.get_by_role("link", name="Field Quest", exact=True).click()
    expect(page.locator("#fq-quiz-panel .fq-kicker").first).to_have_text(re.compile("Time's up", re.I))
    assert not page.errors


def test_game_tour_and_guide_link(browser, live_url):
    page = open_game(browser, live_url)
    page.locator("#tutorial-open").click()
    expect(page.locator("#tour-progress")).to_contain_text("Field Quest walkthrough")
    page.locator("#tour-close").click()
    page.locator("#guide-launcher").click()
    page.locator("#guide-input").fill("what is the game")
    page.locator("#guide-input").press("Enter")
    reply = page.locator(".guide-msg-assistant").last
    expect(reply).to_contain_text("Bit Vault")
    expect(reply.get_by_role("button", name="Play Field Quest")).to_be_visible()
    assert not page.errors


def test_game_fits_a_phone(browser, live_url):
    page = open_game(browser, live_url, width=390)
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    grid = page.locator(".fq-level-grid").bounding_box()
    assert grid["height"] < 90, "levels are one compact swipeable row on phones"
    assert not page.errors


# --------------------------------------------------------------------------- #
# Bit Runner                                                                  #
# --------------------------------------------------------------------------- #
def _runner_state(page):
    """Read the robot's value, the gate's target and the XOR key from the page."""
    label = page.locator(".fq-runner-canvas").get_attribute("aria-label")
    current, target = re.findall(r"[01]{4}", label)
    key = re.search(r"⊕ ([01]{4})", page.locator(".fq-runner-move").first.inner_text()).group(1)
    return int(current, 2), int(target, 2), int(key, 2)


def _solve(current, target, key):
    """Shortest list of keys ("1" = XOR key, "2" = × x) turning current into target in GF(2^4)."""
    def step(move, v):
        if move == "1":
            return v ^ key
        v <<= 1
        return v ^ 0x13 if v >> 4 else v
    frontier, seen = [(current, "")], {current}
    while frontier:
        value, path = frontier.pop(0)
        if value == target:
            return path
        for move in "12":
            nxt = step(move, value)
            if nxt not in seen:
                seen.add(nxt)
                frontier.append((nxt, path + move))
    raise AssertionError("unreachable gate")


def test_bit_runner_gate_math(browser, live_url):
    page = open_game(browser, live_url)
    result = page.evaluate("""async () => {
        const { makeGate, runnerMove } = await import('./runner.js');
        const out = { same: 0, plans: new Set(), shift: runnerMove('mulx', 0b1001, 0).value, xor: runnerMove('xor', 0b0101, 0b1001).value };
        for (let i = 0; i < 400; i += 1) {
            const v = 1 + (i % 15), g = makeGate(v, i % 12);
            if (g.target === v) out.same += 1;
            out.plans.add(g.moves);
        }
        out.plans = [...out.plans].sort();
        return out;
    }""")
    assert result["same"] == 0, "every gate needs at least one move"
    assert result["plans"] == [1, 2]
    assert result["shift"] == 0b0001, "1001 × x = 10010, then XOR 10011 gives 0001"
    assert result["xor"] == 0b1100


def test_bit_runner_pass_crash_pause_and_game_over(browser, live_url):
    page = open_game(browser, live_url)
    page.locator("#fq-tab-runner").click()
    expect(page.locator("#fq-runner-panel")).to_be_visible()
    expect(page.locator(".fq-runner-overlay h2")).to_have_text("Run, robot, run!")
    expect(page.locator(".fq-runner-move").first).to_be_disabled()
    page.get_by_role("button", name="Start running").click()

    # Solve the first gate with real field moves; the log explains the math.
    current, target, key = _runner_state(page)
    for move in _solve(current, target, key):
        page.keyboard.press(move)
    expect(page.locator(".fq-runner-log")).to_contain_text("⊕")
    expect(page.locator(".fq-runner-score")).to_contain_text(re.compile(r"Score [1-9]\d*"), timeout=15000)
    expect(page.locator(".fq-runner-hearts")).to_have_text("♥♥♥")

    # Undo restores the value; Space pauses and resumes.
    current, _, _ = _runner_state(page)
    page.keyboard.press("1")
    page.locator(".fq-runner-undo").click()
    assert _runner_state(page)[0] == current
    page.keyboard.press("Space")
    expect(page.locator(".fq-runner-overlay h2")).to_have_text("Paused")
    page.get_by_role("button", name="Resume").click()
    expect(page.locator(".fq-runner-overlay")).to_be_hidden()

    # Doing nothing crashes: a heart is lost and the log names the needed value.
    expect(page.locator(".fq-runner-hearts")).to_have_text("♥♥♡", timeout=15000)
    expect(page.locator(".fq-runner-log")).to_contain_text("Crash! The gate needed")

    # Leaving the tab pauses the run instead of crashing in the background.
    page.locator("#fq-tab-vault").click()
    page.locator("#fq-tab-runner").click()
    expect(page.locator(".fq-runner-overlay h2")).to_have_text("Paused")
    page.get_by_role("button", name="Resume").click()

    # Two more crashes end the run; the best score is saved.
    expect(page.locator(".fq-runner-overlay h2")).to_have_text("Game over", timeout=30000)
    assert int(page.evaluate("localStorage.getItem('ffl-bit-runner-best-v1')")) > 0
    page.get_by_role("button", name="Play again").click()
    expect(page.locator(".fq-runner-hearts")).to_have_text("♥♥♥")
    assert not page.errors


def test_bit_runner_fits_a_phone(browser, live_url):
    page = open_game(browser, live_url, width=360)
    page.locator("#fq-tab-runner").click()
    expect(page.locator(".fq-runner-canvas")).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    page.get_by_role("button", name="Start running").click()
    page.locator(".fq-runner-move").first.click()
    expect(page.locator(".fq-runner-log")).to_contain_text("⊕")
    assert not page.errors
