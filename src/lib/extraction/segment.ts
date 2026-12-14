const headingPattern = /^\s*(?:daftar\s+(?:pustaka|referensi)|(?:R\s?E\s?F\s?E\s?R\s?E\s?N\s?S\s?I)|(?:R\s?E\s?F\s?E\s?R\s?E\s?N\s?C\s?E\s?S)|(?:B\s?I\s?B\s?L\s?I\s?O\s?G\s?R\s?A\s?P\s?H\s?Y))\s*:?\s*$/i;
const appendixPattern = /^\s*(lampiran|appendix|appendices)\b/i;
const numberingPattern = /^(?:\[\d+\]|\d{1,2}[.)]?)\s+/;
const numberedStartPattern = /^\s*(?:\[\d+\]|\d{1,3}[.)]?)\s+\S/;

const tableHeaderWords = ["no", "nomor", "format", "sitasi", "referensi", "status", "catatan", "keterangan", "doi", "judul", "tahun"];
const statusTailPattern = /\s*(?:[.;,]\s*)?(?:status\s*[:=]?\s*)?(?:tidak\s+aktif|aktif|terverifikasi|tidak\s+terverifikasi|belum\s+diverifikasi|valid)\s*(?:\(([^()]*)\))?\s*[.;,]?\s*$/iu;

export function extractBibliography(text: string, requireHeading = false): string {
  const lines = text.replace(/\r/g, "").split("\n");
  let start = -1;
  for (let index = 0; index < lines.length; index++) {
    if (headingPattern.test(lines[index])) start = index + 1;
  }
  if (start < 0) {
    if (requireHeading) throw new Error("Bagian Daftar Pustaka tidak ditemukan. Tempel daftar pustaka secara manual.");
    return text.trim();
  }
  const end = lines.slice(start).findIndex((line) => appendixPattern.test(line));
  const section = lines.slice(start, end < 0 ? undefined : start + end).join("\n").trim();
  if (!section) throw new Error("Bagian Daftar Pustaka kosong. Tempel referensi secara manual.");
  return section;
}

function cleanLines(text: string) {
  return text
    .replace(/\r/g, "")
    .replace(/-\n(?=[a-z])/g, "")
    .split("\n")
    .map((line) => line.trim());
}

/** Baris judul kolom hasil salin tabel (mis. "No | Format Sitasi | Status | DOI/Catatan"). */
function isTableHeader(line: string) {
  const value = line.trim();
  if (!value || value.length > 160) return false;
  if (/\d{4}/.test(value)) return false;
  const hits = tableHeaderWords.filter((word) => new RegExp(`(^|[^\\p{L}])${word}([^\\p{L}]|$)`, "iu").test(value));
  return hits.length >= 3;
}

function looksLikeReferenceStart(line: string, nextLine?: string): boolean {
  const head = line.slice(0, 160);
  const next = (nextLine ?? "").slice(0, 80);
  const hasYear = /(?:\(\s*(?:\d{4}[a-z]?|n\.d\.)\s*\)|\b\d{4}[a-z]?\b)/.test(head) || /\b\d{4}[a-z]?\b/.test(next);
  const hasUrl = /https?:\/\/|www\./i.test(head);
  // Baris daftar nama yang berakhir koma/"and"/"&" biasanya berlanjut ke baris berikutnya
  const endsOpen = /(?:,|&|and)\s*$/u.test(line) && line.length < 120;
  if (line.length < 30 && !endsOpen) return false;
  if (!hasYear && !hasUrl) return false;
  // Pola nama pengarang: "Nama, A." atau "Nama, A., & B." atau "Nama." / "Nama et al." diikuti tahun.
  return /^\s*[A-ZÀ-Þ][\p{L}'’-]+(?:\s*,\s*(?:&\s*)?[A-ZÀ-Þ][\p{L}'’-]+){0,3},\s+[A-Z]\./u.test(line) ||
    /^\s*[A-ZÀ-Þ][\p{L}'’-]+(?:\s+[A-ZÀ-Þ][\p{L}'’-]+){1,3}\.\s+\(/u.test(line) ||
    /^\s*[A-ZÀ-Þ][\p{L}'’-]+\.\s+(?:\(|\d{4})/u.test(line) ||
    /^\s*[A-ZÀ-Þ][\p{L}'’-]+\set\sal\.?\s+\d{4}/u.test(line) ||
    /^\s*[A-ZÀ-Þ][\p{L}'’-]+\s+[A-ZÀ-Þ][\p{L}'’-]+(?:\s+[A-ZÀ-Þ][\p{L}'’-]+){0,3}\.\s*(?:\d{4}|$)/u.test(line) ||
    /^\s*www\./i.test(line);
}

function endsWithOpenAuthor(line: string) {
  return /(?:,|&|and)\s*$/u.test(line) && line.length < 120;
}

function beginsReference(line: string) {
  return numberingPattern.test(line) ||
    (/^[A-ZÀ-Þ][\p{L}'’-]+(?:,\s+(?:[A-Z]\.?|[A-Z][\p{L}'’-]+))?(?:\s+(?:&|dan|and)\s+[A-ZÀ-Þ][\p{L}'’-]+|(?:,\s*[A-ZÀ-Þ][\p{L}'’-]+)+)*[,.\s]*\(?\d{4}[a-z]?\)?/u.test(line) && line.length < 240 && !/^\s*[A-ZÀ-Þ][\p{L}'’-]+(?:\s*,\s*[A-ZÀ-Þ][\p{L}'’-]+)*\s*,\s*\d{4}/u.test(line) && !/^\s*[A-ZÀ-Þ][\p{L}'’-]+[\s,]+(?:\d{4}|[A-Z][a-z]{2,8}\.?\s+\d{4})/u.test(line));
}

function stripNumbering(value: string) {
  let result = value.trim();
  for (let guard = 0; guard < 3 && numberingPattern.test(result); guard++) {
    result = result.replace(numberingPattern, "").trim();
  }
  return result;
}

/**
 * Kolom "Status"/"Catatan" hasil salin tabel ikut terbawa ke dalam entri.
 * DOI yang berada di dalam kurung tetap dipertahankan karena berguna untuk pencarian.
 */
function stripStatusTail(value: string) {
  let result = value.trim();
  for (let guard = 0; guard < 4; guard++) {
    const match = result.match(statusTailPattern);
    if (!match || match.index === undefined) break;
    const doi = match[1]?.match(/10\.\d{4,9}\/[^\s,;)\]]+/i)?.[0]?.replace(/[.,;]+$/, "");
    const head = result.slice(0, match.index).replace(/[\s,;.]+$/u, "").trim();
    const alreadyHasDoi = doi ? head.toLowerCase().includes(doi.toLowerCase()) : false;
    result = doi && !alreadyHasDoi ? `${head} ${doi}` : head;
  }
  return result;
}

