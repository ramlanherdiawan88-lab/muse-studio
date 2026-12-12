# Custom Provider: MusangAPI (Multi-Account Muse)

Kerangka ekstensi `@muse/coding-agent` untuk menghubungkan **Open Vetta** ke **MusangAPI (GemuseAPI)** — server proxy multi-akun `muse.ai` yang kompatibel dengan OpenAI API.

## Struktur Kerangka

- `config.ts` — Resolusi URL server (`MUSANG_BASE_URL` / `MUSE2API_BASE_URL`, default `http://127.0.0.1:18610`) dan API key (`MUSE2API_KEY`).
- `client.ts` — HTTP client untuk endpoint health & manajemen pool akun MusangAPI (`/healthz`, `/readyz`, `/admin/status`, `/admin/accounts`, `/admin/accounts/{id}/test`, `/admin/accounts/keepalive`).
- `provider.ts` — Mendaftarkan provider `musang` (`muse-spark`, `muse-image`, `muse-video`) melalui `streamSimpleOpenAICompletions`.
- `commands.ts` — Menambahkan slash command `/musang` di Vetta (`status`, `accounts`, `test <id>`, `keepalive`).
- `index.ts` — Entry point ekstensi.
- `smoke-test.ts` — Pengujian offline (tanpa jaringan/server hidup) dengan stub `fetch`.

## Cara Pakai (Setelah `bun install` di root repo)

1. Jalankan server **MusangAPI** (default di `http://127.0.0.1:18610`) dan pastikan akun `muse.ai` sudah aktif di `/admin`.
2. Jalankan Vetta CLI dengan ekstensi ini:

```bash
MUSE2API_KEY=m2a_... vetta -e ./packages/coding-agent/examples/extensions/custom-provider-musang
```

3. Di dalam Vetta:
   - Pilih model lewat `/model`: `musang/muse-spark` (chat).
   - Cek pool akun lewat `/musang status` atau `/musang accounts`.

## Verifikasi Offline

```bash
bun run check:quick -- packages/coding-agent/examples/extensions/custom-provider-musang/index.ts
bun run packages/coding-agent/examples/extensions/custom-provider-musang/smoke-test.ts
```

## Rencana Pengembangan Lanjutan

- Menambahkan tool `musang_generate_image` dan `musang_generate_video` (memanggil `/v1/images/generations` & `/v1/videos`).
- Menambahkan dukungan auto-start / health indicator MusangAPI di `apps/desktop` jika diperlukan.
