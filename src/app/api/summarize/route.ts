import { skillSchema, type StoredSkill } from "@/lib/llm/skill";
import { z } from "zod";
import { getCrossrefClient } from "@/lib/crossref/client";
import { getOpenAlexClient } from "@/lib/openalex/client";
import { getLlmClient, LlmResponseError } from "@/lib/llm/client";
import { getEffectiveConfig } from "@/lib/runtime-config";
import { summarizeWork } from "@/lib/llm/summary";

export const runtime = "nodejs";
export const maxDuration = 60;

const inputSchema = z
  .object({
    skill: z.unknown().optional(),
    doi: z.string().trim().max(300).regex(/^10\.\d{4,9}\/\S+$/i, "Format DOI tidak valid.").optional(),
    openAlexId: z.string().trim().max(300).optional(),
  })
  .refine((value) => Boolean(value.doi || value.openAlexId), "DOI atau ID OpenAlex wajib diisi.");

const noStore = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  let doi: string | undefined;
  let openAlexId: string | undefined;
  let skill: StoredSkill | undefined;
  try {
    const input = inputSchema.parse(await request.json());
    doi = input.doi;
    openAlexId = input.openAlexId;
    if (input.skill != null) {
      const parsedSkill = skillSchema.safeParse(input.skill);
      if (!parsedSkill.success) {
        return Response.json({ error: "Profil skill tidak valid." }, { status: 400, headers: noStore });
      }
      skill = parsedSkill.data;
    }
  } catch {
    return Response.json({ error: "DOI atau ID OpenAlex yang diminta tidak valid." }, { status: 400, headers: noStore });
  }

  const config = getEffectiveConfig();
  if (!config.crossrefMailto || !config.llmBaseUrl || !config.llmModel) {
    return Response.json({ error: "Konfigurasi LLM atau CROSSREF_MAILTO belum lengkap." }, { status: 503, headers: noStore });
  }

  try {
    let title: string | null = null;
    let abstractText: string | null = null;
    let source: "crossref" | "openalex" = "crossref";
    if (doi) {
      const work = await getCrossrefClient().getByDoi(doi);
      if (work) {
        title = work.title[0] ?? null;
        if (work.abstract?.trim()) abstractText = work.abstract;
      }
    }
    if (!abstractText) {
      const fallback = await getOpenAlexClient().fetchAbstract({ doi, openAlexId });
      if (fallback) {
        abstractText = fallback.abstract;
        title = title ?? fallback.title;
        source = "openalex";
      }
    }
    if (!abstractText) {
      return Response.json(
        { error: "Abstrak tidak tersedia di Crossref maupun OpenAlex untuk karya ini." },
        { status: 422, headers: noStore },
      );
    }
    const result = await summarizeWork(title, abstractText, getLlmClient(), skill);
    return Response.json({ ...result, source }, { headers: noStore });
  } catch (error) {
    const message = error instanceof LlmResponseError
      ? "LLM tidak mengembalikan ringkasan yang valid. Coba lagi atau gunakan abstrak asli."
      : error instanceof Error
        ? error.message
        : "Ringkasan AI tidak dapat dibuat.";
    return Response.json({ error: message }, { status: 502, headers: noStore });
  }
}
