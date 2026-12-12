# Asisten AI

Aplikasi web untuk mengobrol dengan AI dalam bahasa Indonesia. Selain menjawab pertanyaan, asisten ini bisa memanggil alat untuk membaca halaman web, berhitung, dan mengecek waktu. Modelnya diakses lewat Aria Router, gateway yang kompatibel dengan API OpenAI.

Yang bisa dilakukan:

- Memilih model dan tingkat berpikirnya (Off, Low, High, Max), lalu melihat proses berpikirnya.
- Bertanya tentang gambar, sampai 4 gambar per pesan.
- Memindai foto struk menjadi data yang bisa diedit.
- Menyalin draf email, caption, atau prompt dari kartu "Siap disalin".
- Melihat jumlah token dan biaya tiap jawaban serta total percakapan.

Aplikasi ini tidak memakai akun atau database. Riwayat percakapan disimpan di browser, sedangkan pesan dan gambar dikirim ke Aria Router lewat server aplikasi untuk dijawab.

Dibangun dengan Next.js (App Router), React, Tailwind CSS, shadcn/ui, Rare UI, dan SDK `openai`.

## Menjalankan

Butuh Node.js 22.18 atau lebih baru dan pnpm.

```bash
pnpm install
cp .env.example .env.local   # lalu isi nilainya
pnpm dev
```

