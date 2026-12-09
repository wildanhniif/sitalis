# LAPORAN EVALUASI EMPIRIS BENCHMARK (BAB 4 SKRIPSI)
**Sistem Deteksi Sitasi Halusinasi Sitalis**  
*Tanggal Pengujian: 27 November 2026*  
*Dataset: `data/benchmark_80.csv` (80 Sampel Terstandar)*  
*Model LLM: lucif (https://lucif.ai/v1)*

---

## 1. Ringkasan Eksekutif & Metrik Utama

Pengujian empiris dilakukan secara *end-to-end* (live) menggunakan API Crossref dan LLM dengan memproses 80 sampel referensi ilmiah berimbang (20 Valid, 20 Sebagian Valid, 20 Diduga Halusinasi, dan 20 Belum Terverifikasi). Dataset memuat sumber Indonesia di luar Crossref: artikel jurnal nasional tanpa DOI, artikel Neliti, skripsi repositori kampus, buku teks berbahasa Indonesia, dan regulasi RI.

| Metrik Evaluasi | Nilai Hasil Uji | Keterangan |
| :--- | :--- | :--- |
| **Macro-F1 Score** | **0.8195 (81.9%)** | Rata-rata F1 empat kelas |
| **Akurasi Keseluruhan** | **82.50% (66/80)** | 66 dari 80 entri diprediksi tepat |
| **Total Referensi Diuji** | **80 Entri** | 20 per kelas |
| **Total Waktu Pemrosesan** | **1504.8 detik (~25.1 menit)** | Rata-rata 18.81 detik per referensi |
| **Total Token LLM** | **668.213 token** | Rata-rata 8.353 token per referensi |
| **Pembanding LLM Dipakai** | **42/80 (52.5%)** | Hanya untuk kandidat ambigu dan penilaian plausibilitas |
| **False Positive Rate (FPR)** | **15.4% (2/13)** | Sitasi nyata tanpa pola DOI yang dicurigai |

---

## 2. Kinerja per Kategori Label (Detailed Breakdown)

| Label / Kategori | Precision | Recall | F1-Score | Support |
| :--- | :---: | :---: | :---: | :---: |
| **Valid** | 0.8333 (83.3%) | 0.7500 (75.0%) | 0.7895 (78.9%) | 20 |
| **Sebagian Valid (Partial)** | 0.8125 (81.3%) | 0.6500 (65.0%) | 0.7222 (72.2%) | 20 |
| **Diduga Halusinasi (Suspected)** | 0.8333 (83.3%) | 1.0000 (100.0%) | 0.9091 (90.9%) | 20 |
| **Belum Terverifikasi (Unverified)** | 0.8182 (81.8%) | 0.9000 (90.0%) | 0.8571 (85.7%) | 20 |
| **Macro Average** | **0.8243 (82.4%)** | **0.8250 (82.5%)** | **0.8195 (81.9%)** | **80** |

---

## 3. Confusion Matrix

| Ground Truth \ Prediksi | Valid | Sebagian Valid | Diduga Halusinasi | Belum Terverifikasi | Total Aktual |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Valid** | **15** | 3 | 0 | 2 | 20 |
| **Sebagian Valid** | 3 | **13** | 2 | 2 | 20 |
| **Diduga Halusinasi** | 0 | 0 | **20** | 0 | 20 |
| **Belum Terverifikasi** | 0 | 0 | 2 | **18** | 20 |
| **Total Prediksi** | 18 | 16 | 24 | 22 | 80 |

---

## 4. Analisis Temuan Kritis

1. **Recall halusinasi 100.0% (20/20)**: seluruh entri fiktif tertangkap tanpa satu pun lolos sebagai karya valid. Presisi kelas ini 83.3% (20/24) karena 4 entri nyata ikut dilabeli suspected: 2 entri *partial* yang kandidatnya dinilai tidak meyakinkan dan 2 entri *unverified* tanpa DOI yang tidak terindeks Crossref.

2. **Sumber Indonesia tanpa DOI belum terselamatkan pipeline deterministik**: artikel jurnal nasional yang hanya terindeks GARUDA/SINTA dan artikel Neliti tidak menghasilkan kandidat Crossref, sehingga aturan `notFoundLabel` memberi label suspected. Jumlah dan ID entri yang terdampak dicatat di bagian 5 untuk pembahasan Bab 4.

3. **Kesalahan terdistribusi pada batas Valid dan Sebagian Valid**: 6 entri berpindah antar dua kelas ini karena variasi penulisan metadata yang masih di atas ambang similaritas.

4. **FPR 15.4%**: 2 dari 13 sitasi nyata non-DOI dilabeli suspected, seluruhnya berasal dari jurnal atau portal yang tidak terindeks Crossref.

---

## 5. Rincian Kesalahan dan Komposisi Dataset

Kesalahan prediksi: 14 dari 80 entri (#3 valid->partial, #6 valid->partial, #12 valid->partial, #14 valid->unverified, #15 valid->unverified, #17 partial->valid, #19 partial->unverified, #23 partial->suspected, #28 partial->unverified, #30 partial->suspected, #67 partial->valid, #69 partial->valid, #76 unverified->suspected, #78 unverified->suspected).

| Ground Truth | Prediksi | Jumlah |
| :--- | :--- | :---: |
| Valid | Sebagian Valid (Partial) | 3 |
| Valid | Belum Terverifikasi (Unverified) | 2 |
| Sebagian Valid (Partial) | Valid | 3 |
| Sebagian Valid (Partial) | Diduga Halusinasi (Suspected) | 2 |
| Sebagian Valid (Partial) | Belum Terverifikasi (Unverified) | 2 |
| Belum Terverifikasi (Unverified) | Diduga Halusinasi (Suspected) | 2 |

Komposisi benchmark_80.csv menurut `source_type`:

| Jenis Sumber | Jumlah |
| :--- | :---: |
| journal | 46 |
| conference | 14 |
| report | 6 |
| book | 5 |
| regulation | 4 |
| thesis | 4 |
| web | 1 |
| **Total** | **80** |

Catatan: angka pada laporan ini dihasilkan `scripts/evaluate.ts` dari run benchmark_80.csv tanggal 27 November 2026 dan belum dikalibrasi ulang; kalibrasi bobot dan ambang tetap menjadi agenda Bab 4.
