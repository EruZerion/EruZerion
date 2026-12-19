# QA Record — github-profile landing (SiryuzerioN)

**Target:** `docs/index.html` + `assets/style.css` + `assets/script.js`
**Tanggal:** 2026-12-19 · refactor IA: Identity → About, urutan section 00–08

---

## Struktur final (00–08)

| No | Section | ID | Status |
|----|---------|-----|--------|
| 00 | Home / Hero | `home` | ✅ |
| 01 | About / Bento (termasuk Identity) | `about` | ✅ |
| 02 | Skills | `skills` | ✅ |
| 03 | Projects | `projects` | ✅ |
| 04 | Journey | `journey` | ✅ |
| 05 | Activity | `activity` | ✅ |
| 06 | Terminal | `terminal` | ✅ |
| 07 | Contact | `contact` | ✅ |
| 08 | Lore | `lore` | ✅ |

---

## Hasil pengujian (headless Chrome 159 via CDP, server lokal :8000)

| Kategori | Hasil |
|----------|-------|
| HTML structure (parser) | ✅ no errors, no unclosed tags |
| Duplicate IDs | ✅ none |
| Broken nav anchors | ✅ none (9 anchor valid) |
| Sisa referensi `#identity` | ✅ none |
| JS syntax (`node --check`) | ✅ OK |
| CSS braces | ✅ 271/271 seimbang |
| JS runtime errors (handler sebelum load) | ✅ none |
| Nav klik 9 menu | ✅ semua section tepat di viewport, active-state benar |
| Theme toggle | ✅ dark → light, persist localStorage |
| Project filter | ✅ total 6 proyek, filter "bot" = 1, "all" = 6 |
| Terminal `whoami` | ✅ output benar |
| Bento desktop 1440px | ✅ 4 kolom, kartu Identity full-width (1068px, `span 4`) |
| Bento tablet 860px | ✅ 2 kolom, Identity span 2 |
| Bento mobile 390px | ✅ 1 kolom, tanpa overflow horizontal |
| Identity rows fit | ✅ 4/4 row tanpa overflow di 3 viewport |
| Chip alias | ✅ 5 chip utuh |
| Reduced motion | ✅ reveal tetap terlihat |

## Catatan / batasan

- **Vision API tidak tersedia** pada sesi ini (error konfigurasi provider: `temperature must be 1`), jadi screenshot tidak dapat diperiksa secara visual oleh AI. Sebagai gantinya: pengukuran bounding box, overflow, dan computed style di 3 viewport.
- `favicon.ico` 404 dan ikon `nexusmods` gagal load dari CDN eksternal — **pre-existing**, di luar perubahan ini.
- `.dock-links` disembunyikan di ≤640px (perilaku lama; hanya brand + theme toggle yang tampil). Tidak ada tombol menu mobile di source lama.

## Cara cek manual

```bash
cd HERMES\ HAXXIE\ WORKSPACE\ PLAYGROUND/Projects/github-profile
npx serve docs      # atau: cd docs && python -m http.server 8000
```
