import { describe, expect, it } from "vitest";
import { detailsSchema, pageSchema } from "@/lib/tmdb-schemas";

describe("TMDb response checks", () => {
  it("drops a malformed result instead of failing the page", () => {
    const page = pageSchema.parse({
      results: [{ id: 550, title: "Fight Club" }, { title: "No id" }, { id: "1396" }, { id: 1396, name: "Breaking Bad" }],
    });
    expect(page.results.map((r) => r.id)).toEqual([550, 1396]);
  });

  it("strips fields it doesn't use", () => {
    const page = pageSchema.parse({ results: [{ id: 1, title: "A", budget: 9 }] });
    expect(page.results[0]).not.toHaveProperty("budget");
  });

  it("treats a broken watch providers block as none, keeping the rest of the title", () => {
    const details = detailsSchema.parse({ id: 550, title: "Fight Club", "watch/providers": { results: "oops" } });
    expect(details.title).toBe("Fight Club");
    expect(details["watch/providers"]).toEqual({ results: {} });
  });

  it("still fails when the title itself is unusable", () => {
    expect(() => detailsSchema.parse({ title: "No id" })).toThrow();
  });
});
