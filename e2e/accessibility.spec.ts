import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// WCAG 2.1 A and AA checks on the main pages. Images are left out of the colour checks: text over
// a photo is checked against the photo's average colour, which isn't what a person sees through the
// gradient overlays.
const PAGES = ["/", "/browse", "/movie/550", "/tv/1396", "/person/525", "/search?q=nolan", "/pick?mood=light", "/watchlist", "/services", "/rooms", "/list?l=Tom:movie-550,tv-1396"];

for (const path of PAGES) {
  test(`${path} has no accessibility violations`, async ({ page }) => {
    await page.goto(path, { waitUntil: "networkidle" });
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const summary = results.violations.map((v) => `${v.id} (${v.impact}): ${v.help} — ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(", ")}`);
    expect(summary).toEqual([]);
  });
}
