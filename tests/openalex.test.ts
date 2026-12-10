import { describe, expect, it, vi } from "vitest";
import { OpenAlexClient } from "@/lib/openalex/client";

describe("OpenAlex abstract fallback", () => {
  it("reconstructs the abstract when queried by DOI", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      title: "A study",
      abstract_inverted_index: { "Reliable": [0], "citation": [1], "testing": [2] },
    })));
    const client = new OpenAlexClient({ email: "a@b.c", fetcher: fetcher as never, retries: 0 });
    const result = await client.fetchAbstract({ doi: "10.1038/nature14236" });
    expect(result).toEqual({ title: "A study", abstract: "Reliable citation testing" });
    expect(String(fetcher.mock.calls[0][0])).toContain("doi.org/10.1038/nature14236");
  });

  it("accepts a full OpenAlex URL and returns null without an abstract", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ title: null, abstract_inverted_index: null })));
    const client = new OpenAlexClient({ email: "a@b.c", fetcher: fetcher as never, retries: 0 });
    expect(await client.fetchAbstract({ openAlexId: "https://openalex.org/W123" })).toBeNull();
    expect(String(fetcher.mock.calls[0][0])).toContain("/works/W123");
  });

  it("returns null when OpenAlex fails", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response("boom", { status: 503 }));
    const client = new OpenAlexClient({ email: "a@b.c", fetcher: fetcher as never, retries: 0, sleep: async () => {} });
    expect(await client.fetchAbstract({ openAlexId: "W123" })).toBeNull();
  });
});
