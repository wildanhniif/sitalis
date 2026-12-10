import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/summarize/route";
import { summarizeWork } from "@/lib/llm/summary";

const mocks = vi.hoisted(() => ({
  getByDoi: vi.fn(),
  fetchAbstract: vi.fn(),
}));

vi.mock("@/lib/crossref/client", () => ({
  getCrossrefClient: () => ({ getByDoi: mocks.getByDoi }),
}));
vi.mock("@/lib/openalex/client", () => ({
  getOpenAlexClient: () => ({ fetchAbstract: mocks.fetchAbstract }),
}));
vi.mock("@/lib/runtime-config", () => ({
  getEffectiveConfig: () => ({ crossrefMailto: "a@b.c", llmBaseUrl: "https://llm.test/v1", llmModel: "m" }),
}));
vi.mock("@/lib/llm/client", () => ({
  getLlmClient: () => ({}),
  LlmResponseError: class LlmResponseError extends Error {},
}));
vi.mock("@/lib/llm/summary", () => ({
  summarizeWork: vi.fn(async () => ({ summary: "Ringkasan.", tokens: 12 })),
}));

const post = (body: unknown) =>
  POST(new Request("http://localhost/api/summarize", { method: "POST", body: JSON.stringify(body) }));

describe("POST /api/summarize", () => {
  beforeEach(() => {
    mocks.getByDoi.mockReset();
    mocks.fetchAbstract.mockReset();
    vi.mocked(summarizeWork).mockClear();
  });

  it("uses the Crossref abstract when available", async () => {
    mocks.getByDoi.mockResolvedValue({ title: ["Judul karya"], abstract: "Abstrak Crossref." });
    const response = await post({ doi: "10.1000/xyz" });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ summary: "Ringkasan.", tokens: 12, source: "crossref" });
    expect(summarizeWork).toHaveBeenCalledWith("Judul karya", "Abstrak Crossref.", expect.anything(), undefined);
  });

  it("falls back to the OpenAlex abstract when Crossref has none", async () => {
    mocks.getByDoi.mockResolvedValue({ title: ["Judul karya"], abstract: "" });
    mocks.fetchAbstract.mockResolvedValue({ title: "Judul OpenAlex", abstract: "Abstrak OpenAlex." });
    const response = await post({ doi: "10.1000/xyz" });
    expect(response.status).toBe(200);
    expect((await response.json()).source).toBe("openalex");
    expect(summarizeWork).toHaveBeenCalledWith("Judul karya", "Abstrak OpenAlex.", expect.anything(), undefined);
  });

  it("summarizes an OpenAlex candidate addressed by its ID", async () => {
    mocks.fetchAbstract.mockResolvedValue({ title: "Judul OpenAlex", abstract: "Abstrak OpenAlex." });
    const response = await post({ openAlexId: "https://openalex.org/W123" });
    expect(response.status).toBe(200);
    expect(mocks.fetchAbstract).toHaveBeenCalledWith({ doi: undefined, openAlexId: "https://openalex.org/W123" });
    expect(summarizeWork).toHaveBeenCalledWith("Judul OpenAlex", "Abstrak OpenAlex.", expect.anything(), undefined);
  });

  it("rejects the request when neither index has the abstract", async () => {
    mocks.getByDoi.mockResolvedValue({ title: ["Judul karya"], abstract: null });
    mocks.fetchAbstract.mockResolvedValue(null);
    const response = await post({ doi: "10.1000/xyz" });
    expect(response.status).toBe(422);
    expect((await response.json()).error).toContain("Crossref maupun OpenAlex");
    expect(summarizeWork).not.toHaveBeenCalled();
  });

  it("requires a DOI or an OpenAlex ID", async () => {
    const response = await post({});
    expect(response.status).toBe(400);
  });
});
