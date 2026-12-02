import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// The headline feature end to end, with two people in two browsers: start a room with no list,
// share it, both say yes to the same title, and both see the match. Needs a database.

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

test("two people start a room, vote, and both see the match", async ({ browser }, testInfo) => {
  // Two separate browsers, each with this project's device (desktop or phone).
  const sam = await (await browser.newContext(testInfo.project.use)).newPage();
  const alex = await (await browser.newContext(testInfo.project.use)).newPage();

  // Sam starts a room from the home page, without saving anything first.
  await sam.goto("/");
  await sam.getByRole("button", { name: "Pick together" }).click();
  await sam.getByLabel("Your name").fill("Sam");
  await sam.getByRole("button", { name: "Start and get the link" }).click();
  await expect(sam).toHaveURL(/\/room\/[\w-]{10}$/);
  await expect(sam.getByRole("heading", { level: 1, name: "Pick together" })).toBeVisible();
  await expect(sam.getByText(/^1 of \d+$/)).toBeVisible();
  await expectNoAxeViolations(sam);

  const first = (await sam.locator("section[aria-label=Vote] h2").innerText()).trim();
  await sam.getByRole("button", { name: "Yes", exact: true }).click();
  await expect(sam.getByText(/^2 of \d+/)).toBeVisible();

  // Alex opens the link, joins with a name, and says yes to the same first title.
  await alex.goto(sam.url());
  await expect(alex.getByRole("heading", { level: 1, name: "Help Sam pick something to watch" })).toBeVisible();
  await expectNoAxeViolations(alex);
  await alex.getByLabel("Your name").fill("Alex");
  await alex.getByRole("button", { name: "Join the vote" }).click();
  await expect(alex.locator("section[aria-label=Vote] h2")).toHaveText(first);
  await alex.getByRole("button", { name: "Yes", exact: true }).click();

  // Alex's vote refreshes their page; Sam's polls every few seconds.
  for (const page of [alex, sam]) {
    await expect(page.getByText("It's a match", { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("region", { name: /^It's a match/ })).toContainText(first);
  }
});