Buka [http://localhost:4700](http://localhost:4700). Port ini diatur di skrip `dev` dan `start` di `package.json`.

Isi `.env.local`:

| Variabel | Nilai |
| --- | --- |
| `ARIA_ROUTER_API_KEY` | API key gateway |
| `ARIA_ROUTER_BASE_URL` | `https://router.ariaseta.com/v1` |
| `AI_MODEL` | Model bawaan, misalnya `deepseek-flash` |
| `ALLOWED_MODELS` | Model yang boleh dipilih, dipisahkan koma. Isi hanya dengan model yang tercakup paket Anda, karena model lain memotong saldo akun. Kosong berarti semua model chat di router |
| `ALLOW_PRIVATE_PROVIDERS` | Opsional. `true` mengizinkan penyedia di alamat lokal, misalnya Ollama di `http://localhost:11434/v1`. Hanya untuk pengembangan, jangan diisi di deployment publik |

Semuanya hanya dibaca di server. Jangan beri awalan `NEXT_PUBLIC_`, dan jalankan ulang server setelah mengubahnya.

## Perintah

| Perintah | Fungsi |
| --- | --- |
| `pnpm dev` | Server pengembangan di port 4700 |
| `pnpm build` lalu `pnpm start` | Build dan server produksi di port 4700 |
| `pnpm lint` | ESLint (`next build` tidak menjalankannya) |
| `pnpm typecheck` | Pemeriksaan tipe |
| `pnpm test` | Tes alat, validasi permintaan, parameter dan error router, struk, daftar model, usage, Markdown, dan rate limit dengan test runner bawaan Node.js |

## Pasang di layar utama

Aplikasi bisa dipasang seperti aplikasi biasa, dan terbuka layar penuh tanpa bilah browser. Butuh HTTPS, jadi pakai alamat deployment (misalnya Vercel), bukan `localhost` dari ponsel.

- **iOS (Safari):** buka situsnya, ketuk tombol Bagikan, lalu **Tambahkan ke Layar Utama**.
- **Android (Chrome):** buka situsnya, ketuk menu ⋮, lalu **Instal aplikasi** atau **Tambahkan ke layar utama**.

Di ponsel, obrolan kosong menampilkan kartu **Pasang Asisten AI**. Di iPhone dan iPad tombol **Caranya** membuka langkah-langkahnya (Safari tidak punya tombol pasang yang bisa dipicu situs). Di Android tombol **Instal** membuka dialog pasang Chrome. Setelah kartunya ditutup, langkahnya tetap ada di menu samping lewat **Pasang aplikasi**, dan keduanya hilang setelah aplikasi dibuka dari layar utama. Logikanya ada di `src/lib/install.ts`, tampilannya di `src/components/chat/install-hint.tsx`.

Yang mengaturnya: `src/app/manifest.ts` (nama, warna, ikon untuk Android), metadata `appleWebApp` dan `viewport` di `src/app/layout.tsx`, `src/app/apple-icon.png` (ikon iOS 180×180), dan ikon 192/512 serta versi *maskable* di `public/icons/`. Tidak ada service worker, karena obrolan tetap butuh internet. Bilah status iOS selalu bertulisan putih, jadi area di belakangnya diberi warna abu-abu tergelap palet (#1e1f23) di kedua tema, dan tata letak memakai `env(safe-area-inset-*)` supaya tidak tertutup notch dan garis home.

## Cara kerja

1. Browser mengirim `{ messages, thinking, model }` ke `POST /api/chat`. Browser tidak pernah memanggil LLM langsung.
2. `src/lib/server/agent.ts` memanggil model, menjalankan alat yang diminta, mengirim hasilnya kembali, dan mengulang sampai ada jawaban (maksimal 5 langkah).
3. `src/lib/server/router.ts` adalah satu-satunya modul yang menghubungi Aria Router: client, parameter permintaan, dan pesan error.
4. Respons dialirkan sebagai JSON per baris. Jenis event-nya ada di `src/lib/chat-protocol.ts`.
5. `src/lib/chat-store.ts` menyimpan percakapan di memori dan `localStorage`.

**Model.** `GET /api/models` mengambil daftar dari router dan menyimpannya di memori selama 10 menit. Yang ditawarkan hanya model chat yang juga ada di `ALLOWED_MODELS`, dengan badge Vision dan Thinking dari data router. `/api/chat` dan `/api/receipt` menolak model lain. Jika daftar router tidak bisa dimuat, model di `ALLOWED_MODELS` tetap bisa dipakai, tetapi tanpa gambar dan tanpa pilihan berpikir.

**Penyedia AI tambahan.** Halaman `/providers` (tautan "Penyedia AI" di sidebar) menambah API yang kompatibel dengan OpenAI di samping Aria Router: nama, base URL, API key, dan model. Daftar model bisa diambil lewat `POST /api/providers/models` atau ditulis manual, dan tiap model punya sakelar Gambar, Thinking, dan Alat. Semuanya disimpan di `localStorage` browser (`ai-agent-chat:providers:v1`), bukan di server. Saat model itu dipakai, browser mengirim base URL dan key bersama permintaan chat, lalu server meneruskannya tanpa menyimpan atau mencatat key. Base URL wajib `https` dan alamat publik: alamat lokal, internal, dan nama domain yang mengarah ke sana ditolak saat koneksi dibuat, termasuk setelah redirect (`src/lib/server/provider.ts`). Untuk penyedia ini `max_tokens` tidak dikirim, karena model reasoning OpenAI menolaknya, dan Max dikirim sebagai `reasoning_effort` `high`. Scan struk tetap memakai Aria Router.

**Tingkat berpikir.** Default, Off, Low, High, atau Max. Default memakai bawaan model itu sendiri, yaitu High untuk kelima model DeepSeek Flash di `DEFAULT_LEVELS` (`src/lib/server/models.ts`). Untuk model lain, Default tidak mengirim `reasoning_effort`, jadi router yang menentukan. Pilihan selain Default dikirim sebagai `reasoning_effort` `none`, `low`, `high`, atau `max`. Pilihannya diingat per model di `localStorage`, dan model yang belum pernah diatur memakai Default. Proses berpikir tampil di blok "Proses berpikir", disimpan bersama jawabannya, dan dikirim kembali sebagai `reasoning_content` pada giliran berikutnya. Lihat [hasil uji `thinking`](#hasil-uji-thinking).

**Usage.** Token dan biaya tampil di bawah tiap jawaban, dijumlahkan dari semua langkah alat. Total percakapan ada di footer dan ikut menghitung jawaban yang dibuat ulang.

**Gambar.** Tambahkan lewat tombol gambar atau tempel (Ctrl/Cmd+V) di kotak pesan, maksimal 4 per pesan. Browser mengecilkan gambar ke sisi terpanjang 1600 piksel, menyimpannya sebagai JPEG tanpa metadata, lalu mengirimnya sebagai data URL `image_url`. Gambar disimpan di IndexedDB browser. Tombolnya mati untuk model tanpa vision, misalnya `deepseek-v4.1-flash:night`.

**Scan struk.** Tombol struk mengirim satu foto ke `POST /api/receipt` dan menampilkan hasilnya di kartu yang bisa diedit. Hasil itu tidak disimpan. Permintaannya memakai `json_schema`, beralih ke `json_object` jika router membalas 400, dan hasilnya divalidasi dengan zod.

**Teks siap salin.** System prompt meminta model menaruh teks yang akan dipakai di tempat lain, misalnya draf email, caption, atau prompt, di blok kode berbahasa `salin`. UI menampilkannya sebagai kartu "Siap disalin" dengan tombol Salin. Model yang menentukan kapan blok itu dipakai, jadi sesekali bisa meleset. Tombol salin di bawah jawaban tetap menyalin seluruh jawaban.

**Tema.** Terang, gelap, atau otomatis mengikuti OS. Pilihan tema dan model disimpan di `localStorage`. Warnanya ada di `src/app/globals.css`.

Alat ada di `src/lib/server/tools`. Untuk menambah alat, tambahkan satu `defineTool` di `index.ts`.

| Alat | Fungsi |
| --- | --- |
| `get_current_time` | Waktu saat ini, bawaan `Asia/Jakarta` |
| `calculate` | Ekspresi matematika lewat parser sendiri, tanpa `eval` |
| `fetch_url` | Judul dan sekitar 8.000 karakter pertama dari isi artikel sebuah halaman publik |
| `web_search` | Pencarian web lewat Tavily dan Exa. Hanya aktif jika `TAVILY_API_KEY` atau `EXA_API_KEY` diisi |

## Batasan

- Maksimal 50 pesan per permintaan dan 20.000 karakter per pesan. Pada percakapan yang lebih panjang, hanya 50 pesan terakhir yang dikirim ke model.
- Satu permintaan membawa maksimal 10 gambar terbaru dari percakapan dengan total 10 MB. Gambar lama dilepas lebih dulu. Hosting dengan batas ukuran body yang lebih kecil akan menolaknya.
- Usage datang di akhir stream, jadi langkah yang dihentikan dengan tombol Stop tidak ikut terhitung.
- Scan struk dibatasi 1.024 token keluaran. Struk tiruan berisi 25 barang memakai sekitar 525 token, jadi struk yang jauh lebih panjang perlu difoto per bagian.
- Hanya gambar yang didukung, bukan video, audio, atau PDF. GIF dikirim sebagai gambar diam.
- Hasil alat tidak ikut dikirim pada giliran berikutnya, hanya teks jawaban dan proses berpikirnya.
- Rate limit 20 permintaan per menit per IP, gabungan chat dan scan struk, disimpan di memori satu proses. Jika aplikasi dibuka ke internet, letakkan di belakang proxy yang mengisi `X-Forwarded-For`, karena tanpa proxy header itu bisa dipalsukan.
- API key penyedia tambahan ada di `localStorage`, jadi bisa dibaca skrip apa pun yang berjalan di origin ini. Jangan menambahkannya di komputer bersama.
- Server publik dengan penyedia tambahan meneruskan permintaan ke API mana pun yang diisi pengguna. Rate limit di atas tetap berlaku, tetapi biaya API itu ditanggung pemilik key-nya.
- `fetch_url` menolak alamat lokal dan internal, termasuk lewat DNS dan redirect.
- `fetch_url` mengirim header seperti Chrome dan mengambil isi artikel saja dengan `@mozilla/readability` di atas `linkedom`, tanpa menu, skrip, dan iklan. Batasnya 8 detik dan 2 MB per halaman.
- Halaman yang berupa pemeriksaan bot (misalnya "Just a moment…" dari Cloudflare), HTTP 401/403/429/5xx, PDF, atau HTML dengan teks kurang dari 500 karakter dianggap belum terbaca. Jika `FIRECRAWL_API_KEY`, `TAVILY_API_KEY`, atau `EXA_API_KEY` diisi, server mencoba lagi lewat API itu, berurutan Firecrawl, Tavily, lalu Exa, dan berhenti di yang pertama berhasil. Layanan itu membuka halaman dari jaringan mereka sendiri, jadi URL halaman ikut terkirim ke sana. Tiap API dibatasi 12 detik.
- Tanpa key tersebut, atau jika API juga gagal, model menerima pesan bahwa URL gagal dibaca dan diminta mencoba sumber lain, bukan menebak isinya. Halaman HTML yang tetap pendek dikembalikan dengan catatan bahwa isinya mungkin tidak lengkap.
- Gambar, video, audio, dan file lain yang bukan teks tidak dibaca. Halaman yang bersarang sangat dalam atau berisi lebih dari 40.000 tag dibaca sebagai teks biasa tanpa Readability, agar server tidak tertahan.
- `web_search` punya tiga mode yang dipilih model: `news` untuk berita terbaru, `research` untuk topik teknis atau mendalam, dan `general` untuk lainnya. Tavily dipakai lebih dulu untuk `general` dan `news`, Exa lebih dulu untuk `research`. Jika yang pertama gagal, kuotanya habis (Tavily HTTP 432/433, Exa HTTP 402), dibatasi (HTTP 429), tidak menjawab dalam 12 detik, atau tidak menemukan apa pun, server mencoba yang lain. Cukup isi salah satu key, tapi tanpa yang kedua tidak ada fallback.
- Model bisa membatasi pencarian ke situs tertentu lewat `domains` (misalnya `bi.go.id`), yang dikirim sebagai `include_domains` ke Tavily dan `includeDomains` ke Exa. Di mode `news`, Exa memakai `category: news` dan membaca ulang halaman yang salinan cache-nya lebih tua dari 24 jam (`maxAgeHours: 24`).
- Query pencarian terkirim ke Tavily atau Exa. Tiap hasil dipotong sampai 1.200 karakter, dan model diminta membaca halamannya dengan `fetch_url` bila potongan itu belum cukup. Tavily memakai `search_depth: basic` (1 credit per pencarian). `TAVILY_API_KEY` dipakai bersama oleh `web_search` dan fallback `fetch_url`, jadi kuotanya juga dibagi.

## Hasil uji `thinking`

Diuji langsung ke router pada 8 Desember 2026:

| Permintaan | `deepseek-flash`, `deepseek-v4.1-flash-1017` | `deepseek-v4.1-flash:fast`, `deepseek-v4.1-flash:night` |
| --- | --- | --- |
| Tanpa parameter | Berpikir | Tidak berpikir |
| `thinking: { type: "disabled" }` | **Tetap berpikir** | Tidak berpikir |
| `thinking: { type: "enabled" }` saja | Berpikir | **Tidak berpikir** |
| `reasoning_effort: "none"` | Tidak berpikir | Tidak berpikir |
| `reasoning_effort: "low"`, `"high"`, `"max"` | Berpikir | Berpikir |

- Baris "Tanpa parameter" tidak stabil. Pada 9 Desember 2026, `deepseek-flash`, `deepseek-v4-flash`, `deepseek-v4.1-flash-1017`, dan `deepseek-v4.1-flash:fast` semuanya tidak berpikir tanpa parameter. `deepseek-v4.1-flash:night` membalas 502, jadi tidak teruji hari itu.
- [Bawaan resmi DeepSeek](https://api-docs.deepseek.com/guides/thinking_mode) adalah berpikir dengan effort `high`. `deepseek-flash` dan nama lama `deepseek-v4-flash` [dilayani DeepSeek-V4.1-Flash-1017](https://api-docs.deepseek.com/quick_start/pricing). `:fast` dan `:night` adalah varian router tanpa dokumentasi sendiri, jadi dianggap sama dengan model dasarnya.
- Karena router tidak selalu mengikuti bawaan itu, Default mengirim `reasoning_effort: "high"` secara eksplisit untuk kelima model tersebut. Parameter `thinking` tidak dipakai karena router tidak meneruskannya.
- `none`, `low`, `high`, dan `max` adalah [nilai resmi DeepSeek](https://api-docs.deepseek.com/api/create-chat-completion). Dokumentasi router hanya menyebut `low`, `medium`, dan `high`. `medium` tidak ditawarkan karena DeepSeek memperlakukannya sama dengan `high`.
- Thinking High dengan pemanggilan alat lalu pertanyaan lanjutan tidak menghasilkan 400. Saat diuji, router juga menerima riwayat tanpa `reasoning_content`.
- `usage.cost` bernilai 0 pada respons tanpa streaming. Karena itu scan struk juga memakai streaming di server.

## Komponen Rare UI

Rare UI bukan paket npm. Kode komponennya disalin ke `src/components/ui` lewat registry `@rare-ui` di `components.json`:

```bash
pnpm dlx shadcn@latest add @rare-ui/<nama>
```

| Komponen | Dipakai untuk |
| --- | --- |
| `fluid-orb` | Orb agent |
| `ai-status` | Teks status selama jawaban berjalan |
| `prompt-box` | Kotak pesan |
| `model-picker` | Pilihan model dan tingkat berpikir |
| `streaming-response` | Teks jawaban, tombol salin dan buat ulang |
| `web-search` | Daftar halaman yang dibaca `fetch_url` (bukan mesin pencari) |
| `code-block` | Blok kode dan teks siap salin dalam jawaban |
| `delete-button` | Hapus percakapan dan penyedia |
| `password-input` | API key di halaman Penyedia AI |
| `theme-selector` | Pilihan tema |

Sebagian file sudah diubah (label Indonesia, warna tema, dan dukungan tabel di `streaming-response`), seperti tercatat di awal tiap file. Memasang ulang komponen akan menimpa perubahan itu.

## Lisensi pihak ketiga

Komponen di atas dibuat oleh [Rare UI](https://rareui.com), Copyright (c) 2026 Swami Malode, berlisensi MIT + Commons Clause + Attribution ([teks lengkap](LICENSES/rare-ui.txt)). Kredit "Orb by Rare UI" di footer dan notice di awal tiap file komponen wajib dipertahankan.
