const headingPattern = /^\s*(?:daftar\s+(?:pustaka|referensi)|(?:R\s?E\s?F\s?E\s?R\s?E\s?N\s?S\s?I)|(?:R\s?E\s?F\s?E\s?R\s?E\s?N\s?C\s?E\s?S)|(?:B\s?I\s?B\s?L\s?I\s?O\s?G\s?R\s?A\s?P\s?H\s?Y))\s*:?\s*$/i;
const appendixPattern = /^\s*(?:lampiran|appendix|appendices)\b|^\s*[A-H]\s+[A-Z][A-Za-z ]{8,}$|^\s*(?:biodata(?:\s+penulis)?|riwayat\s+hidup(?:\s+penulis)?|profil\s+penulis)\s*$/i;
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
  const section = lines.slice(start, end < 0 ? undefined : start + end)
    // Sub-kategori daftar pustaka ("A. Buku", "B. Jurnal", "C. Internet") bukan entri.
    .filter((line) => !/^\s*[A-H]\.\s+(?:Buku|Jurnal|Internet|Website|Prosiding|Artikel|Bahan|Majalah|Koran|Dokumen|Lainnya|Other|Books|Journals|Articles|Websites|Web|News|Reports|Thesis|Paper)\s*$/u.test(line))
    .join("\n").trim();
  if (!section) throw new Error("Bagian Daftar Pustaka kosong. Tempel referensi secara manual.");
  return section;
}

function cleanLines(text: string) {
  return text
    .replace(/\r/g, "")
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "")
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

