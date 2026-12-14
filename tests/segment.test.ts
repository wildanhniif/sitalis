import { describe, expect, it } from "vitest";
import { extractBibliography, needsAiSegmentation, splitReferences } from "@/lib/extraction/segment";

describe("bibliography segmentation", () => {
  it("uses the last bibliography heading and stops at appendix", () => {
    const text = "DAFTAR PUSTAKA\nold entry\nBAB IX\nDaftar Pustaka\nSantoso, A. (2022). Judul penelitian. Jurnal.\nLampiran\nSantoso, A. (2022). Appendix.";
    expect(extractBibliography(text, true)).toContain("Judul penelitian");
    expect(extractBibliography(text, true)).not.toContain("old entry");
    expect(extractBibliography(text, true)).not.toContain("Appendix");
  });

  it("splits numbered references and joins wrapped lines", () => {
    const section = "[1] Santoso, A. (2022). First title. Journal A, 2(1), 1-9.\ncontinued here\n[2] Wijaya, B. (2023). Second title. Journal B.";
    const result = splitReferences(section);
    expect(result).toHaveLength(2);
    expect(result[0]).toContain("continued here");
    expect(result[1]).not.toMatch(/^\[2\]/);
  });

  it("splits blank-line and author-year entries", () => {
    const section = "Santoso, A. (2022). First title. Journal A.\n\nWijaya, B. (2023). Second title. Journal B.";
    expect(splitReferences(section)).toHaveLength(2);
  });

  it("allows pasted references without a heading", () => {
    expect(extractBibliography("Santoso, A. (2022). A reference title.")).toContain("A reference");
  });

  it("splits a pasted table, drops its header, and keeps DOIs from the status column", () => {
    const section = [
      "No Format Sitasi (APA 7th) Status DOI / Catatan",
      "1 Hochreiter, S., & Schmidhuber, J. (1997). Long short-term memory. Neural Computation, 9(8), 1735-1780. Aktif (10.1162/neco.1997.9.8.1735)",
      "2 Krizhevsky, A., Sutskever, I., & Hinton, G. E. (2012). ImageNet classification with deep convolutional neural networks. Advances in Neural Information Processing Systems, 25, 1097-1105. Aktif (Paper fundamental AlexNet)",
      "3 Breiman, L. (2001). Random forests. Machine Learning, 45(1), 5-32. Aktif (10.1023/A:1010933404324)",
    ].join("\n");
    const result = splitReferences(section);
    expect(result).toHaveLength(3);
    expect(result[0]).not.toContain("Format Sitasi");
    expect(result[0]).not.toMatch(/^1\s/);
    expect(result[0]).toContain("10.1162/neco.1997.9.8.1735");
    expect(result[1]).not.toContain("Paper fundamental AlexNet");
    expect(result[2]).toContain("10.1023/A:1010933404324");
  });

  it("keeps a real trailing word 'aktif' when the text is not a table", () => {
    const section = "Santoso, A. (2022). Penggunaan karbon aktif untuk penjernihan air. Jurnal Kimia, 3(1), 1-9.";
    expect(splitReferences(section)[0]).toContain("karbon aktif");
  });

  it("flags suspicious segmentation when entries stay merged", () => {
    const merged = "1 Hochreiter, S., & Schmidhuber, J. (1997). Long short-term memory. Neural Computation, 9(8), 1735-1780. 2 Krizhevsky, A. (2012). ImageNet classification. Advances in Neural Information Processing Systems, 25, 1097-1105. 3 Breiman, L. (2001). Random forests. Machine Learning, 45(1), 5-32.";
    expect(needsAiSegmentation(merged, splitReferences(merged))).toBe(true);
    const clean = "1. Santoso, A. (2022). Judul pertama. Jurnal A, 2(1), 1-9.\n2. Wijaya, B. (2023). Judul kedua. Jurnal B, 3(2), 10-19.";
    expect(needsAiSegmentation(clean, splitReferences(clean))).toBe(false);
  });
});

