import { describe, expect, it } from "vitest";
import { jaroWinklerSimilarity, levenshteinSimilarity, normalizeText, surname, titleSimilarity } from "@/lib/matching/similarity";
import { matchCandidate } from "@/lib/matching/matcher";
import { parsedReferenceSchema } from "@/lib/types";

describe("metadata similarity", () => {
  it("normalizes case, accents, and punctuation", () => {
    expect(normalizeText("Analisis: Café!")).toBe("analisis cafe");
    expect(levenshteinSimilarity("Analisis Sistem", "analisis sistem")).toBe(1);
    expect(jaroWinklerSimilarity("Santoso", "Santosa")).toBeGreaterThan(0.9);
  });

  it("parses surname with et al., suffixes, and last-first order", () => {
    expect(surname("Fengli Zhang et al.")).toBe("zhang");
    expect(surname("John Smith Jr.")).toBe("smith");
    expect(surname("van der Berg, Johannes")).toBe("berg");
    expect(surname("Santoso, Andi")).toBe("santoso");
  });

  it("scores a different article with a shared prefix far below a true match", () => {
    const entry = "A Machine Learning-based Approach for Automated Vulnerability Remediation Analysis";
    const wrong = "A Machine Learning Approach to Classify Security Patches into Vulnerability Types";
    expect(titleSimilarity(entry, wrong)).toBeLessThan(0.6);
    expect(titleSimilarity(entry, entry)).toBe(1);
    expect(titleSimilarity("A Survey on Hallucination in Large Language Models", "A Survey of Hallucinations in Large Language Models")).toBeGreaterThan(0.9);
  });

  it("scores exact metadata above a different title", () => {
    const entry = parsedReferenceSchema.parse({ authors: ["Santoso, Andi"], year: 2023, title: "A valid title", container: "Journal of Testing", source_type: "journal" });
    const work = { DOI: "10.1/a", title: ["A valid title"], author: [{ family: "Santoso" }], issued: { "date-parts": [[2023]] }, "container-title": ["Journal of Testing"], type: "journal-article" };
    const different = { ...work, title: ["Completely unrelated research on marine biology"] };
    expect(matchCandidate(entry, work).score).toBeCloseTo(1, 10);
    expect(matchCandidate(entry, work).differences).toHaveLength(0);
    expect(matchCandidate(entry, different).score).toBeLessThan(0.82);
    expect(matchCandidate(entry, different).score).toBeLessThan(matchCandidate(entry, work).score);
    expect(titleSimilarity(entry.title, work.title[0])).toBe(1);
  });
});
