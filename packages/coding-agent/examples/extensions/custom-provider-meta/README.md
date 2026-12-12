# Custom Provider: Meta (Meta Model API)

Ekstensi contoh yang mendaftarkan model Muse dari Meta sebagai provider
`meta` di Open Vetta, lewat **Meta Model API** (`https://api.meta.ai/v1`).
Endpoint Meta kompatibel dengan OpenAI Chat Completions, jadi streaming,
tool call, usage, dan biaya ditangani adapter `openai-completions` bawaan
Vetta — ekstensi ini hanya menambah api id sendiri (`meta`) dan pesan error
yang jelas kalau API key belum diset.

## Model yang didaftarkan

| Model | Biaya (USD / 1 jt token) | Konteks |
|---|---|---|
| `muse-spark-1.3` (default) | masuk 1,25 / keluar 4,25 (cache baca 0,15) | 1.048.576 |
| `muse-wonder-1.0` | masuk 4 / keluar 20 | 1.048.576 |
| `muse-ember-1.0` | masuk 0,10 / keluar 0,50 | 1.048.576 |

Tarif dari halaman Meta Model API (Spark/Wonder masih preview saat ekstensi
ini dibuat; cek harga terbaru di https://dev.meta.ai sebelum dipakai serius).

## Cara memakai

```bash
# 1. Masuk ke folder ekstensi (tidak ada dependensi tambahan;
#    @muse/ai dan @muse/coding-agent ikut ter-resolve dari monorepo,
#    sama seperti contoh custom-provider-anthropic)
cd packages/coding-agent/examples/extensions/custom-provider-meta
bun install

# 2. Jalankan Vetta CLI dengan ekstensi ini dan API key Meta
MODEL_API_KEY=<key> vetta -e ./packages/coding-agent/examples/extensions/custom-provider-meta
```

Lalu pilih model lewat `/model`: `meta/muse-spark-1.3`,
`meta/muse-wonder-1.0`, atau `meta/muse-ember-1.0`.

Key dibuat di https://dev.meta.ai (pay-as-you-go). **Jangan pernah
menulis key di file, chat, atau commit** — cukup lewat environment variable
`MODEL_API_KEY` atau lewat penyimpanan kredensial Vetta.

## Kalau key belum diset

Provider tidak crash dan tidak menelepon API. Stream langsung berakhir
dengan pesan error yang jelas: `Meta provider: MODEL_API_KEY belum diset…`

## Catatan / batasan

- `reasoning` dimatikan dulu (`reasoning: false`) dan parameter
  `reasoning_effort` / `store` tidak dikirim: pemetaan parameter reasoning
  Meta untuk endpoint Chat Completions belum terverifikasi lewat panggilan
  live. Model tetap bernalar secara internal; yang belum tersedia hanya
  pengaturan level effort. Setelah panggilan live pertama berhasil, dua
  hal ini bisa diaktifkan di `META_COMPAT` dan flag `reasoning`.
- Panggilan API live belum pernah dilakukan dari ekstensi ini (butuh key
  asli) — yang terverifikasi sejauh ini: registrasi provider + ketiga model,
  typecheck, lint, dan jalur error saat key kosong (lihat smoke test di
  bawah).

## Verifikasi (tanpa key, tanpa jaringan)

```bash
# Typecheck + lint file ekstensi (dari root repo)
bun run check:quick -- packages/coding-agent/examples/extensions/custom-provider-meta/index.ts

# Smoke test: registrasi + jalur error key kosong + delegasi streaming
# dengan fetch stub (tidak ada panggilan jaringan sungguhan)
bun run packages/coding-agent/examples/extensions/custom-provider-meta/smoke-test.ts
```
