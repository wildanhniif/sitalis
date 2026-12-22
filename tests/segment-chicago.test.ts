import { describe, expect, it } from "vitest";
import { splitReferences } from "../src/lib/extraction/segment";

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