describe("segmentasi salinan PDF/Word tanpa baris kosong", () => {
  it("memisahkan entri bergaya penulis-tahun walau tanpa penomoran dan baris kosong", () => {
    const section = [
      "Alammar, J., & Grootendorst, M. (2024). Hands-on large language models. O'Reilly Media.",
      "Berryman, J., & Ziegler, A. (2024). Prompt engineering for LLMs. O'Reilly Media.",
      "Besançon, L., Cabanac, G., Labbé, C., & Magazinov, A. (2024). Sneaked references. JASIST.",
      "Crossref. (n.d.). REST API. https://www.crossref.org/documentation/",
      "Dahl, M., Magesh, V., Suzgun, M., & Ho, D. E. (2024). Large legal fictions. Journal of Legal Analysis, 16(1).",
    ].join("\n");
    const result = splitReferences(section);
    expect(result).toHaveLength(5);
    expect(result[0]).toContain("Alammar");
    expect(result[3]).toContain("Crossref");
    expect(result[4]).toContain("Dahl");
  });

  it("tidak memecah kalimat biasa yang mengandung nama dan tahun di tengah", () => {
    const sentence = "Menurut Santoso, A. (2022) penelitian ini merujuk pada Wijaya, B. (2023) tentang topik yang sama dan membahasnya lebih dalam.";
    expect(splitReferences(sentence)).toHaveLength(1);
  });
});

describe("segmentasi gaya APA tanpa kurung tahun", () => {
  it("memisahkan entri dengan tahun tanpa kurung, organisasi, domain, dan dua penulis berkoma", () => {
    const section = [
      "Budiastuti, A. D. P., & Muid, D. 2020. Analisis Faktor Pengaruh Minat. Diponegoro Journal of Accounting, 9(4), 1-10.",
      "Davis, F. D., Bagozzi, & Warshaw. 1989. Perceived Usefulness. MIS Quarterly, 13(3), 318-339.",
      "Hair et al. 2014. Multivariate Data Analysis. Pearson Education Limited.",
      "Novitasari, & Sari, M. A. 2019. Analisis Faktor Minat Beli. Jurnal EKonomi Bisnis, 18(2), 97-108.",
      "Sugiyono. 2017. Metodologi Penelitian Kuantitatif. Alfabeta.",
      "www.databoks.katadata.co.id. 2022. Penggunaan Dompet Digital. https://databoks.katadata.co.id/",
    ].join("\n");
    const result = splitReferences(section);
    expect(result).toHaveLength(6);
    expect(result[0]).toContain("Budiastuti");
    expect(result[1]).toContain("Davis");
    expect(result[2]).toContain("Hair");
    expect(result[3]).toContain("Novitasari");
    expect(result[4]).toContain("Sugiyono");
    expect(result[5]).toContain("databoks");
  });
});

describe("segmentasi lintas gaya daftar pustaka", () => {
  it("mengenali gaya lama bernomor, IEEE, dan entri tanpa tahun", () => {
    const oldStyle = "1. Santoso, A. (2020). Judul pertama. Jurnal A, 5(1), 1-10.\n2. Wijaya, B. (2021). Judul kedua. Jurnal B, 6(2), 20-35.\n[3] Pratama, C. (2022). Judul ketiga. Jurnal C, 7(3), 40-55.";
    expect(splitReferences(oldStyle)).toHaveLength(3);
    const ieee = '[1] A. Santoso, "Judul pertama," Jurnal A, vol. 5, no. 1, pp. 1-10, 2020.\n[2] B. Wijaya, "Judul kedua," Jurnal B, vol. 6, no. 2, pp. 20-35, 2021.';
    expect(splitReferences(ieee)).toHaveLength(2);
    const yearless = "Santoso, A. Judul penelitian pertama. Jurnal A, 5(1), 1-10.\nWijaya, B. Judul penelitian kedua. Jurnal B, 6(2), 20-35.";
    expect(splitReferences(yearless)).toHaveLength(1);
  });
});

describe("segmentasi dokumen jurnal nyata", () => {
  it("mengenali heading REFERENCES dengan spasi acak hasil ekstraksi PDF", () => {
    const section = extractBibliography("Abalkina, A., Cabanac, G. (2022). Fake citations.\nRE FER EN CES\nBesançon, L. (2024). Sneaked references. JASIST, 75(12), 1368–1379.", false);
    expect(section).toContain("Besançon");
  });

  it("tidak memecah baris yang diawali nomor halaman 3 digit dan URL", () => {
    const refs = splitReferences("Abalkina, A. (2022). Fake citations. Journal X, 65(3), 446–\n454. https://doi.org/10.1002/asi.23056");
    expect(refs).toHaveLength(1);
    expect(refs[0]).toContain("10.1002/asi.23056");
  });

  it("membuang footer unduhan PDF penerbit", () => {
    const refs = splitReferences("Wren, J. D. (2022). Detecting anomalies. Scientometrics, 127(10), 5753–5771.\nBESANÇON ET AL. 1379, 2024, 12, Downloaded from https://asistdl.onlinelibrary.wiley.com/doi/10.1002/asi.24896 by Nat Prov Indonesia, Wiley Online Library on [01/11/2026]. See the Terms and Conditions on Wiley Online Library for rules of use");
    expect(refs).toHaveLength(1);
  });
});