function looksLikeReferenceStart(line: string, nextLine?: string, nextLine2?: string, prevLine?: string): boolean {
  const head = line.slice(0, 160);
  const next = (nextLine ?? "").slice(0, 80);
  const next2 = (nextLine2 ?? "").slice(0, 80);
  const hasYear = /(?:\(\s*(?:\d{4}[a-z]?|n\.d\.)\s*\)|\b\d{4}[a-z]?\b)/.test(head) || /\b\d{4}[a-z]?\b/.test(next) || /\b\d{4}[a-z]?\b/.test(next2);
  const hasUrl = /https?:\/\/|www\./i.test(head);
  // Baris daftar nama yang berakhir koma/"and"/"&" biasanya berlanjut ke baris berikutnya
  const endsOpen = /(?:,|&|and)\s*$/u.test(line) && line.length < 120;
  // Baris penulis IEEE terpotong ("C. Sianturi and S.") pendek tapi sah sebagai awal entri.
  const shortIeee = /^\s*[A-Z]\.\s*[A-Z]?\.?\s+[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:and|&)(?:\s+[A-Z]\.\s*[A-Z]?\.?\s*(?:[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)?)?)?\s*,?$/u.test(line);
  // Baris Vancouver ("SupratmanYA. Judul") juga pendek tapi sah.
  const shortVancouver = /^\s*[A-Z][a-z]+[A-Z]{1,3}\.\s*[A-ZÀ-Þ]/u.test(line);
  // Baris penulis APA pendek ("Sianturi, Nasari.") juga sah.
  const shortAuthors = /^\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,2}\s*,\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,2}(?:\s*,\s*(?:and\s+|&\s*)?[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,2}){0,2}\s*\.\s*$/u.test(line);
  if (line.length < 30 && !endsOpen && !shortIeee && !shortVancouver && !shortAuthors) return false;
  // Daftar pengarang panjang (4+ nama) hampir pasti awal entri, tahun bisa 4+ baris di bawah.
  const NAME = "[A-ZÀ-Þ][\\p{L}\\p{M}\\p{Sk}'’-]+(?:\\s+(?:[A-Z]\\.?|[A-ZÀ-Þ][\\p{L}\\p{M}\\p{Sk}'’-]+)){0,2}";
  if (new RegExp("^\\s*" + NAME + "\\s*,\\s*" + NAME + "(?:\\s*,\\s*(?:and\\s+|&\\s*)?" + NAME + "){2,}(?:,\\s*(?:and\\s+|&\\s*)?" + NAME + ")?[,.]?\\s*$", "u").test(line)) return true;
  // Baris daftar penulis berakhir "and"/"," (entri bersambung baris berikutnya).
  // Baris daftar penulis berakhir "and"/"&"/"," (entri bersambung baris berikutnya).
  if (new RegExp("^\\s*" + NAME + "\\s*,\\s*" + NAME + "(?:\\s*,\\s*(?:and\\s+|&\\s*)?" + NAME + "){0,}(?:,\\s*)?(?:and\\s*|&\\s*)?$", "u").test(line)) return true;
  // Gaya Vancouver: "NamaInisialSH. Judul" (nama digabung inisial tanpa spasi).
  if (/^\s*[A-Z][a-z]+[A-Z]{1,3}\.\s*[A-ZÀ-Þ]/u.test(line)) return true;
  // "SianturiC F. Judul" (inisial terpisah spasi).
  if (/^\s*[A-Z][a-z]+[A-Z]{1,3}\s+[A-Z]{1,3}\.\s*[A-ZÀ-Þ]/u.test(line)) return true;
  // Gaya Chicago/Indonesia: "Nama, Nama, dan Nama. "Judul." ..." tanpa tahun di 3 baris awal.
  if (/^\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,3}(?:,\s*(?:and\s+|&\s*)?[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,3})+\s*\.\s*["“]/u.test(line)) return true;
  // Gaya IEEE: "A. B. Nama (and C. D. Nama), "Judul," ..." tanpa tahun di baris awal.
  // Baris daftar penulis IEEE bisa terpotong: "C. Sianturi and S." (nama berikutnya di baris lain).
  if (/^\s*[A-Z]\.\s*[A-Z]?\.?\s+[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:and|&)(?:\s+[A-Z]\.\s*[A-Z]?\.?\s*(?:[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)?)?)?\s*,?$/u.test(line)) return true;
  if (/^\s*[A-Z]\.\s*[A-Z]?\.?\s+[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:and|&)\s+[A-Z]\.\s*[A-Z]?\.?\s+[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)?\s*,/u.test(line)) return true;
  if (!hasYear && !hasUrl) return false;
  // Nama jurnal ("Jurnal Teknoif. 2018;...", "Cogito Smart Journal. 2018;...")
  // bukan awal entri: kata pertama atau terakhir sebelum ". Tahun" adalah kata jurnal.
  const journalTail = line.match(/^\s*(.*?)\s*\.\s*(?:\(|\d{4})/u);
  const isJournalName = !!journalTail && /(?:Jurnal|Journal|Prosiding|Proceedings|Conference|International|National|Seminar|Konferensi|Media|Bulletin|Annals|Review|Reports|Transactions)/iu.test(journalTail[1].trim().split(/\s+/)[0]) || !!journalTail && /(?:Jurnal|Journal|Prosiding|Proceedings|Conference|International|National|Seminar|Konferensi|Media|Bulletin|Annals|Review|Reports|Transactions)/iu.test(journalTail[1].trim().split(/\s+/).slice(-1)[0]);
  if (isJournalName) return false;
  // "Nama, Nama." / "Nama, Nama, & Nama." berakhir titik (penulis APA, tahun di baris berikutnya).
  if (/^\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,2}\s*,\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,2}(?:\s*,\s*(?:and\s+|&\s*)?[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,2}){0,1}\s*\.\s*$/u.test(line)) return true;
  // Pola nama pengarang: "Nama, A." atau "Nama, A., & B." atau "Nama." / "Nama et al." diikuti tahun.
  return /^\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)?(?:\s*,\s*(?:&\s*)?[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+){0,3},\s+[A-Z]\./u.test(line) ||
    /^\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+){1,3}\.\s+\(/u.test(line) ||
    /^\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+\s+[A-Z]{1,3}(?:,\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+\s+[A-Z]{1,3})*(?:,\s*et\sal)?\s*\(/u.test(line) ||
    /^\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+\s+[A-Z]{1,3}(?:,\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+\s+[A-Z]{1,3}){2,}/u.test(line) ||
    // Nama jurnal ("CESS. 2011;...") bukan awal entri (tahun diikuti ";").
    /^\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+\.\s+(?:\(|\d{4})/u.test(line) && !/^\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+\.\s+\d{4}\s*;/u.test(line) ||
    // "Nama, Nama (Nama){0,3}. (Tahun)" atau "Nama, Nama. Tahun" (APA wrapped).
    /^\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+,\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+){0,3}\.\s*(?:\(|\d{4})/u.test(line) ||
    /^\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+\set\sal\.?\s+\d{4}/u.test(line) ||
    // Nama jurnal ("Jurnal Teknoif. 2018;...") bukan awal entri.
    // Tanpa tahun: hanya awal entri jika baris sebelumnya BUKAN akhir kalimat (judul).
    /^\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+\s+[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+){0,3}\.\s*(?:\d{4}|$)/u.test(line) && (/\d{4}/u.test(line) || !/,/u.test(line) && !/[."]\s*$/u.test(prevLine ?? "") || (prevLine ?? "").length === 0) ||
    /^\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,2}\s*,\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,2}(?:\s*,\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,2})*\s*,?\s*(?:and\s+|&\s*)?[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,2}\.\s*(?:\d{4}|$)/u.test(line) ||
    /^\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,2}\s*,\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,2}(?:\s*,\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,2})+,?\s*(?:and\s*)?$/u.test(line) ||
    /^\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,2}\s*,\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,2}(?:\s*,\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,2})*[,.]?\s*$/u.test(line) ||
    /^\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,2}\s*,\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,2}(?:\s*,\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,2})*\s*,?\s*(?:and\s+)?et\.?\s*al\.?\s*\.?\s*(?:\d{4}|$)/u.test(line) ||
    /^\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,2}\s+et\s+al\.?\s+\.?\s*\d{4}/u.test(line) ||
    /^\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,2}\s*,\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,2}(?:\s*,\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,2}){2,}[,.]?\s*$/u.test(line) ||
    /^\s*[a-z]+[A-Z]\w*\.\s*(?:\(|\d{4})/u.test(line) ||
    // "(2021). Judul" -- baris tahun APA yang terpisah dari nama pengarang.
    // Tidak berlaku jika baris sebelumnya adalah kelanjutan daftar penulis.
    /^\s*\(\d{4}[a-z]?\)\s*[.,]?\s*[A-ZÀ-Þ"“]/u.test(line) && !/^(?:&|and|dan)\s+[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+\s*,?/u.test(prevLine ?? "") && !new RegExp("^\\s*" + NAME + "\\s*,\\s*" + NAME + "(?:\\s*,\\s*(?:and\\s+|&\\s*)?" + NAME + "){2,}(?:,\\s*(?:and\\s+|&\\s*)?" + NAME + ")?[,.]?\\s*$", "u").test(prevLine ?? "") && !/^\s*(?:(?:and|&|dan)\s+)?[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,2}\s*,\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,2}(?:\s*,\s*(?:and\s+|&\s*)?[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,2}){0,3}\s*\.\s*$/u.test(prevLine ?? "") ||
    /^\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)?\s+and\s+[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)?\.\s*(?:\d{4}|\()/u.test(line) ||
    /^\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,3}(?:,\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,3})*(?:,\s*(?:and|dan|&)\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,3})?\s*\.\s*["“]/u.test(line) ||
    // Entri web murni: baris hanya URL (boleh diikuti keterangan akses), tanpa judul sebelum URL.
    /^\s*https?:\/\/\S+(?:\s*\((?:diakses|accessed)[^)]*\))?\s*$/i.test(line) ||
    // Entri yang dibungkus tanda kutip atau markdown underscore (hasil salin dari Word): "Nama, ... (Tahun): hal."
    // Judul berawalan kutip bukan awal entri jika baris sebelumnya daftar penulis.
    /^\s*["“_][A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+\s*[,._\p{Lu}]/u.test(line) && /\b\d{4}\b/.test(line) && !endsWithOpenAuthor(prevLine ?? "") && !/^\s*(?:(?:and|&|dan)\s+)?[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,2}\s*,\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,2}(?:\s*,\s*(?:and\s+|&\s*)?[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+(?:[A-Z]\.?|[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)){0,2}){0,3}\s*\.\s*$/u.test(prevLine ?? "") ||
    /^\s*www\./i.test(line);
}