/** Deteksi hasil salin tabel: ada baris judul kolom, atau banyak entri berkolom status. */
function looksLikeTable(lines: string[]) {
  if (lines.some((line) => isTableHeader(line))) return true;
  return lines.filter((line) => /\s(?:aktif|tidak\s+aktif)\s*\(/iu.test(line)).length >= 2;
}

export function splitReferences(section: string): string[] {
  const allLines = cleanLines(section);
  const tableMode = looksLikeTable(allLines);
  const lines = allLines.filter((line) => !isTableHeader(line));
  const references: string[] = [];
  let current = "";
  let blankLines = 0;

  const flush = () => {
    let cleaned = stripNumbering(current.replace(/\s+/g, " ").trim());
    if (tableMode) cleaned = stripStatusTail(cleaned);
    cleaned = cleaned.replace(/\s{2,}/g, " ").replace(/[\s,;]+$/u, "").trim();
    if (cleaned.length >= 15) references.push(cleaned);
    current = "";
  };

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (!line) {
      blankLines++;
      if (current && blankLines === 1) flush();
      continue;
    }
    const prev = index > 0 ? lines[index - 1] : "";
    const isLastAuthor = endsWithOpenAuthor(prev) && /^\s*[A-ZÀ-Þ][\p{L}'’-]+,\s+[A-Z]\.\s*\d{4}/u.test(line);
    if (!isLastAuthor && (beginsReference(line) || (!tableMode && looksLikeReferenceStart(line, lines[index + 1]))) && current) flush();
    current += `${current ? " " : ""}${line}`;
    blankLines = 0;
  }
  flush();
  return references.filter((ref) => !/Downloaded from \S+ by .*(Wiley Online Library|Elsevier|Springer|Taylor & Francis|SAGE|IEEE|ACM)/i.test(ref));
}

/**
 * Pemisahan heuristik dianggap meragukan bila teks panjang tetapi hanya menghasilkan
 * sedikit entri, satu entri terlalu panjang, atau jumlah penomoran jauh melebihi entri.
 */
export function needsAiSegmentation(section: string, references: string[]): boolean {
  const trimmed = section.trim();
  if (trimmed.length < 60) return false;
  if (!references.length) return trimmed.length > 120;
  if (references.length <= 2 && trimmed.length > 500) return true;
  if (references.some((item) => item.length > 1200)) return true;
  const numbered = trimmed.split("\n").filter((line) => numberedStartPattern.test(line)).length;
  if (numbered >= 3 && references.length * 2 <= numbered) return true;
  const inlineNumbering = (trimmed.match(/(?:^|\s)(?:\[\d+\]|\d{1,3}[.)]?)\s+\p{Lu}/gu) ?? []).length;
  if (references.length <= 2 && inlineNumbering >= 3) return true;
  // Baris teks yang berakhir koma/"and"/"&" adalah indikasi entri terpotong salah.
  const rawLines = trimmed.split("\n").map((line) => line.trim()).filter(Boolean);
  const openEnded = rawLines.filter((line) => /(?:,|&|and)\s*$/u.test(line) && line.length < 200).length;
  if (openEnded >= 1 && references.length >= 2) return true;
  // Entri yang jauh lebih pendek dari median kemungkinan fragmen baris lanjutan.
  if (references.length >= 5) {
    const lengths = references.map((item) => item.length).sort((a, b) => a - b);
    const median = lengths[Math.floor(lengths.length / 2)];
    const short = lengths.filter((len) => len < median * 0.35).length;
    if (short >= 1 && short / references.length <= 0.3) return true;
  }
  return false;
}
