import { describe, expect, it } from "vitest";
import { extractBibliography, splitReferences, needsAiSegmentation } from "../src/lib/extraction/segment";

describe("segmentasi gaya Chicago/Indonesia dan IEEE", () => {
  it("memecah daftar pustaka gaya Chicago/Indonesia (Nama, Nama, dan Nama. \"Judul.\")", () => {
    const section = [
      "N Perwira, Yuda, Wira Apriani, Ahmad Zein, dan Sinta Lia",
      "Alfaris. “KLUSTERISASI INDIKATOR KESEHATAN DIABETES DENGAN ALGORITMA",
      "K-MEANS CLUSTER.” INFOKUM 10, no. 03 (2022):",
      "64-70.",
      "Nasari, Fina, and Charles Jhony Manto Sianturi. \"Penerapan",
      "Algoritma K-Means Clustering Untuk Pengelompokkan Penyebaran Diare Di Kabupaten",
      "Langkat.\" Cogito Smart Journal 2.2 (2016): 108-119.",
    ].join("\n");
    const refs = splitReferences(section);
    expect(refs).toHaveLength(2);
    expect(refs[0]).toContain("KLUSTERISASI INDIKATOR");
    expect(refs[0]).toContain("64-70");
    expect(refs[1]).toContain("Nasari, Fina");
    expect(refs[1]).toContain("108-119");
  });

  it("memecah referensi gaya IEEE (A. B. Nama, \"Judul,\")", () => {
    const section = [
      "Julianto, M. F., Hadi, S. W., & Pebrianto, R. (2020). Clustering Pencapaian",
      "Target Penjualan. Bianglala Informatika, 8(2), 79-85.",
      "M. S. Yang and K. P. Sinaga, “A feature-reduction multiview K-Means clustering",
      "algorithm,” IEEE Access, vol.7, pp.114472–114486, 2019,",
      "doi:10.1109/ACCESS.2019.2934179.",
      "P. O. Olukanmi and B. Twala, “K-Means-sharp: Modified centroid update for",
      "outlier-robust K-Means clustering,” 2017 Pattern Recognit. Assoc.",
    ].join("\n");
    const refs = splitReferences(section);
    expect(refs).toHaveLength(3);
    expect(refs[0]).toContain("Julianto");
    expect(refs[1]).toContain("Yang");
    expect(refs[2]).toContain("Olukanmi");
  });

  it("tidak memotong judul yang bersambung di tengah entri", () => {
    const section = [
      "Fauziah, Rahma, and Ade Irma Purnamasari. \"Implementasi Algoritma",
      "K-Means pada Kasus Kekerasan Anak dan",
      "Perempuan Berdasarkan Usia.\" Hello World Jurnal Ilmu Komputer 2.1 (2023): 34-41.",
    ].join("\n");
    const refs = splitReferences(section);
    expect(refs).toHaveLength(1);
    expect(refs[0]).toContain("Perempuan Berdasarkan Usia");
    expect(refs[0]).toContain("34-41");
  });

  it("melampirkan lampiran BIODATA ke entri terakhir tanpa dihitung entri baru", () => {
    const section = [
      "Sari, Y. R., et al. (2020). Penerapan Algoritma K-Means. CESS 5(2), 192,",
      "doi:10.24114/cess.v5i2.18519.",
      "BIODATA PENULIS",
      "Penulis : Pertama",
      "Nama : Dian Ahsana Matsway",
    ].join("\n");
    const refs = splitReferences(section);
    expect(refs).toHaveLength(1);
    expect(refs[0]).toContain("Sari, Y. R.");
  });
});

describe("deteksi segmentasi belum selesai", () => {
  it("menandai daftar yang entri rata-ratanya jauh lebih panjang dari wajar", () => {
    // 20 entri yang salah digabung jadi 4 blok x ~1100 karakter
    const apa20 = Array.from({ length: 20 }, (_, i) =>
      `Penulis${i + 1}, A. B., & Penulis${i + 1}Lain, C. (${2015 + (i % 8)}). Judul penelitian nomor ${i + 1} tentang clustering data kesehatan. Jurnal Contoh ${i % 5 + 1}(${i % 3 + 1}), ${100 + i}-${110 + i}. doi:10.1234/j.${i}`
    ).join(" ");
    const wrong4 = [0, 1, 2, 3].map((i) => apa20.slice(i * 1100, (i + 1) * 1100)).filter(Boolean);
    expect(needsAiSegmentation(apa20, wrong4)).toBe(true);
  });

  it("tidak menandai daftar yang pemisahannya sudah benar", () => {
    const refs = Array.from({ length: 15 }, (_, i) =>
      `Penulis${i + 1}, A. B., & Penulis${i + 1}Lain, C. (${2015 + (i % 8)}). Judul penelitian nomor ${i + 1} tentang clustering. Jurnal Contoh ${i % 5 + 1}(${i % 3 + 1}), ${100 + i}-${120 + i}.`
    );
    expect(needsAiSegmentation(refs.join("\n\n"), refs)).toBe(false);
  });
});

describe("pemotongan lampiran", () => {
  it("memotong lampiran BIODATA PENULIS dari daftar pustaka", () => {
    const text = [
      "DAFTAR PUSTAKA",
      "Sari, Y. R., et al. (2020). Penerapan Algoritma K-Means. CESS 5(2), 192,",
      "doi:10.24114/cess.v5i2.18519.",
      "BIODATA PENULIS",
      "Penulis : Pertama",
      "Nama : Dian Ahsana Matsway",
      "Email : ahsanadian74@gmail.com",
    ].join("\n");
    const section = extractBibliography(text, true);
    expect(section).not.toContain("BIODATA");
    expect(section).not.toContain("ahsanadian74");
    const refs = splitReferences(section);
    expect(refs).toHaveLength(1);
    expect(refs[0]).toContain("Sari, Y. R.");
  });
});

