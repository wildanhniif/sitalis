import { z } from "zod";
import type { Label } from "./types";

const metricSchema = z.object({ precision: z.number(), recall: z.number(), f1: z.number(), support: z.number() });
const squareSchema = z.record(z.string(), z.number());
const rowSchema = z.record(z.string(), squareSchema);
const fractionSchema = z.object({ value: z.number(), falsePositives: z.number(), denominator: z.number() });

export const benchmarkRunSchema = z.object({
  generatedAt: z.string().min(1),
  referenceCount: z.number().int().min(0),
  perLabel: z.record(z.string(), metricSchema),
  macroF1: z.number().min(0).max(1),
  confusionMatrix: rowSchema,
  falsePositiveRateRealNonDoi: fractionSchema,
  totalElapsedMs: z.number().min(0),
  totalTokens: z.number().min(0),
  averageTimeMsPerReference: z.number().min(0),
  averageTokensPerReference: z.number().min(0),
  model: z.string().default("Tidak diketahui"),
  llmBaseUrl: z.string().default("Tidak diketahui"),
  datasetFile: z.string().default("Tidak diketahui"),
  labelCounts: z.record(z.string(), z.number()).default({}),
  comparatorUsedCount: z.number().min(0).default(0),
  comparatorUsedPercentage: z.number().min(0).default(0),
});

export type BenchmarkRun = z.infer<typeof benchmarkRunSchema> & { id: string; importedAt: string; isDemo: boolean };


/** Memvalidasi dan menormalkan isi metrics.json menjadi run benchmark. Field metadata lama yang absen diisi nilai default. */
export function parseMetricsJson(text: string): Omit<BenchmarkRun, "id" | "importedAt" | "isDemo"> {
  return benchmarkRunSchema.parse(JSON.parse(text));
}


/** Metrik utama yang disorot pada tabel perbandingan beserta arah terbaiknya. */
export const comparisonMetrics = [
  { key: "macroF1", label: "Macro-F1", higherIsBetter: true },
  { key: "f1Valid", label: "F1 Valid", higherIsBetter: true },
  { key: "f1Partial", label: "F1 Sebagian", higherIsBetter: true },
  { key: "f1Suspected", label: "F1 Diduga", higherIsBetter: true },
  { key: "f1Unverified", label: "F1 Unverified", higherIsBetter: true },
  { key: "averageTokensPerReference", label: "Rata-rata Token", higherIsBetter: false },
  { key: "averageTimeMsPerReference", label: "Rata-rata Waktu", higherIsBetter: false },
  { key: "comparatorUsedPercentage", label: "% Pembanding", higherIsBetter: false },
] as const;

export type ComparisonMetricKey = (typeof comparisonMetrics)[number]["key"];

function metricValue(run: BenchmarkRun, key: ComparisonMetricKey): number {
  if (key === "macroF1") return run.macroF1;
  if (key === "f1Valid") return run.perLabel?.valid?.f1 ?? 0;
  if (key === "f1Partial") return run.perLabel?.partial?.f1 ?? 0;
  if (key === "f1Suspected") return run.perLabel?.suspected?.f1 ?? 0;
  if (key === "f1Unverified") return run.perLabel?.unverified?.f1 ?? 0;
  return run[key];
}

/**
 * Menghitung run terbaik tiap metrik utama untuk disorot.
 * Run demo (isDemo) tidak pernah disorot agar data contoh tidak tampak sebagai hasil evaluasi nyata.
 * Mengembalikan map key metrik ke set id run terbaik (seri jika seri).
 */
export function computeBestRuns(runs: BenchmarkRun[]): Record<ComparisonMetricKey, Set<string>> {
  const result = {} as Record<ComparisonMetricKey, Set<string>>;
  const realRuns = runs.filter((run) => !run.isDemo);
  for (const metric of comparisonMetrics) {
    const values = realRuns.map((run) => metricValue(run, metric.key));
    if (!values.length) { result[metric.key] = new Set(); continue; }
    const best = metric.higherIsBetter ? Math.max(...values) : Math.min(...values);
    result[metric.key] = new Set(realRuns.filter((run) => metricValue(run, metric.key) === best).map((run) => run.id));
  }
  return result;
}

export function labelCount(run: BenchmarkRun, label: Label): number {
  return run.labelCounts?.[label] ?? 0;
}
