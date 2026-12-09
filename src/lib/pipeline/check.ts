import type { StoredSkill } from "@/lib/llm/skill";
import { randomUUID } from "node:crypto";
import type { CrossrefClient } from "@/lib/crossref/client";
import type { OpenAlexClient, MappedOpenAlexWork } from "@/lib/openalex/client";
import { LlmResponseError, type LlmClient } from "@/lib/llm/client";
import { compareWorks, parseReference } from "@/lib/llm/parser";
import { isWrongDoi, matchCandidate } from "@/lib/matching/matcher";
import { matchingConfig } from "@/lib/config";
import type { Candidate, CheckResult, CrossrefWork, ParsedReference } from "@/lib/types";
import { foundLabel, notFoundLabel } from "./label";
import { detectIndonesianSource } from "./indonesian-sources";

type OriginatedWork = { work: CrossrefWork; source: "crossref" | "openalex"; openAlexId?: string };

function mergeCandidates(entry: ParsedReference, works: OriginatedWork[]): Candidate[] {
  const seen = new Set<string>();
  const unique: OriginatedWork[] = [];
  for (const item of works) {
    const key = item.source === "openalex" && !item.work.DOI.startsWith("10.") ? item.openAlexId ?? item.work.DOI : `doi:${item.work.DOI.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }
  return unique.map((item) => matchCandidate(entry, item.work, { source: item.source, openAlexId: item.openAlexId })).sort((a, b) => b.score - a.score);
}

type Dependencies = { crossref: CrossrefClient; llm: LlmClient; skill?: StoredSkill; openalex?: OpenAlexClient };

export async function checkReference(referenceText: string, dependencies: Dependencies, id: string = randomUUID()): Promise<CheckResult> {
  const started = Date.now();
  let tokens = 0;
  const base = { id, referenceText, candidates: [], comparatorUsed: false, elapsedMs: 0, tokens: 0 };
  const finish = (result: Omit<CheckResult, "elapsedMs" | "tokens">): CheckResult => ({ ...result, elapsedMs: Date.now() - started, tokens });
  const parsedOutcome = await parseReference(referenceText, dependencies.llm, dependencies.skill);
  tokens += parsedOutcome.tokens;
  if (!parsedOutcome.parsed) {
    return finish({ ...base, parsed: null, parseError: parsedOutcome.error, label: "unverified", reason: "Referensi gagal diubah menjadi metadata terstruktur.", evidence: parsedOutcome.error ?? "Respons LLM tidak valid.", bestCandidate: null });
  }
  const entry = parsedOutcome.parsed;
  let candidates: Candidate[] = [];
  let best: Candidate | null = null;
  let evidence = "";
  let unregisteredDoi = false;
  let plausiblyReal = false;

  if (entry.doi) {
    const directWork = await dependencies.crossref.getByDoi(entry.doi);
    if (directWork) {
      const [direct] = [matchCandidate(entry, directWork, { source: "crossref" })];
      if (!isWrongDoi(direct, entry)) {
        const label = foundLabel(direct);
        return finish({ ...base, parsed: entry, label, reason: label === "valid" ? "DOI terdaftar dan metadata yang tersedia cocok." : "Karya ditemukan melalui DOI, tetapi ada metadata yang berbeda.", evidence: `DOI ${directWork.DOI} ditemukan di Crossref. Skor ${direct.score.toFixed(2)}.`, candidates: [direct], bestCandidate: direct });
      }
      evidence = `DOI ${entry.doi} terdaftar untuk karya lain (${directWork.DOI}); pencarian berdasarkan teks dilanjutkan. `;
    } else {
      const agency = await dependencies.crossref.getAgency(entry.doi);
      if (agency && agency.id.toLowerCase() !== "crossref") {
        const indoMatch = detectIndonesianSource({
          referenceText,
          title: entry.title,
          container: entry.container,
          url: entry.url,
          sourceType: entry.source_type,
        });
        return finish({ ...base, indonesianSource: indoMatch.isIndonesian ? indoMatch : undefined, parsed: entry, label: "unverified", reason: `DOI terdaftar di ${agency.label}, di luar cakupan pemeriksaan Crossref.`, evidence: `Agency DOI: ${agency.label} (${agency.id}).`, candidates: [], bestCandidate: null });
      }
      unregisteredDoi = true;
      evidence = `DOI ${entry.doi} tidak ditemukan di Crossref maupun agency DOI. `;
    }
  }

  const works: CrossrefWork[] = await dependencies.crossref.search(referenceText);
  candidates = mergeCandidates(entry, works.map((work) => ({ work, source: "crossref" as const })));
  best = candidates[0] ?? null;
  const highThreshold = entry.source_type === "preprint" || entry.source_type === "web" ? matchingConfig.thresholds.highLenient : matchingConfig.thresholds.high;
  let found = Boolean(best && best.score >= highThreshold);
  // Fallback OpenAlex: hanya ketika Crossref tidak menemukan kandidat yang memadai.
  if (!found && dependencies.openalex) {
    const openalexWorks = await dependencies.openalex.search(referenceText).catch(() => [] as MappedOpenAlexWork[]);
    if (openalexWorks.length) {
      const mergedWorks: OriginatedWork[] = [
        ...works.map((work) => ({ work, source: "crossref" as const })),
        ...openalexWorks.map((mapped: MappedOpenAlexWork) => ({ work: mapped.work, source: "openalex" as const, openAlexId: mapped.openAlexId })),
      ];
      candidates = mergeCandidates(entry, mergedWorks);
      best = candidates[0] ?? null;
      found = Boolean(best && best.score >= highThreshold);
    }
  }
  const ambiguous = Boolean(best && best.score >= matchingConfig.thresholds.low && !found);

  if (ambiguous && best) {
    try {
      const comparison = await compareWorks(entry, best.work, dependencies.llm, dependencies.skill);
      tokens += comparison.tokens;
      found = comparison.same_work;
      plausiblyReal = !found && comparison.plausibly_real;
      evidence += `Pembanding LLM: ${comparison.reason} `;
    } catch (error) {
      if (error instanceof LlmResponseError) tokens += error.tokens;
      return finish({ ...base, parsed: entry, label: "unverified", reason: "Kandidat ambigu dan pembanding LLM tidak tersedia; perlu pemeriksaan manual.", evidence: `${evidence}Skor kandidat terbaik ${best.score.toFixed(2)}.`, candidates, bestCandidate: best, comparatorUsed: true });
    }
  }

  if (found && best) {
    const label = foundLabel(best);
    return finish({ ...base, parsed: entry, label, reason: label === "valid" ? "Karya ditemukan dan metadata yang tersedia cocok." : "Karya ditemukan, tetapi satu atau lebih metadata berbeda.", evidence: `${evidence}Kandidat ${best.source === "openalex" ? "OpenAlex tanpa DOI Crossref" : `Crossref ${best.work.DOI}`} dengan skor ${best.score.toFixed(2)}.`, candidates, bestCandidate: best, comparatorUsed: ambiguous });
  }

  const indoMatch = detectIndonesianSource({
    referenceText,
    title: entry.title,
    container: entry.container,
    url: entry.url,
    sourceType: entry.source_type,
  });

  const baseWithIndo = {
    ...base,
    indonesianSource: indoMatch.isIndonesian ? indoMatch : undefined,
  };

  const label = plausiblyReal ? "unverified" : notFoundLabel(entry.source_type, unregisteredDoi);
  let reason = plausiblyReal
    ? "Pembanding menilai sitasi merujuk karya nyata yang tidak terindeks Crossref, sehingga tidak dapat diverifikasi lebih lanjut."
    : label === "suspected"
      ? "Tidak ditemukan karya yang cukup cocok di Crossref. Ini dugaan, bukan bukti halusinasi."
      : "Tidak ditemukan di indeks yang dipakai; jenis sumber ini memang tidak selalu terindeks.";

  if (indoMatch.isIndonesian && label === "unverified" && indoMatch.notes) {
    reason = `${reason} ${indoMatch.notes}`;
  }

  return finish({ ...baseWithIndo, parsed: entry, label, reason, evidence: `${evidence}${best ? `Skor kandidat terbaik ${best.score.toFixed(2)}.` : "Crossref tidak mengembalikan kandidat."}`, candidates, bestCandidate: best, comparatorUsed: ambiguous });
}