describe("skenario skripsi", () => {
  it("memotong sub-kategori daftar pustaka (A. Buku, B. Jurnal)", () => {
    const text = [
      "DAFTAR PUSTAKA",
      "A. Buku",
      "Kadir, A. (2015). Pengenalan Sistem Informasi. Yogyakarta: Andi.",
      "B. Jurnal",
      "Nasari, F. (2016). Penerapan Algoritma K-Means. Cogito 2.2, 108-119.",
      "C. Internet",
      "Kompas. (2025, April 29). Tersangka Bullying. Diakses dari https://kompas.com/artikel",
    ].join("\n");
    const refs = splitReferences(extractBibliography(text, true));
    expect(refs).toHaveLength(3);
    expect(refs[0]).toContain("Kadir");
    expect(refs[0]).not.toContain("A. Buku");
  });

  it("memisahkan entri web murni yang hanya berisi URL", () => {
    const text = [
      "DAFTAR PUSTAKA",
      "https://kompas.com/artikel-1 (diakses 15 April 2025)",
      "https://detik.com/artikel-2 (diakses 16 April 2025)",
    ].join("\n");
    const refs = splitReferences(extractBibliography(text, true));
    expect(refs).toHaveLength(2);
    expect(refs[0]).toContain("kompas.com");
    expect(refs[1]).toContain("detik.com");
  });

  it("menempelkan URL kembali ke entri yang menyebut Diakses dari", () => {
    const text = [
      "DAFTAR PUSTAKA",
      "Kompas. (2025, April 29). Tersangka Bullying PPDS. Diakses pada 15 April 2026, dari",
      "https://nasional.kompas.com/read/2025/04/29/tersangka-bullying-ppds-undip-",
      "lulus-lebih-cepat",
    ].join("\n");
    const refs = splitReferences(extractBibliography(text, true));
    expect(refs).toHaveLength(1);
    expect(refs[0]).toContain("Kompas");
    expect(refs[0]).toContain("https://");
  });

  it("memisahkan entri yang dibungkus tanda kutip", () => {
    const text = [
      "DAFTAR PUSTAKA",
      "\"Nasari, Fina. Penerapan Algoritma K-Means. Cogito 2.2 (2016): 108-119.\"",
      "\"Setyaningtyas, Sekar. Tinjauan Pustaka. Teknoif 10.2 (2022): 52-61.\"",
    ].join("\n");
    const refs = splitReferences(extractBibliography(text, true));
    expect(refs).toHaveLength(2);
  });
});

describe("entri ter-wrap tanpa baris kosong", () => {
  it("memisahkan entri APA yang nama pengarangnya berakhir titik di baris sendiri", () => {
    const text = [
      "DAFTAR PUSTAKA",
      "SupratmanSW. Analisis Data Mining",
      "pada Kesehatan. Jurnal Teknoif. 2021;7(1):168-189.",
      "Sianturi, Nasari.",
      "(2021). Tinjauan",
      "Pustaka Sistematis.",
      "Cogito Smart Journal.",
    ].join("\n");
    const refs = splitReferences(extractBibliography(text, true));
    expect(refs).toHaveLength(2);
    expect(refs[0]).toContain("SupratmanSW");
    expect(refs[1]).toContain("Sianturi, Nasari");
    expect(refs[1]).toContain("(2021)");
  });

  it("menyatu nama jurnal Vancouver dengan entri sebelumnya", () => {
    const text = [
      "DAFTAR PUSTAKA",
      "NugrohoBR. Analisis Data",
      "Mining pada Kesehatan.",
      "CESS. 2011;10(4):184-201.",
      "RahaningsihAS. Tinjauan Pustaka Sistematis.",
      "INFOKUM. 2022;6(2):99-110.",
    ].join("\n");
    const refs = splitReferences(extractBibliography(text, true));
    expect(refs).toHaveLength(2);
    expect(refs[0]).toContain("CESS. 2011");
    expect(refs[1]).toContain("INFOKUM. 2022");
  });

  it("menyatu judul berawalan kutip dengan daftar penulis Chicago", () => {
    const text = [
      "DAFTAR PUSTAKA",
      "Supratman, Sinta, and Sianturi, Fina.",
      "\"Tinjauan Pustaka Sistematis.\" CESS.10.2 (2010): 119-126.",
      "Rahaningsih, Sekar, and Alfaris, Sari.",
      "\"Analisis Data Mining pada Kesehatan.\" Jurnal Teknoif.4.1 (2018): 64-70.",
    ].join("\n");
    const refs = splitReferences(extractBibliography(text, true));
    expect(refs).toHaveLength(2);
    expect(refs[0]).toContain("Supratman, Sinta");
    expect(refs[0]).toContain("Tinjauan Pustaka");
    expect(refs[1]).toContain("Rahaningsih, Sekar");
  });

  it("menyatu baris tahun APA dengan daftar penulis 2-4 nama", () => {
    const text = [
      "DAFTAR PUSTAKA",
      "Hartama, Sinta.",
      "(2019). Tinjauan Pustaka Sistematis. Jurnal Teknoif.",
      "Santoso, Yuda, & Alfaris, Sekar.",
      "(2017). Analisis Data Mining pada Kesehatan. Cogito Smart Journal.",
    ].join("\n");
    const refs = splitReferences(extractBibliography(text, true));
    expect(refs).toHaveLength(2);
    expect(refs[0]).toContain("Hartama, Sinta");
    expect(refs[0]).toContain("(2019)");
    expect(refs[1]).toContain("(2017)");
  });
});
