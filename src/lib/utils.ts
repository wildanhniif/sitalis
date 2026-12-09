import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function downloadText(content: string, filename: string, type = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

/** Ambil ID OpenAlex (mis. W123) dari URL https://openalex.org/W123, atau null bila bukan URL OpenAlex. */
export function openAlexShortId(openAlexId?: string) {
  if (!openAlexId) return null;
  const match = /openalex\.org\/(W\d+)/i.exec(openAlexId) ?? /^(W\d+)$/i.exec(openAlexId.trim());
  return match?.[1] ?? null;
}

/** Tautan karya OpenAlex bila ID valid, atau null bila tidak. */
export function openAlexUrl(openAlexId?: string) {
  const id = openAlexShortId(openAlexId);
  return id ? `https://openalex.org/${id}` : null;
}
