import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { parseCsv } from "@/lib/csv";
import { labels, type Label } from "@/lib/types";

function verifyDataset(file: string, total: number, perLabel: number) {
  const content = readFileSync(file, "utf8");
  const rows = parseCsv(content);
  const headers = rows[0];
  expect(headers).toEqual(["id", "reference_text", "true_label", "source_type"]);

  const data = rows.slice(1).filter((r) => r.some(Boolean));
  expect(data.length).toBe(total);

  const counts: Record<string, number> = {};
  const ids = new Set<string>();

  for (const r of data) {
    const id = r[0];
    const text = r[1];
    const label = r[2] as Label;
    const sourceType = r[3];

    expect(ids.has(id)).toBe(false);
    ids.add(id);
    expect(text.length).toBeGreaterThan(15);
    expect(labels).toContain(label);
    expect(sourceType).toBeTruthy();

    counts[label] = (counts[label] || 0) + 1;
  }

  for (const label of labels) expect(counts[label]).toBe(perLabel);
}

describe("benchmark_60 dataset integrity", () => {
  it("has valid structure and balanced distribution", () => {
    verifyDataset("data/benchmark_60.csv", 60, 15);
  });
});

describe("benchmark_80 dataset integrity", () => {
  it("has valid structure and balanced distribution", () => {
    verifyDataset("data/benchmark_80.csv", 80, 20);
  });

  it("mencakup sumber Indonesia di luar Crossref", () => {
    const rows = parseCsv(readFileSync("data/benchmark_80.csv", "utf8")).slice(1).filter((r) => r.some(Boolean));
    const texts = rows.map((r) => r[1]);
    expect(texts.some((text) => text.includes("garuda") || text.includes("Jurnal Pengembangan Teknologi Informasi dan Ilmu Komputer"))).toBe(true);
    expect(texts.some((text) => text.includes("neliti.com"))).toBe(true);
    expect(texts.some((text) => text.includes("repository."))).toBe(true);
    expect(rows.some((r) => r[3] === "regulation")).toBe(true);
  });
});

describe("benchmark_200 dataset integrity", () => {
  it("has valid structure and balanced distribution", () => {
    verifyDataset("data/benchmark_200.csv", 200, 50);
  });
});
