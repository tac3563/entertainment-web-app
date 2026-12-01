import { expect, test } from "@playwright/test";

// The core loop without an account: find something, open it, save it, and find it again in My cue.
test("browse, open a title, save it and see it in My cue", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation").getByRole("link", { name: "Browse" }).click();
  await expect(page).toHaveURL(/\/browse/);
  // Browse can show its prefetched grid first and then the fresh one, so let it settle before
  // reading the first card, or the click can land on a different title from the one read.
  await page.waitForLoadState("networkidle");

  const firstCard = page.locator("main article").first();
  const title = (await firstCard.getByRole("heading", { level: 3 }).innerText()).trim();
  await firstCard.getByRole("heading", { level: 3 }).getByRole("link").click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Where to watch" })).toBeVisible();

  await page.getByRole("button", { name: "Add to cue", exact: true }).click();
  await expect(page.getByRole("button", { name: "In your cue" })).toBeVisible();

  await page.getByRole("navigation").getByRole("link", { name: /My cue/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "My cue" })).toBeVisible();
  await expect(page.locator("main").getByRole("heading", { level: 3, name: title })).toBeVisible();
});

test("search finds a title from the header", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("searchbox").fill("fight club");
  await expect(page).toHaveURL(/\/search\?q=fight/);
  await expect(page.locator("main").getByRole("link", { name: "Fight Club", exact: true }).first()).toBeVisible();
});

// Checks what's shown rather than the status code: a title that turns out not to exist inside a
// streamed page is a 200 with the 404 page (and noindex) on its first, uncached visit.
test("unknown titles show the 404 page", async ({ page }) => {
  await page.goto("/movie/999999999");
  await expect(page.getByRole("heading", { level: 1, name: "This page isn't showing" })).toBeVisible();
});