function endsWithOpenAuthor(line: string) {
  return /(?:,|&|and)\s*$/u.test(line) && line.length < 120;
}

function beginsReference(line: string) {
  return numberingPattern.test(line) ||
    (/^[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:,\s+(?:[A-Z]\.?|[A-Z][\p{L}'’-]+))?(?:\s+(?:&|dan|and)\s+[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+|(?:,\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)+)*[,.\s]*\(?\d{4}[a-z]?\)?/u.test(line) && line.length < 240 && !/^\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s*,\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)*\s*,\s*\d{4}/u.test(line) && !/^\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+[\s,]+(?:\d{4}|[A-Z][a-z]{2,8}\.?\s+\d{4})/u.test(line) && !/^\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+\.\s+\d{4}\s*;/u.test(line));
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
    const isTitleContinuation = /:$/.test(prev) && /^[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+\s+[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+,/u.test(line);
    const isNameContinuation = (/[\p{L}]$|,\s*$/u.test(prev)) &&
      !/https?:\/\/|\d$|[.)]$/.test(prev) &&
      (/^[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]{2,},/u.test(line) || /^[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+\.\s/u.test(line) || /^[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+\.\s*["“]/u.test(line) || /^[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+\s+[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+\.\s*["“]/u.test(line) || /^[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+){2,3}\.\s*["“]/u.test(line) ||
        // "and Hartama, Budi." / "and S. Rahaningsih," setelah daftar penulis bersambung.
        /^(?:and|&|dan)\s+(?:[A-Z]\.\s*)?[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+/u.test(line));
    const isLastAuthor = endsWithOpenAuthor(prev) && (
      /^\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+,\s+[A-Z]\.\s*\d{4}/u.test(line) ||
      /^\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+\s+[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+\.\s*\d{4}/u.test(line) ||
      /^\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+(?:\s+[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+)?[,.]/u.test(line) ||
      // "S. Rahaningsih," (inisial di depan) setelah "W. Alfaris and" (daftar terpotong).
      /^[A-Z]\.\s*[A-Z]?\.?\s*[A-ZÀ-Þ][\p{L}\p{M}\p{Sk}'’-]+\s*,/u.test(line)
    );
    const isUrlContinuation = /^https?:\/\/|www\./i.test(line) &&
      (/https?:\/\/\s*$|www\.\s*$/i.test(prev) || /(?:diakses|accessed)\s+(?:pada\s+)?[^,]+,\s*dari\s*$|dari\s*$/i.test(prev));
    if (!isNameContinuation && !isTitleContinuation && !isLastAuthor && !isUrlContinuation && (beginsReference(line) || (!tableMode && looksLikeReferenceStart(line, lines[index + 1], lines[index + 2], prev))) && current) flush();
    current += `${current ? " " : ""}${line}`;
    blankLines = 0;
  }
  flush();
  return references.filter((ref) => {
    if (/Downloaded from \S+ by .*(Wiley Online Library|Elsevier|Springer|Taylor & Francis|SAGE|IEEE|ACM)/i.test(ref)) return false;
    // Header halaman hasil ekstraksi PDF: "Page 48 of 54 Judul..."
    if (/^Page \d+ of \d+\s/.test(ref)) return false;
    // Afiliasi penulis (bukan referensi): diawali Department/Faculty/Institute/Laboratory/Center/Centre/School/College/University
    if (/^(?:Department|Faculty|Institute|Laboratory|Center|Centre|School|College|University|Energy and Resources Institute|Applied Artificial Intelligence)\b/.test(ref) && !/\(\d{4}\)/.test(ref)) return false;
    return true;
  });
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
  // Entri rata-rata jauh lebih panjang dari wajar (150-400 karakter) menandakan
  // beberapa entri menyatu: 20 referensi yang terdeteksi 4 biasanya beratternya di sini.
  if (references.length >= 3 && trimmed.length / references.length > 700) return true;
  const numbered = trimmed.split("\n").filter((line) => numberedStartPattern.test(line)).length;
  if (numbered >= 3 && references.length * 2 <= numbered) return true;
  const inlineNumbering = (trimmed.match(/(?:^|\s)(?:\[\d+\]|\d{1,3}[.)]?)\s+\p{Lu}/gu) ?? []).length;
  if (references.length <= 2 && inlineNumbering >= 3) return true;

  // Entri yang jauh lebih pendek dari median dan tidak memuat tahun/URL
  // kemungkinan fragmen baris lanjutan.
  if (references.length >= 5) {
    const lengths = references.map((item) => item.length).sort((a, b) => a - b);
    const median = lengths[Math.floor(lengths.length / 2)];
    const suspicious = references.filter((item) =>
      item.length < median * 0.35 && !/\d{4}/.test(item) && !/https?:\/\/|www\./i.test(item)
    ).length;
    if (suspicious >= 1 && suspicious / references.length <= 0.3) return true;
  }
  return false;
}
