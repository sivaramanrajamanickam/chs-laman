# Pakej Laman SMJK Katholik Melaka

Salinan lengkap laman dalam bentuk zip, untuk sandaran atau pemasangan semula.
Kemas kini: 24 Disember 2026 (termasuk Takwim Persekolahan 2027 dan senarai guru Buku Pengurusan 2027).

| Fail | Untuk | Kandungan |
|---|---|---|
| `CHS_laman_GitHub_Cloudflare_2026-12-24.zip` | Cloudflare Pages (laman dalam talian) | Salinan tepat repositori ini: halaman, aset, `functions/` (kata laluan laman & butang Terbitkan Si Bijak). |
| `CHS_laman_server_sekolah_2026-12-24.zip` | Komputer pelayan sekolah (XAMPP / IIS dengan PHP) | Halaman & aset, tanpa bahagian Cloudflare. Ditambah `simpan.php`, `sunting-tetapan.php` dan folder `sandaran/` untuk butang Terbitkan. |

## Pasang di pelayan sekolah (ringkas)
1. Ekstrak `CHS_laman_server_sekolah_*.zip` ke `C:\xampp\htdocs\chs\`.
2. Buka `sunting-tetapan.php` dengan Notepad, tukar `TUKAR-SAYA` kepada kata laluan penyunting (sekurang-kurangnya 8 aksara).
3. XAMPP Control Panel → Start Apache → buka `http://localhost/chs/`.
Langkah penuh: fail `BACA_SAYA.txt` di dalam zip.

## Nota
- Laman dalam talian sentiasa menggunakan fail di luar folder ini. Folder ini hanya simpanan; mengubahnya tidak mengubah laman.
- Suntingan melalui Si Bijak selepas tarikh di atas tidak termasuk dalam zip ini.
