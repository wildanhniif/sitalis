# Sitalis

**Sistem pendukung keputusan untuk mendeteksi referensi halusinasi pada naskah akademik.**
Memeriksa keberadaan karya dan kesesuaian metadatanya terhadap Crossref, lalu menyajikan bukti per field — dugaan yang dapat diaudit, bukan vonis.

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vitest](https://img.shields.io/badge/tests-62%20lulus-6E9F18?logo=vitest&logoColor=white)
![Konteks](https://img.shields.io/badge/konteks-skripsi%20S1%20Informatika-1f6feb)

## Quick start (English)

Sitalis checks a thesis reference list for citation hallucinations. It extracts entries from PDF or DOCX, parses each reference into structured metadata with an LLM, verifies it against Crossref (OpenAlex as fallback), and labels it Valid, Partially valid, Suspected hallucination, or Unverified with per-field evidence.

Requirements: Node.js 22+ and npm. Real checks also need a Crossref contact email and an OpenAI-compatible LLM endpoint; the built-in demo needs neither.

```bash
npm install
cp .env.example .env       # Windows Command Prompt: copy .env.example .env
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and choose **Buka laporan demo** to explore without API keys. Fill `.env` and restart the server for real checks. This is a single-user local prototype: run it on your own machine, do not expose it to the public internet. Step-by-step guide: [PANDUAN_PENGGUNAAN.md](PANDUAN_PENGGUNAAN.md) (Indonesian).

## Bahasa Indonesia

Aplikasi web untuk memeriksa keberadaan referensi dan kesesuaian metadatanya dengan Crossref. Sitalis memberikan **dugaan yang disertai bukti, bukan vonis** bahwa suatu referensi pasti palsu. Sistem tidak menilai apakah isi kutipan mendukung argumen dalam naskah.

Panduan langkah demi langkah dari instalasi sampai LLM dan Crossref berfungsi tersedia di [PANDUAN_PENGGUNAAN.md](PANDUAN_PENGGUNAAN.md).

## Fitur

- Unggah PDF/DOCX maksimal 10 MB atau tempel daftar pustaka.
- Deteksi bagian Daftar Pustaka terakhir, pemisahan entri, dan editor sebelum pemeriksaan.
- Parsing referensi menjadi JSON melalui LLM; hanya teks referensi yang dikirim, bukan naskah lengkap. Ringkasan abstrak opsional hanya mengirim abstrak karya dari Crossref atau OpenAlex saat tombol ditekan.
- Pemeriksaan DOI, agency DOI, dan pencarian bibliografis penuh ke Crossref, dengan OpenAlex sebagai fallback hanya saat Crossref tidak menemukan kandidat.
- Skor kemiripan judul, penulis, tahun, dan wadah publikasi; pembanding LLM hanya untuk kandidat ambigu dan juga menilai apakah sitasi merujuk karya nyata yang belum terindeks.
- Label Valid, Sebagian valid, Dugaan halusinasi, dan Tidak terverifikasi beserta alasan dan bukti.
- Laporan dengan filter, pencarian, perbandingan metadata, koreksi manual, tautan Scholar/GARUDA, ekspor CSV, dan cetak/PDF browser.
- Deteksi sumber akademik Indonesia (GARUDA, SINTA, repositori kampus, regulasi RI) dengan badge kategori dan tautan pencarian portal nasional.
- Ringkasan LLM on-demand maksimal dua kalimat dari abstrak Crossref, atau OpenAlex bila Crossref tidak menyertakan abstrak, untuk karya yang ditemukan, dengan batas keluaran 180 token tetap.
- Riwayat di browser, mode terang/gelap, tampilan mobile, serta demo tanpa API key.
- CLI evaluasi dengan precision, recall, F1, macro-F1, confusion matrix, FPR, waktu, dan token terhadap dataset benchmark (`data/benchmark_200.csv`).

## Menjalankan aplikasi

### Prasyarat

- Node.js 22 atau lebih baru dan npm.
- Untuk pemeriksaan nyata: email aktif untuk Crossref dan provider LLM dengan API kompatibel OpenAI Chat Completions.
- Mode demo tidak memerlukan email atau API key.

### Instalasi

```bash
npm install
cp .env.example .env       # Windows Command Prompt: copy .env.example .env
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000). Pilih **Buka laporan demo** untuk menjelajahi aplikasi tanpa konfigurasi. Isi `.env` dan mulai ulang server untuk pemeriksaan nyata.

## Konfigurasi `.env`

```dotenv
CROSSREF_MAILTO=nama@example.com
LLM_BASE_URL=https://api.groq.com/openai/v1
LLM_API_KEY=isi_api_key_anda
LLM_MODEL=llama-3.3-70b-versatile
NEXT_PUBLIC_DEMO_MODE=true
```

- `CROSSREF_MAILTO`: email aktif yang dikirim pada parameter `mailto` dan User-Agent untuk polite pool Crossref.
- `LLM_BASE_URL`: URL dasar versi API, **tanpa** `/chat/completions`. Contoh Ollama lokal: `http://localhost:11434/v1`.
- `LLM_API_KEY`: rahasia provider. Boleh dikosongkan untuk server lokal seperti Ollama yang tidak memerlukan autentikasi.
- `LLM_MODEL`: nama model persis dari provider. Model harus mampu mengikuti instruksi dan menghasilkan JSON.
- `NEXT_PUBLIC_DEMO_MODE`: penanda opsional; demo lokal tetap tersedia melalui tombol demo.

Selalu verifikasi base URL, model, harga, dan dukungan `response_format` di dokumentasi resmi provider. Jika JSON mode ditolak dengan HTTP 400/422, adapter mengulang tanpa `response_format`, mengekstrak JSON dari teks, lalu memvalidasinya dengan zod. `.env` sudah diabaikan Git; jangan commit rahasia.

Halaman **Pengaturan** menyediakan tombol **Uji koneksi LLM** dan **Uji koneksi Crossref**. Perubahan dari halaman Pengaturan berlaku tanpa restart; perubahan `.env` perlu restart server.

## Skill Agen

Buka **Pengaturan → Skill Agen** untuk mengubah instruksi bebas parser referensi, pembanding karya, dan penulis ringkasan abstrak. Isi textarea per peran lalu tekan **Simpan Skill**. Profil disimpan di localStorage browser dan dikirim bersama permintaan pemeriksaan atau ringkasan berikutnya, tanpa menyimpan konfigurasi global di server. Tab/browser lain memiliki penyimpanan masing-masing.

Status **Default** atau **Kustom** menunjukkan profil tersimpan yang aktif. Teks kosong memakai instruksi default per peran. Tombol **Kembalikan ke Default** menghapus profil tersimpan. Maksimal 5000 karakter per peran; perubahan yang belum disimpan belum berlaku.

Kontrak JSON, nama key, dan nilai source_type yang diizinkan dikunci sistem dan selalu disisipkan setelah instruksi bebas. Validasi zod, retry, dan fallback Tidak terverifikasi tetap berlaku. Penguncian kontrak tidak menjamin LLM selalu patuh; keluaran tetap divalidasi. Skill dapat memengaruhi hasil evaluasi, sehingga catat profil yang digunakan saat membandingkan hasil penelitian. CLI menggunakan skill default dan mode demo tidak terpengaruh.

## Alur pemeriksaan

1. **Ekstraksi** dilakukan lokal di route handler Node. PDF memakai `unpdf`; DOCX memakai `mammoth`. Bagian Daftar Pustaka/References terakhir diambil sampai Lampiran atau akhir dokumen.
2. **Segmentasi** menggunakan penomoran, baris kosong, dan pola penulis-tahun, dengan dukungan gaya Springer Nature, ACM, IEEE, APA, dan nama organisasi. Bila hasil heuristik diragukan (entri raksasa, penomoran tidak cocok, entri fragmen), segmen otomatis diteruskan ke LLM melalui `/api/segment`. Pengguna meninjau serta dapat mengubah, menambah, atau menghapus entri.
3. **Parsing LLM** dilakukan per entri dengan temperature 0. DOI juga diekstrak lebih dahulu dengan regex. Output divalidasi zod dan dicoba maksimal tiga kali total.
4. **Crossref** menjadi sumber utama fakta keberadaan karya. DOI diperiksa dengan `/works/{doi}`; 404 dilanjutkan ke `/works/{doi}/agency`. DOI yang merujuk karya lain memicu pencarian teks.
5. **Pencarian teks** memakai satu `query.bibliographic` berisi referensi lengkap, `rows=5`, dan field `select` yang diperlukan. Tidak ada filter terpisah.
6. **Matching** memakai normalized Levenshtein dan Jaro-Winkler. Kandidat berambang tinggi langsung ditemukan; kandidat ambigu dapat dibandingkan LLM; kandidat rendah tidak ditemukan.
7. **Fallback OpenAlex**: bila Crossref tidak menghasilkan kandidat yang memadai, sistem mencari di OpenAlex sebagai indeks pelengkap; hasilnya dinilai dengan matcher yang sama, lalu digabung dengan kandidat Crossref tanpa duplikat. Pencarian memakai cuplikan awal 500 karakter sehingga presisinya terbatas untuk judul yang mirip. Karya OpenAlex tanpa DOI tidak diperlakukan sebagai DOI berbeda; panel bukti menampilkan ID OpenAlex dan tautan `openalex.org`, bukan `doi.org`.
8. **Pelabelan** membedakan metadata berbeda, sumber di luar cakupan Crossref, DOI agency lain, kegagalan parsing, dan referensi jurnal/konferensi yang tidak ditemukan.

Bobot serta `T_high`/`T_low` awal berada di `src/lib/config.ts`. Nilai tersebut adalah titik awal rekayasa, **belum dikalibrasi dengan dataset validasi penelitian**.

Buka `/result/demo` atau klik **Buka laporan demo** di beranda. Demo berisi empat hasil tersimpan yang memperlihatkan semua label dan perbandingan bukti. Demo tidak memanggil LLM maupun Crossref dan selalu ditandai sebagai data contoh.

## Ekspor dan riwayat

- **Ekspor CSV** menghasilkan UTF-8 dengan BOM agar mudah dibuka di Excel. Kolom `work_id` berisi DOI Crossref, atau ID OpenAlex bila kandidat terbaik berasal dari OpenAlex dan tidak punya DOI.
- **Cetak / PDF** membuka dialog browser; pilih “Save as PDF” untuk menyimpan laporan.
- Maksimal 10 laporan terakhir disimpan di `localStorage` browser. Perubahan label/konfirmasi juga disimpan di sana.
- Server menyimpan maksimal 50 laporan terakhir di memori agar tautan dapat dibuka kembali selama proses berjalan. Data ini hilang saat restart dan tidak dibagikan antar-instance.
- Cache respons Crossref memakai in-memory Map dan JSON di `.cache/crossref`, berlaku 30 hari. Folder cache tidak masuk Git.

## Evaluasi penelitian

### Dataset 200 entri (terbaru)

Ringkasan hasil pengujian end-to-end pada dataset benchmark 200 entri (50 per kelas), dijalankan langsung terhadap Crossref dan LLM:

| Metrik | Nilai |
| :--- | :--- |
| Akurasi keseluruhan | 85,00% (170/200) |
| Macro-F1 | 0,8510 |
| Recall *diduga halusinasi* | 98% (49/50) |
| Recall *belum terverifikasi* | 80% (40/50) |
| Rata-rata waktu pemrosesan | 24,54 detik per referensi |

### Arsip dataset 80 entri

Ringkasan hasil pengujian end-to-end pada dataset benchmark 80 entri (20 per kelas), dijalankan langsung terhadap Crossref dan LLM:

| Metrik | Nilai |
| :--- | :--- |
| Akurasi keseluruhan | 82,50% (66/80) |
| Macro-F1 | 0,8195 |
| Recall *diduga halusinasi* | 100% (20/20) |
| Recall *belum terverifikasi* | 90% (18/20) |
| Rata-rata waktu pemrosesan | 18,81 detik per referensi |

Rincian per label dan confusion matrix run 200 entri ada di `metrics.json`; pembahasan run 80 entri ada di [LAPORAN_BENCHMARK.md](LAPORAN_BENCHMARK.md). Posisi riset terhadap penelitian pembanding ada di [ANALISIS_NOVELTY.md](ANALISIS_NOVELTY.md). Kedua berkas hasil (`metrics.json`, `predictions.csv`) tidak ikut Git karena dihasilkan ulang oleh `npm run eval`; jalankan perintah itu untuk mereproduksi angka di atas.

Tersedia dataset benchmark seimbang 200 entri di `data/benchmark_200.csv` (50 valid, 50 partial, 50 suspected, 50 unverified). Entri valid dan partial memakai record ber-DOI dari Crossref/PubMed; entri suspected memakai 50 sitasi `major_hallucination` dari dataset CiteCheck; entri unverified memakai buku, laporan, regulasi, skripsi, artikel jurnal lokal, dan sumber web nyata di luar Crossref. Dataset 80 entri (`data/benchmark_80.csv`) dan 60 entri (`data/benchmark_60.csv`) tetap tersedia untuk komparabilitas.

Validasi integritas struktur dataset dapat dilakukan kapan saja tanpa API key:
```bash
npx tsx scripts/validate-dataset.ts data/benchmark_200.csv
```

Untuk menjalankan evaluasi lengkap:
```bash
npm run eval -- data/benchmark_200.csv
```

Perintah membaca `.env`, menjalankan pipeline yang sama dengan aplikasi, lalu menulis (dan menimpa):

- `predictions.csv`: label prediksi, skor, waktu, dan token per referensi.
- `metrics.json`: precision/recall/F1 per label, macro-F1, confusion matrix, FPR, total dan rata-rata waktu/token, ditambah metadata run: nama model (`LLM_MODEL`), host base URL LLM, nama file dataset, jumlah entri per label, dan persentase entri yang memakai pembanding LLM.

Hasil evaluasi dapat dibandingkan antar-model lewat halaman **/benchmark**. Leaderboard antar-model menyimpan run di server (`data/benchmark-runs.json`, maksimal 50) dan mengurutkannya dari macro-F1 terbaik, menampilkan model, dataset, macro-F1, akurasi, F1 per label, rata-rata token, dan rata-rata waktu, dengan nilai terbaik tiap metrik disorot. Run bisa diisi dari dua jalur: (1) impor file `metrics.json` hasil CLI, atau (2) tombol **Jalankan Benchmark** yang mengeksekusi 200 sampel langsung dari web lewat `POST /api/benchmark/run` (isi base URL, API key, dan nama model; progres dipantau via polling `GET /api/benchmark/run?jobId=`; satu benchmark berjalan pada satu waktu). Leaderboard hanya menampilkan run evaluasi tersimpan, tanpa baris contoh.

FPR dihitung pada ground truth `valid`/`partial` tanpa pola DOI yang diprediksi sebagai `suspected`. Token bergantung pada field `usage.total_tokens` provider; nilainya 0 jika provider tidak memberikan usage. `data/sample.csv` berisi 20 contoh untuk menguji CLI, **bukan dataset benchmark yang telah divalidasi**. Jangan melaporkan metrik sampel sebagai hasil penelitian tanpa validasi ground truth.

## Pemeriksaan kualitas

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm audit --omit=dev
```

Unit test menggunakan mock untuk Crossref dan LLM sehingga tidak membutuhkan API key. Test mencakup cache, retry, query, segmentasi, parser/retry/token, similarity, DOI salah, keputusan pipeline, metrik berdasarkan ID, dan CSV.

## Struktur penting

```text
src/app/                 Halaman dan route handlers API
src/components/          UI pemeriksaan, laporan, dan komponen bersama
src/lib/crossref/        Client, antrean laju, cache
src/lib/extraction/      Ekstraksi dokumen dan segmentasi
src/lib/llm/             Adapter OpenAI-compatible, parser, comparator
src/lib/matching/        Similarity dan ranking kandidat
src/lib/pipeline/        Orkestrasi dan aturan label
scripts/evaluate.ts      CLI evaluasi
tests/                   Unit test Vitest
DESIGN.md                Sistem desain
PLAN.md / PROGRESS.md    Rencana dan riwayat milestone
```

## Asumsi implementasi

- Pengguna menjalankan satu instance lokal untuk penggunaan pribadi; tidak ada kebutuhan multi-user atau persistensi server.
- Manuskrip memiliki heading Daftar Pustaka/References yang dapat dikenali. Untuk tempel teks, heading tidak wajib.
- Satu entri yang sudah dipisahkan mewakili satu referensi; pengguna bertanggung jawab meninjau pemisahan.
- Metadata yang tidak tercantum pada entri tidak dianggap berbeda dan tidak boleh dilengkapi LLM.
- Perbedaan tahun satu tahun tetap membantu kandidat ditemukan, tetapi tetap ditampilkan sebagai perbedaan (Sebagian valid).
- Jika comparator gagal pada kandidat ambigu, hasil menjadi Tidak terverifikasi agar kegagalan layanan tidak berubah menjadi tuduhan.
- DOI di agency selain Crossref (misalnya DataCite) tidak divalidasi lebih lanjut dan diberi label Tidak terverifikasi.
- Provider LLM kompatibel dengan endpoint `/chat/completions`; API key boleh kosong hanya jika provider mengizinkannya.
- Pengguna memiliki hak untuk memproses dokumen dan memahami kebijakan privasi provider LLM yang dipilih.

## Batasan yang diketahui

- Tidak ada OCR. PDF pindaian tanpa lapisan teks harus ditempel manual.
- Ekstraksi PDF dibatasi 500 halaman dan 30 detik; unggahan 10 MB; maksimal 200 referensi per pemeriksaan dan 30.000 karakter per entri.
- Segmentasi dokumen dengan format kompleks, kolom, footnote, atau heading tidak biasa dapat keliru.
- Crossref tidak lengkap untuk semua terbitan, terutama buku, tesis, laporan, regulasi, web, jurnal lokal, dan karya yang sangat baru.
- Ketidakcocokan metadata dapat berasal dari perbedaan versi, koreksi penerbit, atau metadata Crossref itu sendiri.
- “Dugaan halusinasi” berarti bukti yang memadai tidak ditemukan, bukan bukti kesengajaan atau kepalsuan. Periksa DOI, penerbit, Scholar, GARUDA, dan sumber asli.
- Riwayat browser tidak tersinkron antarperangkat dan dapat hilang jika data situs dibersihkan. Laporan memori server hilang saat restart.
- Aplikasi tidak memeriksa kebenaran isi, konteks kutipan, plagiarisme, atau kualitas penelitian.
