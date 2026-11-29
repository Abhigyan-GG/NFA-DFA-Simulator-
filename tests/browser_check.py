"""Optional browser acceptance check. Run from any directory with Playwright and Chrome."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]


def check_browser(page, capture):
    page.goto((ROOT / "index.html").as_uri())
    result = page.locator("#verdict")
    examples = page.locator("#example")
    word = page.get_by_label("Input string")
    run = page.get_by_role("button", name="Run test")
    convert = page.get_by_role("button", name="Convert to DFA")

    for preset, value, expected in [
        ("0", "101", "Accepted"), ("0", "010", "Rejected"), ("0", "", "Rejected"),
        ("1", "a", "Accepted"), ("1", "ab", "Rejected"), ("1", "b", "Rejected"),
        ("2", "", "Accepted"), ("2", "1", "Rejected"), ("2", "11", "Accepted"),
    ]:
        examples.select_option(preset)
        word.fill(value)
        run.click()
        expect(result.locator("strong")).to_have_text(expected)
        expect(result.locator("span")).to_have_text(f"NFA {expected.lower()} · DFA {expected.lower()}")
        print(f"{preset} | {value or '(empty)'} | expected {expected} | actual {result.locator('strong').inner_text()}")

    examples.select_option("0")
    for _ in range(3):
        page.locator("#next").click()
    expect(page.locator("#step-count")).to_have_text("4 / 6")
    expect(page.locator("#step")).to_contain_text("{ q0 } ∪ { q2 } = { q0, q2 }")
    if capture:
        page.locator(".intro").scroll_into_view_if_needed()
        page.screenshot(path=ROOT / "docs" / "workspace.png", full_page=True)
    page.locator("#trace-details summary").click()
    expect(page.locator("#trace tbody tr")).to_have_count(4)
    expect(page.locator("#trace tbody tr").last).to_contain_text("D2")
    if capture:
        page.locator(".tester").screenshot(path=ROOT / "docs" / "string-trace.png")
    page.locator("#prev").click()
    expect(page.locator("#step-count")).to_have_text("3 / 6")
    word.fill("02")
    run.click()
    expect(result).to_contain_text("position 2 is outside the alphabet")

    # Replace the entire spec through the same inputs used in the live demonstration.
    for name, value in [("States", "s, f"), ("Alphabet", "x"), ("Start state", "s"), ("Accepting states", "f")]:
        page.get_by_label(name, exact=True).fill(value)
    expect(page.locator("#pending")).to_be_visible()
    expect(page.locator(".results")).to_be_hidden()
    transition = page.get_by_label("Destinations from s on x")
    transition.fill("typo")
    convert.click()
    expect(page.locator("#edit-status")).to_contain_text("Unknown destination")
    transition.fill("f")
    convert.click()
    expect(page.locator("#state-count")).to_have_text("3 states")
    word.fill("x")
    run.click()
    expect(result.locator("strong")).to_have_text("Accepted")
    page.set_viewport_size({"width": 390, "height": 844})
    examples.select_option("0")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    expect(page.locator("#state-count")).to_have_text("3 states")
    print("Browser checks passed: examples, trace, step navigation, diagnostics, custom input and mobile width.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--capture", action="store_true", help="Refresh report figures and print the report PDF")
    options = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome", headless=True)
        page = browser.new_page(viewport={"width": 1200, "height": 900}, device_scale_factor=1)
        page.set_default_timeout(7000)
        check_browser(page, options.capture)
        if options.capture:
            page.goto((ROOT / "docs" / "report.html").as_uri())
            assert page.evaluate("Array.from(document.images).every(i => i.complete && i.naturalWidth > 0)")
            page.pdf(path=ROOT / "docs" / "CSET302-Simulator-Report.pdf", print_background=True,
                     prefer_css_page_size=True, display_header_footer=False)
        browser.close()