describe("segmentasi AAAI student abstract", () => {
  it("mengenali entri dengan pemisah titik-koma dan tahun di baris berikutnya", () => {
    const section = [
      "Dahl, M.; Magesh, V.; Suzgun, M.; and Ho, D. E. 2024.",
      "Large Legal Fictions: Profiling Legal Hallucinations in",
      "Large Language Models. Journal of Legal Analysis, 16(1): 64–93.",
      "Jesson, A.; Beltran-Velez, N.; Chu, Q.; Karlekar, S.; Kossen,",
      "J.; Gal, Y.; Cunningham, J. P.; and Blei, D. 2024. Estimating",
      "the Hallucination Rate of Generative AI. arXiv:2406.07457.",
      "Press, O.; Hochlehnert, A.; Prabhu, A.; Udandarao, V.; and",
      "Bethge, M. 2024. CiteME: Can Language Models Accurately Cite",
      "Scientific Claims? In Proceedings of the NeurIPS Datasets and",
      "Benchmarks Track.",
    ].join("\n");
    const refs = splitReferences(section);
    expect(refs).toHaveLength(3);
    expect(refs[0]).toContain("Dahl");
    expect(refs[1]).toContain("Jesson");
    expect(refs[2]).toContain("Bethge");
  });
});

describe("segmentasi entri nama organisasi", () => {
  it("memisahkan organisasi multi-kata dari entri sebelumnya", () => {
    const section = [
      "EBSCO. (2026). Database. Available online: https://www.ebsco.com/research-starters (accessed on 6 March 2026).",
      "Education Resources Information Center. (2026). ERIC database. Available online: https://eric.ed.gov/ (accessed on 6 March 2026).",
      "Griffith, B. C., Servi, P. N., Anker, A. L., & Carl Drott, M. (1979). The education of scientists. Science, 35(3), 179–196.",
    ].join("\n");
    const refs = splitReferences(section);
    expect(refs).toHaveLength(3);
    expect(refs[0]).toContain("EBSCO");
    expect(refs[1]).toContain("Education Resources Information Center");
    expect(refs[2]).toContain("Griffith");
  });
});

describe("deteksi segmentasi meragukan", () => {
  it("menandai entri terpotong (baris berakhir koma) untuk dirapikan AI", () => {
    const section = [
      "Dahl, M.; Magesh, V.; Suzgun, M.; and Ho, D. E. 2024.",
      "Large Legal Fictions: Profiling Legal Hallucinations in",
      "Large Language Models. Journal of Legal Analysis, 16(1): 64–93.",
      "Jesson, A.; Beltran-Velez, N.; Chu, Q.; Karlekar, S.; Kossen,",
      "J.; Gal, Y.; Cunningham, J. P.; and Blei, D. 2024. Estimating",
      "the Hallucination Rate of Generative AI. arXiv:2406.07457.",
    ].join("\n");
    expect(needsAiSegmentation(section, splitReferences(section))).toBe(true);
  });

  it("tidak menandai daftar pustaka yang sudah terpisah rapi", () => {
    const section = [
      "Alammar, J., & Grootendorst, M. (2024). Hands-on large language models. O'Reilly Media.",
      "Berryman, J., & Ziegler, A. (2024). Prompt engineering for LLMs. O'Reilly Media.",
      "Besançon, L., Cabanac, G., Labbé, C., & Magazinov, A. (2024). Sneaked references. JASIST.",
      "Crossref. (n.d.). REST API. https://www.crossref.org/documentation/",
      "Dahl, M., Magesh, V., Suzgun, M., & Ho, D. E. (2024). Large legal fictions. Journal of Legal Analysis, 16(1).",
    ].join("\n");
    expect(needsAiSegmentation(section, splitReferences(section))).toBe(false);
  });
});
