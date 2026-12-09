import { skillSchema, type StoredSkill } from "@/lib/llm/skill";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getCrossrefClient } from "@/lib/crossref/client";
import { getLlmClient } from "@/lib/llm/client";
import { checkReference } from "@/lib/pipeline/check";
import { saveReport } from "@/lib/server/reports";
import { getOpenAlexClient } from "@/lib/openalex/client";
import { getEffectiveConfig } from "@/lib/runtime-config";
import type { CheckResult, Report } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 7_200;

const inputSchema = z.object({
  skill: z.unknown().optional(),
  references: z.array(z.string().trim().min(15).max(30_000)).min(1).max(200),
  title: z.string().trim().max(200).default("Pemeriksaan referensi"),
  source: z.enum(["upload", "paste"]).default("paste"),
});

export async function POST(request: Request) {
  const declared = Number(request.headers.get("content-length") ?? "");
  if (Number.isFinite(declared) && declared > 12_582_912) {
    return Response.json({ error: "Ukuran permintaan terlalu besar. Maksimal 200 referensi, 30.000 karakter per entri." }, { status: 413 });
  }
  let input: z.infer<typeof inputSchema>;
  try {
    input = inputSchema.parse(await request.json());
  } catch {
    return Response.json({ error: "Daftar referensi tidak valid. Periksa entri kosong atau batas 200 referensi." }, { status: 400 });
  }
  let skill: StoredSkill | undefined;
  if (input.skill != null) {
    const parsedSkill = skillSchema.safeParse(input.skill);
    if (!parsedSkill.success) {
      return Response.json({ error: "Profil skill tidak valid." }, { status: 400 });
    }
    skill = parsedSkill.data;
  }
  const config = getEffectiveConfig();
  if (!config.crossrefMailto || !config.llmBaseUrl || !config.llmModel) {
    return Response.json({ error: "Konfigurasi LLM atau CROSSREF_MAILTO belum lengkap. Isi .env atau halaman Pengaturan, atau buka mode demo." }, { status: 503 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: unknown) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      const results: CheckResult[] = [];
      const report: Report = { id: randomUUID(), title: input.title || "Pemeriksaan referensi", createdAt: new Date().toISOString(), source: input.source, results };
      send({ type: "started", total: input.references.length, reportId: report.id });
      try {
        for (let index = 0; index < input.references.length; index++) {
          let result: CheckResult;
          try {
            result = await checkReference(input.references[index], { crossref: getCrossrefClient(), llm: getLlmClient(), openalex: getOpenAlexClient(), skill });
          } catch (error) {
            result = { id: randomUUID(), referenceText: input.references[index], parsed: null, label: "unverified", reason: "Pemeriksaan terhenti karena layanan tidak tersedia.", evidence: error instanceof Error ? error.message : "Kesalahan layanan.", candidates: [], bestCandidate: null, comparatorUsed: false, elapsedMs: 0, tokens: 0 };
          }
          results.push(result);
          send({ type: "result", index, result });
        }
        saveReport(report);
        send({ type: "done", report });
      } catch (error) {
        send({ type: "error", error: error instanceof Error ? error.message : "Pemeriksaan gagal." });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-cache" } });
}
